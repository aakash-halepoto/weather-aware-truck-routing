from routing.recommender import RouteSummary, pick_recommended_route


def _summary(
    route_id: str,
    *,
    no_travel: float = 0.0,
    severe: float = 0.0,
    high: float = 0.0,
    avg: float = 0.5,
    duration: float = 300.0,
) -> RouteSummary:
    return RouteSummary(
        route_id=route_id,
        name=route_id,
        distance_miles=300.0,
        duration_minutes=duration,
        no_travel_miles=no_travel,
        severe_miles=severe,
        high_miles=high,
        moderate_miles=50.0,
        low_miles=250.0,
        average_risk=avg,
    )


def test_prefers_fewest_severe_miles_first() -> None:
    rec_id, _ = pick_recommended_route([
        _summary("r1", severe=25.0, high=0.0, avg=0.2, duration=200.0),
        _summary("r2", severe=0.0, high=50.0, avg=1.0, duration=400.0),
    ])
    assert rec_id == "r2"


def test_prefers_fewest_high_miles_second() -> None:
    rec_id, _ = pick_recommended_route([
        _summary("r1", severe=0.0, high=50.0, avg=0.5, duration=250.0),
        _summary("r2", severe=0.0, high=25.0, avg=0.9, duration=320.0),
    ])
    assert rec_id == "r2"


def test_prefers_lowest_avg_risk_then_shortest_time() -> None:
    rec_id, _ = pick_recommended_route([
        _summary("r1", severe=0.0, high=25.0, avg=0.8, duration=250.0),
        _summary("r2", severe=0.0, high=25.0, avg=0.4, duration=320.0),
        _summary("r3", severe=0.0, high=25.0, avg=0.4, duration=280.0),
    ])
    assert rec_id == "r3"


def test_avoids_no_travel_routes() -> None:
    rec_id, _ = pick_recommended_route([
        _summary("r1", no_travel=10.0, severe=0.0, high=0.0, avg=0.1, duration=180.0),
        _summary("r2", no_travel=0.0, severe=50.0, high=50.0, avg=2.0, duration=400.0),
    ])
    assert rec_id == "r2"
