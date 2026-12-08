from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

RiskLevel = Literal["Low", "Moderate", "High", "Severe", "No Travel"]

RISK_SCORES: dict[RiskLevel, int] = {
    "Low": 0,
    "Moderate": 1,
    "High": 2,
    "Severe": 3,
    "No Travel": 4,
}

# (upper_bound, inclusive_upper, level)
WIND_BANDS: tuple[tuple[float, bool, RiskLevel], ...] = (
    (25.0, False, "Low"),
    (35.0, False, "Moderate"),
    (45.0, False, "High"),
    (55.0, False, "Severe"),
)

RAIN_BANDS: tuple[tuple[float, bool, RiskLevel], ...] = (
    (0.10, False, "Low"),
    (0.25, True, "Moderate"),
    (0.50, True, "High"),
    (1.00, True, "Severe"),
)

SNOW_BANDS: tuple[tuple[float, bool, RiskLevel], ...] = (
    (0.5, False, "Low"),
    (1.0, True, "Moderate"),
    (2.0, True, "High"),
    (3.0, True, "Severe"),
)


@dataclass(frozen=True)
class RiskAssessment:
    level: RiskLevel
    score: int
    load_rule_applied: str | None = None


def _classify_band(
    value: float,
    bands: tuple[tuple[float, bool, RiskLevel], ...],
) -> RiskLevel:
    for limit, inclusive, level in bands:
        if value <= limit if inclusive else value < limit:
            return level
    return "No Travel"


def classify_checkpoint_risk(
    wind_mph: float,
    rain_in_hr: float,
    snow_in_hr: float,
    load_weight_lbs: float,
) -> RiskAssessment:
    """Classify checkpoint weather risk using weather thresholds and load-weight overrides."""
    wind_level = _classify_band(max(0.0, wind_mph), WIND_BANDS)
    rain_level = _classify_band(max(0.0, rain_in_hr), RAIN_BANDS)
    snow_level = _classify_band(max(0.0, snow_in_hr), SNOW_BANDS)

    load_rule: str | None = None
    if wind_mph >= 55.0:
        wind_level = "No Travel"
        load_rule = "Wind >= 55 mph: No Travel for any load"
    elif 45.0 <= wind_mph < 55.0 and load_weight_lbs > 30_000:
        wind_level = "No Travel"
        load_rule = "Wind 45-54 mph with >30,000 lb load: No Travel"
    elif 35.0 <= wind_mph < 45.0 and load_weight_lbs > 40_000:
        wind_level = "Severe"
        load_rule = "Wind 35-44 mph with >40,000 lb load: Severe"

    worst_level = max(
        (wind_level, rain_level, snow_level),
        key=lambda lvl: RISK_SCORES[lvl],
    )
    return RiskAssessment(
        level=worst_level,
        score=RISK_SCORES[worst_level],
        load_rule_applied=load_rule if worst_level == wind_level else None,
    )
