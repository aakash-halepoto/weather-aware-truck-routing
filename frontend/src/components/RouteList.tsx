import type { RiskLevel, RouteOption } from "../types/route";

interface RouteListProps {
  routes: RouteOption[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}

const RISK_BADGE: Record<RiskLevel, { bg: string; fg: string }> = {
  Low: { bg: "var(--risk-low-bg)", fg: "var(--risk-low-fg)" },
  Moderate: { bg: "var(--risk-mod-bg)", fg: "var(--risk-mod-fg)" },
  High: { bg: "var(--risk-high-bg)", fg: "var(--risk-high-fg)" },
  Severe: { bg: "var(--risk-sev-bg)", fg: "var(--risk-sev-fg)" },
  "No Travel": { bg: "var(--risk-nt-bg)", fg: "var(--risk-nt-fg)" },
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

export function RouteList({
  routes,
  selectedRouteId,
  onSelectRoute,
}: RouteListProps) {
  if (!routes.length) return null;

  const sorted = [...routes].sort((a, b) =>
    a.summary.is_recommended === b.summary.is_recommended
      ? 0
      : a.summary.is_recommended
        ? -1
        : 1,
  );

  let altCount = 0;

  return (
    <section aria-labelledby="routes-heading" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="routes-section-head">
        <h2 id="routes-heading">Route options ({routes.length})</h2>
        <span style={{ fontSize: 12, color: "var(--outline)" }}>Ranked by safety</span>
      </div>

      <div className="route-cards">
        {sorted.map((route) => {
          const s = route.summary;
          const isSelected = route.route_id === selectedRouteId;
          const risk = overallRisk(route);
          const badge = RISK_BADGE[risk];
          if (!s.is_recommended) altCount += 1;

          return (
            <div
              key={route.route_id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectRoute(route.route_id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectRoute(route.route_id);
                }
              }}
              className={`route-card ${isSelected ? "selected" : ""}`}
            >
              <div className="route-card-top">
                {s.is_recommended ? (
                  <span className="rec-pill">Recommended</span>
                ) : (
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--outline)" }}>
                    Alternative {altCount}
                  </span>
                )}
                <span className="risk-pill" style={{ background: badge.bg, color: badge.fg }}>
                  {risk}
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span className="font-headline" style={{ fontSize: 15, fontWeight: 600 }}>
                  {s.name}
                </span>
                <span className="font-mono-num" style={{ fontSize: 12, color: "var(--outline)" }}>
                  {s.distance_miles} mi · {formatDuration(s.duration_minutes)}
                </span>
              </div>

              <div className="font-mono-num" style={{ fontSize: 12, color: "var(--on-surface-variant)" }}>
                {s.severe_miles + s.no_travel_miles} Severe/NT mi · {s.high_miles} High mi · Avg {s.average_risk}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
