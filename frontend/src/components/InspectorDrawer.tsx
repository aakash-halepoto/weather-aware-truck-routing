import type { Checkpoint, RiskLevel, RouteOption } from "../types/route";

interface InspectorDrawerProps {
  route: RouteOption | null;
  intervalMiles: number;
  focusedCheckpoint: Checkpoint | null;
  onFocusCheckpoint: (cp: Checkpoint) => void;
}

const RISK_STYLE: Record<RiskLevel, { bg: string; fg: string; bar: string }> = {
  Low: { bg: "var(--risk-low-bg)", fg: "var(--risk-low-fg)", bar: "var(--risk-low)" },
  Moderate: { bg: "var(--risk-mod-bg)", fg: "var(--risk-mod-fg)", bar: "var(--risk-mod)" },
  High: { bg: "var(--risk-high-bg)", fg: "var(--risk-high-fg)", bar: "var(--risk-high)" },
  Severe: { bg: "var(--risk-sev-bg)", fg: "var(--risk-sev-fg)", bar: "var(--risk-sev)" },
  "No Travel": { bg: "var(--risk-nt-bg)", fg: "var(--risk-nt-fg)", bar: "var(--risk-nt)" },
};

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function overallRisk(route: RouteOption): RiskLevel {
  const s = route.summary;
  if (s.no_travel_miles > 0) return "No Travel";
  if (s.severe_miles > 0) return "Severe";
  if (s.high_miles > 0) return "High";
  if (s.moderate_miles > 0) return "Moderate";
  return "Low";
}

export function InspectorDrawer({
  route,
  intervalMiles,
  focusedCheckpoint,
  onFocusCheckpoint,
}: InspectorDrawerProps) {
  if (!route) {
    return (
      <aside className="right-rail">
        <div className="inspector-head">
          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--primary)" }}>
            Route Inspector
          </span>
          <h2 className="font-headline" style={{ margin: 0, fontSize: 18 }}>
            No route selected
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--outline)" }}>
            Run an analysis to inspect checkpoint ETAs, wind gusts, precipitation, and risk exposure by mile.
          </p>
        </div>
      </aside>
    );
  }

  const s = route.summary;
  const level = overallRisk(route);
  const badgeStyle = RISK_STYLE[level];
  const total = Math.max(1, s.distance_miles);
  const segments: { label: RiskLevel; miles: number }[] = [
    { label: "Low", miles: s.low_miles },
    { label: "Moderate", miles: s.moderate_miles },
    { label: "High", miles: s.high_miles },
    { label: "Severe", miles: s.severe_miles },
    { label: "No Travel", miles: s.no_travel_miles },
  ];

  return (
    <aside className="right-rail">
      <div className="inspector-head">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--primary)" }}>
            {s.is_recommended ? "Recommended route" : "Alternative route"}
          </span>
          <span
            className="risk-pill"
            style={{ background: badgeStyle.bg, color: badgeStyle.fg }}
          >
            {level}
          </span>
        </div>

        <h2 className="font-headline" style={{ margin: 0, fontSize: 18 }}>
          {s.name}
        </h2>

        <div className="font-mono-num" style={{ fontSize: 12, color: "var(--outline)" }}>
          {s.distance_miles} mi · {formatDuration(s.duration_minutes)}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
            <span style={{ fontWeight: 700 }}>Risk exposure by mile</span>
            <span className="font-mono-num" style={{ color: "var(--outline)" }}>
              Avg {s.average_risk}
            </span>
          </div>
          <div className="risk-bar-track">
            {segments.map(
              (seg) =>
                seg.miles > 0 && (
                  <div
                    key={seg.label}
                    style={{
                      width: `${(seg.miles / total) * 100}%`,
                      background: RISK_STYLE[seg.label].bar,
                    }}
                  />
                ),
            )}
          </div>
          <div className="risk-bar-legend">
            {segments.map(
              (seg) =>
                seg.miles > 0 && (
                  <span key={seg.label}>
                    {seg.label}: {seg.miles} mi
                  </span>
                ),
            )}
          </div>
        </div>
      </div>

      <div className="cp-drawer-head">
        <span>Checkpoints (every {intervalMiles} mi)</span>
        <span className="count-pill">{route.checkpoints.length}</span>
      </div>

      <div className="cp-list">
        {route.checkpoints.map((cp) => {
          const cpBadge = RISK_STYLE[cp.risk_level];
          const isFocused = focusedCheckpoint?.index === cp.index;
          const precip =
            cp.snow_in_hr > 0
              ? `${cp.snow_in_hr} in/hr snow`
              : `${cp.rain_in_hr} in/hr rain`;
          const etaTime = new Date(cp.eta).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });
          return (
            <button
              key={cp.index}
              type="button"
              className={`cp-item ${isFocused ? "focused" : ""}`}
              onClick={() => onFocusCheckpoint(cp)}
            >
              <div style={{ minWidth: 0 }}>
                <div className="font-mono-num" style={{ fontSize: 12, fontWeight: 600 }}>
                  MP {cp.mile_marker}
                </div>
                <div
                  className="font-mono-num"
                  style={{ fontSize: 11, color: "var(--outline)", marginTop: 2 }}
                >
                  {etaTime} · {cp.wind_mph} mph · {precip}
                </div>
              </div>
              <span
                className="risk-pill"
                style={{ background: cpBadge.bg, color: cpBadge.fg, flexShrink: 0 }}
              >
                {cp.risk_level}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
