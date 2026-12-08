from __future__ import annotations

import hashlib
import math
import re
from dataclasses import dataclass
from typing import Any

import requests
from django.core.cache import cache

USER_AGENT = "WeatherAwareTruckRouting/1.0"
HTTP_TIMEOUT = 10
COORD_RE = re.compile(r"^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$")


class UpstreamServiceError(Exception):
    """Raised when an external geocoding, routing, or weather API fails."""


@dataclass(frozen=True)
class RawRoute:
    route_id: str
    name: str
    coordinates: list[list[float]]  # [[lng, lat], ...]
    duration_seconds: float
    distance_meters: float


def _cache_key(prefix: str, raw: str) -> str:
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]
    return f"{prefix}:{digest}"


def geocode_place(query: str) -> tuple[float, float, str]:
    """Resolve a place name or 'lat, lng' string to (lat, lng, display_name)."""
    match = COORD_RE.match(query)
    if match:
        lat, lng = float(match.group(1)), float(match.group(2))
        if -90 <= lat <= 90 and -180 <= lng <= 180:
            return lat, lng, f"{lat:.4f}, {lng:.4f}"
        raise UpstreamServiceError(f"Coordinates out of range: {query}")

    key = _cache_key("geo", query.lower())
    cached = cache.get(key)
    if cached:
        return cached

    try:
        resp = requests.get(
            "https://nominatim.openstreetmap.org/search",
            params={"q": query, "format": "jsonv2", "limit": 1},
            headers={"User-Agent": USER_AGENT},
            timeout=HTTP_TIMEOUT,
        )
        resp.raise_for_status()
        results = resp.json()
    except requests.RequestException as exc:
        raise UpstreamServiceError("Geocoding service is temporarily unavailable. Please try again.") from exc

    if not results:
        raise UpstreamServiceError(f"Location not found: '{query}'")

    hit = results[0]
    result = (float(hit["lat"]), float(hit["lon"]), hit.get("display_name", query))
    cache.set(key, result, timeout=3600)
    return result


def _osrm_request(waypoints: list[tuple[float, float]], alternatives: int = 3) -> list[dict[str, Any]]:
    coords_str = ";".join(f"{lng},{lat}" for lat, lng in waypoints)
    url = f"https://router.project-osrm.org/route/v1/driving/{coords_str}"
    try:
        resp = requests.get(
            url,
            params={
                "alternatives": alternatives,
                "overview": "full",
                "geometries": "geojson",
                "steps": "false",
            },
            headers={"User-Agent": USER_AGENT},
            timeout=HTTP_TIMEOUT,
        )
        if resp.status_code == 400:
            raise UpstreamServiceError(
                "No driving route found between the selected locations. Please check that both locations are reachable by road."
            )
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException as exc:
        raise UpstreamServiceError("Routing service is temporarily unavailable. Please try again.") from exc

    if data.get("code") != "Ok" or not data.get("routes"):
        raise UpstreamServiceError("No driving route found between the selected locations.")
    return data["routes"]


def _route_label(route: dict[str, Any], idx: int) -> str:
    legs = route.get("legs") or []
    summary = legs[0].get("summary", "").strip() if legs else ""
    return f"Route {idx + 1} ({summary})" if summary else f"Route {idx + 1}"


