from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class RouteSummary:
    route_id: str
    name: str
    distance_miles: float
    duration_minutes: float
    no_travel_miles: float
    severe_miles: float
    high_miles: float
    moderate_miles: float
    low_miles: float
    average_risk: float
    is_recommended: bool = False
    recommendation_reason: str = ""


def summarize_route(
    route_id: str,
    name: str,
    distance_miles: float,
    duration_minutes: float,
    checkpoints: list[dict[str, Any]],
    interval_miles: int,
) -> RouteSummary:
    """Aggregate risk mileage and average risk score for a single route."""
    buckets = {"Low": 0.0, "Moderate": 0.0, "High": 0.0, "Severe": 0.0, "No Travel": 0.0}
    total_score = 0.0

    for i, cp in enumerate(checkpoints):
        if i < len(checkpoints) - 1:
            span = max(0.0, checkpoints[i + 1]["mile_marker"] - cp["mile_marker"])
        else:
            span = max(0.0, distance_miles - cp["mile_marker"])
            if span == 0 and len(checkpoints) == 1:
                span = distance_miles
        level = cp["risk_level"]
        buckets[level] += span
        total_score += cp["risk_score"]

    avg_risk = round(total_score / len(checkpoints), 2) if checkpoints else 0.0

    return RouteSummary(
        route_id=route_id,
        name=name,
        distance_miles=round(distance_miles, 1),
        duration_minutes=round(duration_minutes, 1),
        no_travel_miles=round(buckets["No Travel"], 1),
        severe_miles=round(buckets["Severe"], 1),
        high_miles=round(buckets["High"], 1),
        moderate_miles=round(buckets["Moderate"], 1),
        low_miles=round(buckets["Low"], 1),
        average_risk=avg_risk,
    )


def pick_recommended_route(summaries: list[RouteSummary]) -> tuple[str, str]:
    """
    Rank routes by:
    1. Travelable (0 No Travel miles) over No Travel routes
    2. Fewest Severe miles
    3. Fewest High miles
    4. Lowest average risk
    5. Shortest travel time
    Returns (recommended_route_id, human_readable_reason).
    """
    if not summaries:
        raise ValueError("Cannot recommend from an empty route list.")

    ranked = sorted(
        summaries,
        key=lambda r: (
            r.no_travel_miles > 0,
            r.no_travel_miles,
            r.severe_miles,
            r.high_miles,
            r.average_risk,
            r.duration_minutes,
        ),
    )
    best = ranked[0]
    if best.no_travel_miles > 0:
        reason = (
            f"All routes hit No Travel conditions; {best.name} has the fewest "
            f"No Travel miles ({best.no_travel_miles} mi)."
        )
    else:
        reason = (
            f"Best balance of safety & time: {best.severe_miles} Severe mi, "
            f"{best.high_miles} High mi, avg risk {best.average_risk}, "
            f"{round(best.duration_minutes / 60, 1)}h travel."
        )
    return best.route_id, reason
