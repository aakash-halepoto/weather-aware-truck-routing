export type RiskLevel = "Low" | "Moderate" | "High" | "Severe" | "No Travel";

export interface Checkpoint {
  index: number;
  lat: number;
  lng: number;
  mile_marker: number;
  eta: string;
  wind_mph: number;
  rain_in_hr: number;
  snow_in_hr: number;
  risk_level: RiskLevel;
  risk_score: number;
  load_rule_applied: string | null;
}

export interface RouteSummary {
  route_id: string;
  name: string;
  distance_miles: number;
  duration_minutes: number;
  no_travel_miles: number;
  severe_miles: number;
  high_miles: number;
  moderate_miles: number;
  low_miles: number;
  average_risk: number;
  is_recommended: boolean;
  recommendation_reason: string;
}

export interface RouteOption {
  route_id: string;
  name: string;
  geometry: [number, number][];
  summary: RouteSummary;
  checkpoints: Checkpoint[];
}

export interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
  risk_level: RiskLevel;
  wind_mph: number;
  rain_in_hr: number;
  snow_in_hr: number;
}

export interface HeatmapFrame {
  hour_offset: number;
  timestamp: string;
  points: HeatmapPoint[];
}

export interface AnalyzeRoutesResponse {
  origin: { lat: number; lng: number; label: string };
  destination: { lat: number; lng: number; label: string };
  recommended_route_id: string;
  recommendation_reason: string;
  routes: RouteOption[];
  heatmap_frames: HeatmapFrame[];
}

export interface AnalyzeRoutesRequest {
  origin: string;
  destination: string;
  departure_time: string;
  load_weight_lbs: number;
  interval_miles: 10 | 25 | 50;
}
