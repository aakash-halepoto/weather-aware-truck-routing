from __future__ import annotations

from dataclasses import asdict
from datetime import datetime, timezone
from typing import Any

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from .clients import (
    UpstreamServiceError,
    build_corridor_grid,
    fetch_three_routes,
    fetch_weather_batch,
    geocode_place,
)
from .recommender import pick_recommended_route, summarize_route
from .risk import classify_checkpoint_risk
from .sampler import sample_route_checkpoints
from .schemas import AnalyzeRouteRequestSerializer


def _match_hourly_weather(hourly: dict[str, Any], target_dt: datetime) -> tuple[float, float, float]:
    """Find the closest hourly forecast entry (wind_mph, rain_in_hr, snow_in_hr) for target_dt."""
    times = hourly.get("time") or []
    winds = hourly.get("wind_speed_10m") or []
    rains = hourly.get("rain") or []
    snows = hourly.get("snowfall") or []
    if not times:
        return 0.0, 0.0, 0.0

    target_utc = target_dt.astimezone(timezone.utc).replace(tzinfo=None)
    best_idx = 0
    best_diff = float("inf")
    for idx, t_str in enumerate(times):
        dt = datetime.fromisoformat(t_str)
        diff = abs((dt - target_utc).total_seconds())
        if diff < best_diff:
            best_diff = diff
            best_idx = idx

    wind = float(winds[best_idx] or 0.0) if best_idx < len(winds) else 0.0
    rain = float(rains[best_idx] or 0.0) if best_idx < len(rains) else 0.0
    snow = float(snows[best_idx] or 0.0) if best_idx < len(snows) else 0.0
    return round(wind, 1), round(rain, 2), round(snow, 2)


def _build_heatmap_frames(
    grid_points: list[tuple[float, float]],
    grid_weather: list[dict[str, Any]],
    load_weight_lbs: float,
) -> list[dict[str, Any]]:
    """Build 49 hourly heatmap frames (0..48 hours) for smooth client-side scrubbing."""
    base_times = (grid_weather[0].get("time") or []) if grid_weather else []
    num_hours = min(49, len(base_times))
    frames: list[dict[str, Any]] = []

    for h in range(num_hours):
        points_out: list[dict[str, Any]] = []
        for (lat, lng), wx in zip(grid_points, grid_weather):
            winds = wx.get("wind_speed_10m") or []
            rains = wx.get("rain") or []
            snows = wx.get("snowfall") or []
            wind = float(winds[h] or 0.0) if h < len(winds) else 0.0
            rain = float(rains[h] or 0.0) if h < len(rains) else 0.0
            snow = float(snows[h] or 0.0) if h < len(snows) else 0.0
            assessment = classify_checkpoint_risk(wind, rain, snow, load_weight_lbs)
            # Normalize intensity 0.1..1.0 for MapLibre heatmap weight
            intensity = round(max(0.1, assessment.score / 4.0), 2)
            points_out.append(
                {
                    "lat": lat,
                    "lng": lng,
                    "weight": intensity,
                    "risk_level": assessment.level,
                    "wind_mph": round(wind, 1),
                    "rain_in_hr": round(rain, 2),
                    "snow_in_hr": round(snow, 2),
                }
            )
        frames.append(
            {
                "hour_offset": h,
                "timestamp": base_times[h] + "Z" if not base_times[h].endswith("Z") else base_times[h],
                "points": points_out,
            }
        )
    return frames


@api_view(["GET"])
def health_check(_request: Request) -> Response:
    return Response({"status": "ok"})


@api_view(["POST"])
def analyze_routes(request: Request) -> Response:
    serializer = AnalyzeRouteRequestSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            {"error": "Invalid request parameters.", "details": serializer.errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    data = serializer.validated_data
    departure_dt: datetime = data["departure_time"]
    if departure_dt.tzinfo is None:
        departure_dt = departure_dt.replace(tzinfo=timezone.utc)
    load_weight = float(data["load_weight_lbs"])
    interval_miles = int(data["interval_miles"])

    try:
        o_lat, o_lng, o_name = geocode_place(data["origin"])
        d_lat, d_lng, d_name = geocode_place(data["destination"])
        raw_routes = fetch_three_routes((o_lat, o_lng), (d_lat, d_lng))

        sampled_per_route = []
        all_cp_coords: list[tuple[float, float]] = []
        for r in raw_routes:
            cps, dist_miles = sample_route_checkpoints(
                r.coordinates, r.duration_seconds, departure_dt, interval_miles
            )
            sampled_per_route.append((r, cps, dist_miles))
            all_cp_coords.extend((cp.lat, cp.lng) for cp in cps)

        grid_points = build_corridor_grid(raw_routes)
        combined_weather = fetch_weather_batch(all_cp_coords + grid_points, forecast_days=3)
    except UpstreamServiceError as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_502_BAD_GATEWAY,
        )

    cp_weather = combined_weather[: len(all_cp_coords)]
    grid_weather = combined_weather[len(all_cp_coords) :]

    routes_payload: list[dict[str, Any]] = []
    summaries = []
    wx_offset = 0

    for raw_route, cps, dist_miles in sampled_per_route:
        cp_dicts: list[dict[str, Any]] = []
        for cp in cps:
            wx = cp_weather[wx_offset]
            wx_offset += 1
            wind, rain, snow = _match_hourly_weather(wx, cp.eta)
            risk = classify_checkpoint_risk(wind, rain, snow, load_weight)
            cp_dicts.append(
                {
                    "index": cp.index,
                    "lat": cp.lat,
                    "lng": cp.lng,
                    "mile_marker": cp.mile_marker,
                    "eta": cp.eta.isoformat(),
                    "wind_mph": wind,
                    "rain_in_hr": rain,
                    "snow_in_hr": snow,
                    "risk_level": risk.level,
                    "risk_score": risk.score,
                    "load_rule_applied": risk.load_rule_applied,
                }
            )

        summary = summarize_route(
            route_id=raw_route.route_id,
            name=raw_route.name,
            distance_miles=dist_miles,
            duration_minutes=raw_route.duration_seconds / 60.0,
            checkpoints=cp_dicts,
            interval_miles=interval_miles,
        )
        summaries.append(summary)
        routes_payload.append(
            {
                "route_id": raw_route.route_id,
                "name": raw_route.name,
                "geometry": raw_route.coordinates,
                "summary": asdict(summary),
                "checkpoints": cp_dicts,
            }
        )

    rec_id, rec_reason = pick_recommended_route(summaries)
    for r_obj in routes_payload:
        is_rec = r_obj["route_id"] == rec_id
        r_obj["summary"]["is_recommended"] = is_rec
        if is_rec:
            r_obj["summary"]["recommendation_reason"] = rec_reason

    return Response(
        {
            "origin": {"lat": o_lat, "lng": o_lng, "label": o_name},
            "destination": {"lat": d_lat, "lng": d_lng, "label": d_name},
            "recommended_route_id": rec_id,
            "recommendation_reason": rec_reason,
            "routes": routes_payload,
            "heatmap_frames": _build_heatmap_frames(grid_points, grid_weather, load_weight),
        }
    )
