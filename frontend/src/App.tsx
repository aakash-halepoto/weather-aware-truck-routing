import { useEffect, useState } from "react";
import { Box, CloudRain, CloudSnow, Layers, Moon, Route, Scale, Sun, Wind } from "lucide-react";
import { analyzeRoutes } from "./api/routes";
import { ForecastSlider } from "./components/ForecastSlider";
import { InspectorDrawer } from "./components/InspectorDrawer";
import { RouteList } from "./components/RouteList";
import { RouteMap, type HeatmapLayer, type MapTheme } from "./components/RouteMap";
import { RulesModal } from "./components/RulesModal";
import { TripForm } from "./components/TripForm";
import type { AnalyzeRoutesRequest, AnalyzeRoutesResponse, Checkpoint } from "./types/route";

export function App() {
  const [data, setData] = useState<AnalyzeRoutesResponse | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [focusedCheckpoint, setFocusedCheckpoint] = useState<Checkpoint | null>(null);
  const [hourIndex, setHourIndex] = useState(0);
  const [heatmapLayer, setHeatmapLayer] = useState<HeatmapLayer>("wind");
  const [isDark, setIsDark] = useState(false);
  const [mapTheme, setMapTheme] = useState<MapTheme>("dispatch-light");
  const [is3D, setIs3D] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tripMeta, setTripMeta] = useState({
    origin: "",
    destination: "",
    weight: 0,
    interval: 25,
  });

  const handleAnalyze = async (payload: AnalyzeRoutesRequest) => {
    setLoading(true);
    setError(null);
    try {
      const result = await analyzeRoutes(payload);
      setData(result);
      setSelectedRouteId(result.recommended_route_id);
      setFocusedCheckpoint(null);
      setHourIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze routes.");
    } finally {
      setLoading(false);
    }
  };

  const activeRoute =
    data?.routes.find((r) => r.route_id === selectedRouteId) ?? data?.routes[0] ?? null;
  const currentFrame = data?.heatmap_frames?.[hourIndex] ?? null;

  return (
    <div className="dispatch-shell">
      <header className="top-header">
        <div className="brand-group">
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <h1 className="brand-title">Spotter Dispatch</h1>
            <span className="brand-sub">Weather Aware Truck Routing</span>
          </div>
        </div>

        {tripMeta.origin.trim() && tripMeta.destination.trim() && (
          <div className="header-pill font-mono-num">
            <Route size={14} color="var(--primary)" />
            <span>
              {tripMeta.origin} → {tripMeta.destination} · {tripMeta.weight.toLocaleString()} lb ·{" "}
              {tripMeta.interval} mi
            </span>
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className="rules-btn"
            aria-label="Toggle color theme"
            onClick={() => {
              const nextDark = !isDark;
              setIsDark(nextDark);
              setMapTheme(nextDark ? "dispatch-dark" : "dispatch-light");
            }}
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
            <span>{isDark ? "Light" : "Dark"}</span>
          </button>
          <button type="button" className="rules-btn" onClick={() => setRulesOpen(true)}>
            <Scale size={15} color="var(--secondary)" />
            <span>Risk &amp; Load Rules</span>
          </button>
        </div>
      </header>

      <main className="workspace-grid">
        <aside className="left-rail">
          <TripForm loading={loading} onSubmit={handleAnalyze} onMetaChange={setTripMeta} />

          {error && (
            <div className="error-banner" role="alert">
              {error}
            </div>
          )}

          <RouteList
            routes={data?.routes ?? []}
            selectedRouteId={selectedRouteId}
            onSelectRoute={(id) => {
              setSelectedRouteId(id);
              setFocusedCheckpoint(null);
            }}
          />
        </aside>

        <section aria-label="Interactive route and weather heatmap" className="map-stage">
          <div className="map-top-bar">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <div className="floating-group" role="group" aria-label="Weather heatmap layer">
                <button
                  type="button"
                  className={`layer-btn ${heatmapLayer === "wind" ? "active" : ""}`}
                  onClick={() => setHeatmapLayer("wind")}
                >
                  <Wind size={14} />
                  Wind
                </button>
                <button
                  type="button"
                  className={`layer-btn ${heatmapLayer === "rain" ? "active" : ""}`}
                  onClick={() => setHeatmapLayer("rain")}
                >
                  <CloudRain size={14} />
                  Rain
                </button>
                <button
                  type="button"
                  className={`layer-btn ${heatmapLayer === "snow" ? "active" : ""}`}
                  onClick={() => setHeatmapLayer("snow")}
                >
                  <CloudSnow size={14} />
                  Snow
                </button>
              </div>

              <div className="floating-group">
                <button
                  type="button"
                  className="layer-btn"
                  onClick={() =>
                    setMapTheme((t) =>
                      t === "dispatch-light"
                        ? "liberty"
                        : t === "liberty"
                          ? "positron"
                          : t === "positron"
                            ? "dispatch-dark"
                            : "dispatch-light",
                    )
                  }
                >
                  <Layers size={14} />
                  {mapTheme}
                </button>
                <button
                  type="button"
                  className={`layer-btn ${is3D ? "active" : ""}`}
                  onClick={() => setIs3D((v) => !v)}
                >
                  <Box size={14} />
                  {is3D ? "3D" : "2D"}
                </button>
              </div>
            </div>

            <div className="legend-pill" aria-label="Risk Legend">
              <span style={{ color: "var(--on-surface-variant)" }}>Risk:</span>
              <span className="legend-item">
                <i className="dot" style={{ background: "var(--risk-low)" }} />
                Low
              </span>
              <span className="legend-item">
                <i className="dot" style={{ background: "var(--risk-mod)" }} />
                Mod
              </span>
              <span className="legend-item">
                <i className="dot" style={{ background: "var(--risk-high)" }} />
                High
              </span>
              <span className="legend-item">
                <i className="dot" style={{ background: "var(--risk-sev)" }} />
                Sev
              </span>
              <span className="legend-item">
                <i className="dot" style={{ background: "var(--risk-nt)" }} />
                No Travel
              </span>
            </div>
          </div>

          <RouteMap
            routes={data?.routes ?? []}
            selectedRouteId={selectedRouteId}
            heatmapFrame={currentFrame}
            heatmapLayer={heatmapLayer}
            focusedCheckpoint={focusedCheckpoint}
            mapTheme={mapTheme}
            is3D={is3D}
          />

          <ForecastSlider
            frames={data?.heatmap_frames ?? []}
            hourIndex={hourIndex}
            layer={heatmapLayer}
            onChangeHour={setHourIndex}
          />
        </section>

        <InspectorDrawer
          route={activeRoute}
          intervalMiles={tripMeta.interval}
          focusedCheckpoint={focusedCheckpoint}
          onFocusCheckpoint={setFocusedCheckpoint}
        />
      </main>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}

export default App;
