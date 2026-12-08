from unittest.mock import patch

import pytest
from rest_framework.test import APIClient

from routing.clients import RawRoute, UpstreamServiceError


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


def test_health_endpoint(api_client: APIClient) -> None:
    resp = api_client.get("/api/health/")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_analyze_rejects_invalid_interval_and_weight(api_client: APIClient) -> None:
    resp = api_client.post(
        "/api/routes/analyze/",
        {
            "origin": "Denver, CO",
            "destination": "Cheyenne, WY",
            "departure_time": "2026-12-08T15:00:00Z",
            "load_weight_lbs": -500,
            "interval_miles": 15,
        },
        format="json",
    )
    assert resp.status_code == 400
    assert "details" in resp.json()


def test_analyze_returns_3_routes_recommendation_and_heatmap(api_client: APIClient) -> None:
    fake_routes = [
        RawRoute("route-1", "Route 1 (I-25 N)", [[-104.99, 39.74], [-104.82, 41.14]], 5400, 160934),
        RawRoute("route-2", "Route 2 (US-85)", [[-104.99, 39.74], [-104.60, 40.40], [-104.82, 41.14]], 6000, 175000),
        RawRoute("route-3", "Route 3 (US-287)", [[-104.99, 39.74], [-105.10, 40.58], [-104.82, 41.14]], 6200, 180000),
    ]

    def fake_weather(points, forecast_days=3):
        times = [f"2026-12-08T{h:02d}:00" for h in range(24)] + [
            f"2026-12-09T{h:02d}:00" for h in range(24)
        ] + ["2026-12-10T00:00"]
        out = []
        for idx, _ in enumerate(points):
            # Make route-1 points windy (46 mph -> No Travel for >30k lb), others calm
            wind = 46.0 if idx < 5 else 12.0
            out.append(
                {
                    "time": times,
                    "wind_speed_10m": [wind] * len(times),
                    "rain": [0.0] * len(times),
                    "snowfall": [0.0] * len(times),
                }
            )
        return out

    with (
        patch("routing.views.geocode_place", side_effect=[(39.74, -104.99, "Denver, CO"), (41.14, -104.82, "Cheyenne, WY")]),
        patch("routing.views.fetch_three_routes", return_value=fake_routes),
        patch("routing.views.fetch_weather_batch", side_effect=fake_weather),
    ):
        resp = api_client.post(
            "/api/routes/analyze/",
            {
                "origin": "Denver, CO",
                "destination": "Cheyenne, WY",
                "departure_time": "2026-12-08T12:00:00Z",
                "load_weight_lbs": 35000,
                "interval_miles": 25,
            },
            format="json",
        )

    assert resp.status_code == 200
    body = resp.json()
    assert len(body["routes"]) == 3
    assert body["recommended_route_id"] == "route-2"
    assert len(body["heatmap_frames"]) == 49
    assert body["routes"][0]["summary"]["no_travel_miles"] > 0


def test_analyze_handles_upstream_error_gracefully(api_client: APIClient) -> None:
    with patch("routing.views.geocode_place", side_effect=UpstreamServiceError("Location not found")):
        resp = api_client.post(
            "/api/routes/analyze/",
            {
                "origin": "NowhereXYZ",
                "destination": "Cheyenne, WY",
                "departure_time": "2026-12-08T12:00:00Z",
                "load_weight_lbs": 20000,
                "interval_miles": 25,
            },
            format="json",
        )
    assert resp.status_code == 502
    assert "Location not found" in resp.json()["error"]
