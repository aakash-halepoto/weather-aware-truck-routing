from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timedelta

EARTH_RADIUS_MILES = 3958.7613


@dataclass(frozen=True)
class Checkpoint:
    index: int
    lat: float
    lng: float
    mile_marker: float
    eta: datetime


def haversine_miles(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return great-circle distance in miles between two (lat, lng) points."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    )
    return 2 * EARTH_RADIUS_MILES * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def sample_route_checkpoints(
    coordinates_lng_lat: list[list[float]],
    total_duration_seconds: float,
    departure_time: datetime,
    interval_miles: int,
) -> tuple[list[Checkpoint], float]:
    """
    Sample checkpoints along a GeoJSON LineString ([lng, lat]) every `interval_miles`.
    Returns (checkpoints, total_distance_miles).
    """
    if len(coordinates_lng_lat) < 2:
        raise ValueError("Route must contain at least 2 coordinates.")
    if interval_miles <= 0:
        raise ValueError("interval_miles must be positive.")

    cum_miles = [0.0]
    for i in range(1, len(coordinates_lng_lat)):
        lng1, lat1 = coordinates_lng_lat[i - 1]
        lng2, lat2 = coordinates_lng_lat[i]
        cum_miles.append(cum_miles[-1] + haversine_miles(lat1, lng1, lat2, lng2))

    total_miles = cum_miles[-1]
    if total_miles == 0:
        lng0, lat0 = coordinates_lng_lat[0]
        return [Checkpoint(0, lat0, lng0, 0.0, departure_time)], 0.0

    targets: list[float] = [0.0]
    next_mark = float(interval_miles)
    while next_mark < total_miles:
        targets.append(next_mark)
        next_mark += interval_miles
    if total_miles - targets[-1] > 0.5:
        targets.append(total_miles)

    checkpoints: list[Checkpoint] = []
    seg_idx = 0
    for idx, target in enumerate(targets):
        while seg_idx < len(cum_miles) - 2 and cum_miles[seg_idx + 1] < target:
            seg_idx += 1

        seg_start = cum_miles[seg_idx]
        seg_end = cum_miles[seg_idx + 1]
        seg_len = seg_end - seg_start
        ratio = 0.0 if seg_len == 0 else (target - seg_start) / seg_len

        lng1, lat1 = coordinates_lng_lat[seg_idx]
        lng2, lat2 = coordinates_lng_lat[seg_idx + 1]
        lat = lat1 + ratio * (lat2 - lat1)
        lng = lng1 + ratio * (lng2 - lng1)

        elapsed_sec = (target / total_miles) * total_duration_seconds
        eta = departure_time + timedelta(seconds=elapsed_sec)
        checkpoints.append(
            Checkpoint(
                index=idx,
                lat=round(lat, 5),
                lng=round(lng, 5),
                mile_marker=round(target, 1),
                eta=eta,
            )
        )

    return checkpoints, round(total_miles, 1)
