import pytest

from routing.risk import classify_checkpoint_risk


@pytest.mark.parametrize(
    ("wind", "expected"),
    [
        (24.9, "Low"),
        (25.0, "Moderate"),
        (34.9, "Moderate"),
        (35.0, "High"),
        (44.9, "High"),
        (45.0, "Severe"),
        (54.9, "Severe"),
        (55.0, "No Travel"),
    ],
)
def test_wind_thresholds_light_load(wind: float, expected: str) -> None:
    res = classify_checkpoint_risk(wind, rain_in_hr=0.0, snow_in_hr=0.0, load_weight_lbs=20_000)
    assert res.level == expected


@pytest.mark.parametrize(
    ("rain", "expected"),
    [
        (0.09, "Low"),
        (0.10, "Moderate"),
        (0.25, "Moderate"),
        (0.26, "High"),
        (0.50, "High"),
        (0.51, "Severe"),
        (1.00, "Severe"),
        (1.01, "No Travel"),
    ],
)
def test_rain_thresholds(rain: float, expected: str) -> None:
    res = classify_checkpoint_risk(wind_mph=5.0, rain_in_hr=rain, snow_in_hr=0.0, load_weight_lbs=20_000)
    assert res.level == expected


@pytest.mark.parametrize(
    ("snow", "expected"),
    [
        (0.49, "Low"),
        (0.50, "Moderate"),
        (1.00, "Moderate"),
        (1.01, "High"),
        (2.00, "High"),
        (2.01, "Severe"),
        (3.00, "Severe"),
        (3.01, "No Travel"),
    ],
)
def test_snow_thresholds(snow: float, expected: str) -> None:
    res = classify_checkpoint_risk(wind_mph=5.0, rain_in_hr=0.0, snow_in_hr=snow, load_weight_lbs=20_000)
    assert res.level == expected


def test_load_rules_override_wind_risk() -> None:
    # 45-54 mph + >30,000 lb -> No Travel
    assert classify_checkpoint_risk(45.0, 0.0, 0.0, 30_000).level == "Severe"
    heavy = classify_checkpoint_risk(45.0, 0.0, 0.0, 30_001)
    assert heavy.level == "No Travel"
    assert heavy.load_rule_applied is not None

    # 35-44 mph + >40,000 lb -> Severe
    assert classify_checkpoint_risk(35.0, 0.0, 0.0, 40_000).level == "High"
    very_heavy = classify_checkpoint_risk(35.0, 0.0, 0.0, 40_001)
    assert very_heavy.level == "Severe"
    assert very_heavy.load_rule_applied is not None

    # >=55 mph -> No Travel for any load
    assert classify_checkpoint_risk(55.0, 0.0, 0.0, 1_000).level == "No Travel"


def test_worst_condition_wins() -> None:
    res = classify_checkpoint_risk(wind_mph=10.0, rain_in_hr=0.6, snow_in_hr=3.2, load_weight_lbs=10_000)
    assert res.level == "No Travel"
    assert res.score == 4
