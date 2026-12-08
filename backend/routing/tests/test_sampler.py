from datetime import datetime, timezone

from routing.sampler import sample_route_checkpoints


def test_sample_route_checkpoints_intervals_and_eta() -> None:
    # ~138 miles straight north along lng=-105.0 from lat=39.0 to lat=41.0
    coords = [[-105.0, 39.0], [-105.0, 41.0]]
    departure = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)

    cps, total_miles = sample_route_checkpoints(
        coordinates_lng_lat=coords,
        total_duration_seconds=7200,  # 2 hours
        departure_time=departure,
        interval_miles=25,
    )

    assert 135.0 < total_miles < 142.0
    assert cps[0].mile_marker == 0.0
    assert cps[0].eta == departure
    assert cps[1].mile_marker == 25.0
    assert cps[-1].mile_marker == total_miles
    assert cps[-1].eta == datetime(2026, 12, 8, 14, 0, tzinfo=timezone.utc)
    # Monotonically increasing ETAs
    assert all(cps[i].eta < cps[i + 1].eta for i in range(len(cps) - 1))
