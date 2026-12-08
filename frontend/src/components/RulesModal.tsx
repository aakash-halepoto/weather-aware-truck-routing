import { X } from "lucide-react";

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div>
            <h2 id="rules-modal-title" className="font-headline" style={{ margin: 0, fontSize: 18 }}>
              Weather Risk &amp; Load Rules
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--outline)" }}>
              Applied at every 10 / 25 / 50 mi checkpoint using estimated arrival time.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close rules dialog"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--outline)",
              cursor: "pointer",
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ border: "1px solid var(--outline-variant)", borderRadius: 10, overflowX: "auto" }}>
          <table className="rules-table font-mono-num">
            <thead>
              <tr>
                <th>Condition</th>
                <th><span className="risk-pill" style={{ background: "var(--risk-low-bg)", color: "var(--risk-low-fg)" }}>Low</span></th>
                <th><span className="risk-pill" style={{ background: "var(--risk-mod-bg)", color: "var(--risk-mod-fg)" }}>Moderate</span></th>
                <th><span className="risk-pill" style={{ background: "var(--risk-high-bg)", color: "var(--risk-high-fg)" }}>High</span></th>
                <th><span className="risk-pill" style={{ background: "var(--risk-sev-bg)", color: "var(--risk-sev-fg)" }}>Severe</span></th>
                <th><span className="risk-pill" style={{ background: "var(--risk-nt-bg)", color: "var(--risk-nt-fg)" }}>No Travel</span></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Wind (mph)</td>
                <td>&lt;25</td>
                <td>25–34</td>
                <td>35–44</td>
                <td>45–54</td>
                <td>≥55</td>
              </tr>
              <tr>
                <td>Rain (in/hr)</td>
                <td>&lt;0.10</td>
                <td>0.10–0.25</td>
                <td>0.25–0.50</td>
                <td>0.50–1.00</td>
                <td>&gt;1.00</td>
              </tr>
              <tr>
                <td>Snow (in/hr)</td>
                <td>&lt;0.5</td>
                <td>0.5–1.0</td>
                <td>1.0–2.0</td>
                <td>2.0–3.0</td>
                <td>&gt;3.0</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: "var(--surface-low)",
            border: "1px solid var(--outline-variant)",
            fontSize: 13,
            lineHeight: 1.5,
          }}
        >
          <strong style={{ display: "block", marginBottom: 4 }}>Load weight overrides</strong>
          <div>• ≥55 mph wind → No Travel for any load</div>
          <div>• 45–54 mph wind + &gt;30,000 lb → No Travel</div>
          <div>• 35–44 mph wind + &gt;40,000 lb → Severe</div>
        </div>
      </div>
    </div>
  );
}
