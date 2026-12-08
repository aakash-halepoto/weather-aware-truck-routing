import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import App from "../App";
import * as routesApi from "../api/routes";
import type { AnalyzeRoutesResponse } from "../types/route";

vi.mock("../components/RouteMap", () => ({
  RouteMap: ({
    selectedRouteId,
    heatmapFrame,
    heatmapLayer,
  }: {
    selectedRouteId: string | null;
    heatmapFrame: { hour_offset: number } | null;
    heatmapLayer: string;
  }) => (
    <div data-testid="mock-map">
      route={selectedRouteId} hour={heatmapFrame?.hour_offset ?? -1} layer={heatmapLayer}
    </div>
  ),
}));

const MOCK_RESPONSE: AnalyzeRoutesResponse = {
  origin: { lat: 41.88, lng: -87.63, label: "Chicago, IL" },
  destination: { lat: 41.25, lng: -95.93, label: "Omaha, NE" },
  recommended_route_id: "route-2",
  recommendation_reason: "Best balance of safety & time: 0.0 Severe mi, 0.0 High mi.",
  routes: [
    {
      route_id: "route-1",
      name: "Route 1 (I-90)",
      geometry: [[-87.63, 41.88], [-95.93, 41.25]],
      summary: {
        route_id: "route-1",
        name: "Route 1 (I-90)",
        distance_miles: 452,
        duration_minutes: 418,
        no_travel_miles: 25,
        severe_miles: 0,
        high_miles: 0,
        moderate_miles: 50,
        low_miles: 377,
        average_risk: 0.6,
        is_recommended: false,
        recommendation_reason: "",
      },
      checkpoints: [],
    },
    {
      route_id: "route-2",
      name: "Route 2 (I-80)",
      geometry: [[-87.63, 41.88], [-95.93, 41.25]],
      summary: {
        route_id: "route-2",
        name: "Route 2 (I-80)",
        distance_miles: 468,
        duration_minutes: 432,
        no_travel_miles: 0,
        severe_miles: 0,
        high_miles: 0,
        moderate_miles: 25,
        low_miles: 443,
        average_risk: 0.1,
        is_recommended: true,
        recommendation_reason: "Best balance of safety & time: 0.0 Severe mi, 0.0 High mi.",
      },
      checkpoints: [
        {
          index: 0,
          lat: 41.5,
          lng: -90.5,
          mile_marker: 150,
          eta: "2026-12-08T15:00:00Z",
          wind_mph: 18,
          rain_in_hr: 0.02,
          snow_in_hr: 0,
          risk_level: "Low",
          risk_score: 0,
          load_rule_applied: null,
        },
      ],
    },
    {
      route_id: "route-3",
      name: "Route 3 (I-74)",
      geometry: [[-87.63, 41.88], [-95.93, 41.25]],
      summary: {
        route_id: "route-3",
        name: "Route 3 (I-74)",
        distance_miles: 514,
        duration_minutes: 474,
        no_travel_miles: 0,
        severe_miles: 0,
        high_miles: 25,
        moderate_miles: 50,
        low_miles: 439,
        average_risk: 0.4,
        is_recommended: false,
        recommendation_reason: "",
      },
      checkpoints: [],
    },
  ],
  heatmap_frames: [
    { hour_offset: 0, timestamp: "2026-12-08T12:00:00Z", points: [] },
    { hour_offset: 1, timestamp: "2026-12-08T13:00:00Z", points: [] },
    { hour_offset: 2, timestamp: "2026-12-08T14:00:00Z", points: [] },
  ],
};

describe("Spotter Dispatch Weather-Aware Truck Routing", () => {
  it("shows custom validation messages when submitting empty inputs", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Calculate 3 routes" }));

    expect(screen.getByText("Please enter an origin city and state.")).toBeInTheDocument();
    expect(screen.getByText("Please enter a destination city and state.")).toBeInTheDocument();
    expect(screen.getByText("Please enter the truck load weight (lb).")).toBeInTheDocument();
  });

  it("submits inputs, renders 3 routes + inspector, switches heatmap layer, and scrubs slider", async () => {
    const spy = vi.spyOn(routesApi, "analyzeRoutes").mockResolvedValueOnce(MOCK_RESPONSE);

    render(<App />);

    fireEvent.change(screen.getByLabelText("Origin"), { target: { value: "Chicago, IL" } });
    fireEvent.change(screen.getByLabelText("Destination"), { target: { value: "Omaha, NE" } });
    fireEvent.change(screen.getByLabelText("Load weight (lb)"), { target: { value: "38500" } });
    fireEvent.click(screen.getByRole("button", { name: "10 mi" }));
    fireEvent.click(screen.getByRole("button", { name: "Calculate 3 routes" }));

    await waitFor(() => {
      expect(screen.getAllByText("Route 2 (I-80)").length).toBeGreaterThan(0);
    });

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        origin: "Chicago, IL",
        destination: "Omaha, NE",
        load_weight_lbs: 38500,
        interval_miles: 10,
      }),
    );

    expect(screen.getByText("Recommended")).toBeInTheDocument();
    expect(screen.getByText("MP 150")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Snow" }));
    const slider = screen.getByLabelText("Forecast Hour Slider");
    fireEvent.change(slider, { target: { value: "2" } });
    expect(screen.getByTestId("mock-map")).toHaveTextContent("route=route-2 hour=2 layer=snow");

    fireEvent.click(screen.getByRole("button", { name: "Risk & Load Rules" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