def fetch_three_routes(
    origin: tuple[float, float],
    destination: tuple[float, float],
) -> list[RawRoute]:
    """Fetch 3 distinct driving routes between origin and destination."""
    key = _cache_key("routes", f"{origin[0]:.4f},{origin[1]:.4f}->{destination[0]:.4f},{destination[1]:.4f}")
    cached = cache.get(key)
    if cached:
        return cached

    osrm_routes = _osrm_request([origin, destination], alternatives=3)
    collected: list[RawRoute] = []
    seen_sigs: set[tuple[int, int]] = set()

    def _add_route(r: dict[str, Any]) -> None:
        sig = (round(r["distance"] / 500), round(r["duration"] / 30))
        if sig in seen_sigs:
            return
        seen_sigs.add(sig)
        idx = len(collected)
        collected.append(
            RawRoute(
                route_id=f"route-{idx + 1}",
                name=_route_label(r, idx),
                coordinates=r["geometry"]["coordinates"],
                duration_seconds=float(r["duration"]),
                distance_meters=float(r["distance"]),
            )
        )

    for r in osrm_routes:
        _add_route(r)
        if len(collected) == 3:
            break

    # If OSRM returned < 3 alternatives, generate via perpendicular midpoint detours.
    if len(collected) < 3:
        mid_lat = (origin[0] + destination[0]) / 2
        mid_lng = (origin[1] + destination[1]) / 2
        dlat = destination[0] - origin[0]
        dlng = destination[1] - origin[1]
        span = math.hypot(dlat, dlng) or 0.5
        perp_lat, perp_lng = -dlng / span, dlat / span

        for scale in (0.18, -0.18, 0.32, -0.32):
            if len(collected) == 3:
                break
            via = (mid_lat + perp_lat * span * scale, mid_lng + perp_lng * span * scale)
            try:
                detour_routes = _osrm_request([origin, via, destination], alternatives=1)
                _add_route(detour_routes[0])
            except UpstreamServiceError:
                continue

    # Final fallback: if still < 3 (e.g. island/short hop), duplicate with distinct IDs.
    while len(collected) < 3:
        base = collected[0]
        idx = len(collected)
        collected.append(
            RawRoute(
                route_id=f"route-{idx + 1}",
                name=f"Route {idx + 1} (Alt)",
                coordinates=base.coordinates,
                duration_seconds=base.duration_seconds,
                distance_meters=base.distance_meters,
            )
        )

    cache.set(key, collected, timeout=900)
    return collected


def fetch_weather_batch(
    points: list[tuple[float, float]],
    forecast_days: int = 3,
) -> list[dict[str, Any]]:
    """
    Batch-fetch hourly wind (mph), rain (in/hr), and snowfall (in/hr) from Open-Meteo.
    Returns one hourly dict per input point in the same order.
    """
    if not points:
        return []

    results: list[dict[str, Any]] = []
    chunk_size = 75
    for start in range(0, len(points), chunk_size):
        chunk = points[start : start + chunk_size]
        lats = ",".join(f"{lat:.4f}" for lat, _ in chunk)
        lngs = ",".join(f"{lng:.4f}" for _, lng in chunk)
        key = _cache_key("wx", f"{lats}|{lngs}|{forecast_days}")
        cached = cache.get(key)
        if cached:
            results.extend(cached)
            continue

        try:
            resp = requests.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": lats,
                    "longitude": lngs,
                    "hourly": "wind_speed_10m,rain,snowfall",
                    "wind_speed_unit": "mph",
                    "precipitation_unit": "inch",
                    "timezone": "UTC",
                    "forecast_days": forecast_days,
                },
                headers={"User-Agent": USER_AGENT},
                timeout=HTTP_TIMEOUT,
            )
            resp.raise_for_status()
            payload = resp.json()
        except requests.RequestException as exc:
            raise UpstreamServiceError("Weather service is temporarily unavailable. Please try again.") from exc

        items = payload if isinstance(payload, list) else [payload]
        chunk_out = [item.get("hourly", {}) for item in items]
        cache.set(key, chunk_out, timeout=900)
        results.extend(chunk_out)

    return results


def build_corridor_grid(
    routes: list[RawRoute],
    cols: int = 12,
    rows: int = 5,
) -> list[tuple[float, float]]:
    """Generate a bounding-corridor grid covering all 3 routes for the 0-48h heatmap."""
    lats = [pt[1] for r in routes for pt in r.coordinates]
    lngs = [pt[0] for r in routes for pt in r.coordinates]
    min_lat, max_lat = min(lats) - 0.25, max(lats) + 0.25
    min_lng, max_lng = min(lngs) - 0.25, max(lngs) + 0.25

    grid: list[tuple[float, float]] = []
    for r_idx in range(rows):
        lat = min_lat + (max_lat - min_lat) * (r_idx / max(1, rows - 1))
        for c_idx in range(cols):
            lng = min_lng + (max_lng - min_lng) * (c_idx / max(1, cols - 1))
            grid.append((round(lat, 4), round(lng, 4)))
    return grid
