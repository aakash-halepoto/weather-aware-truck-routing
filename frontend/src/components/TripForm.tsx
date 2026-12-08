import { useState, type FormEvent } from "react";
import { ArrowUpDown, MapPin, Navigation, Route } from "lucide-react";
import type { AnalyzeRoutesRequest } from "../types/route";
import { LocationInput } from "./LocationInput";

interface TripFormProps {
  loading: boolean;
  onSubmit: (payload: AnalyzeRoutesRequest) => void;
  onMetaChange?: (meta: { origin: string; destination: string; weight: number; interval: number }) => void;
}

interface FormErrors {
  origin?: string;
  destination?: string;
  departure?: string;
  loadWeight?: string;
}

function defaultDepartureLocal(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function TripForm({ loading, onSubmit, onMetaChange }: TripFormProps) {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [departure, setDeparture] = useState(defaultDepartureLocal);
  const [loadWeight, setLoadWeight] = useState("");
  const [intervalMiles, setIntervalMiles] = useState<10 | 25 | 50>(25);
  const [errors, setErrors] = useState<FormErrors>({});

  const weightNum = Number(loadWeight) || 0;

  const notifyMeta = (o = origin, d = destination, w = weightNum, i = intervalMiles) => {
    onMetaChange?.({ origin: o, destination: d, weight: w, interval: i });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};

    if (origin.trim().length < 2) {
      nextErrors.origin = "Please enter an origin city and state.";
    }
    if (destination.trim().length < 2) {
      nextErrors.destination = "Please enter a destination city and state.";
    }
    if (!departure) {
      nextErrors.departure = "Please select a departure date and time.";
    }
    if (!loadWeight.trim()) {
      nextErrors.loadWeight = "Please enter the truck load weight (lb).";
    } else if (Number.isNaN(Number(loadWeight)) || weightNum < 0 || weightNum > 200000) {
      nextErrors.loadWeight = "Load weight must be between 0 and 200,000 lb.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    notifyMeta();
    onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      departure_time: new Date(departure).toISOString(),
      load_weight_lbs: weightNum,
      interval_miles: intervalMiles,
    });
  };

  return (
    <form className="params-card" onSubmit={handleSubmit} noValidate>
      <div className="params-header">
        <h2>Trip parameters</h2>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="field">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <label htmlFor="origin" className="field-label">Origin</label>
            <button
              type="button"
              aria-label="Swap origin and destination"
              title="Swap origin and destination"
              onClick={() => {
                setOrigin(destination);
                setDestination(origin);
                setErrors((prev) => ({ ...prev, origin: undefined, destination: undefined }));
                notifyMeta(destination, origin, weightNum, intervalMiles);
              }}
              style={{
                display: "inline-grid",
                placeItems: "center",
                padding: 2,
                border: "none",
                background: "transparent",
                color: "var(--primary)",
                cursor: "pointer",
              }}
            >
              <ArrowUpDown size={13} />
            </button>
          </div>
          <LocationInput
            id="origin"
            value={origin}
            placeholder="City, State"
            icon={<Navigation size={14} />}
            iconColor="var(--primary)"
            onChange={(val) => {
              setOrigin(val);
              if (errors.origin) setErrors((prev) => ({ ...prev, origin: undefined }));
              notifyMeta(val, destination, weightNum, intervalMiles);
            }}
          />
          {errors.origin && <span className="field-error" role="alert">{errors.origin}</span>}
        </div>

        <div className="field">
          <label htmlFor="destination" className="field-label">Destination</label>
          <LocationInput
            id="destination"
            value={destination}
            placeholder="City, State"
            icon={<MapPin size={14} />}
            iconColor="var(--secondary)"
            onChange={(val) => {
              setDestination(val);
              if (errors.destination) setErrors((prev) => ({ ...prev, destination: undefined }));
              notifyMeta(origin, val, weightNum, intervalMiles);
            }}
          />
          {errors.destination && <span className="field-error" role="alert">{errors.destination}</span>}
        </div>
      </div>

      <div className="row-2">
        <label className="field">
          <span className="field-label">Departure</span>
          <input
            id="departure"
            type="datetime-local"
            className="font-mono-num"
            value={departure}
            onChange={(e) => {
              setDeparture(e.target.value);
              if (errors.departure) setErrors((prev) => ({ ...prev, departure: undefined }));
            }}
          />
          {errors.departure && <span className="field-error" role="alert">{errors.departure}</span>}
        </label>

        <label className="field">
          <span className="field-label">Load weight (lb)</span>
          <input
            id="load-weight"
            type="number"
            className="font-mono-num"
            min={0}
            max={200000}
            step={500}
            placeholder="e.g. 35000"
            value={loadWeight}
            onChange={(e) => {
              setLoadWeight(e.target.value);
              if (errors.loadWeight) setErrors((prev) => ({ ...prev, loadWeight: undefined }));
              notifyMeta(origin, destination, Number(e.target.value) || 0, intervalMiles);
            }}
          />
          {errors.loadWeight && <span className="field-error" role="alert">{errors.loadWeight}</span>}
        </label>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span className="field-label">Weather sampling interval</span>
        <div className="segmented" role="group" aria-label="Checkpoint sampling interval">
          {([10, 25, 50] as const).map((val) => (
            <button
              key={val}
              type="button"
              className={`interval-btn ${intervalMiles === val ? "active" : ""}`}
              onClick={() => {
                setIntervalMiles(val);
                notifyMeta(origin, destination, weightNum, val);
              }}
            >
              {val} mi
            </button>
          ))}
        </div>
      </div>

      <button type="submit" className="cta-btn" disabled={loading}>
        <Route size={16} />
        <span>{loading ? "Calculating 3 routes..." : "Calculate 3 routes"}</span>
      </button>
    </form>
  );
}
