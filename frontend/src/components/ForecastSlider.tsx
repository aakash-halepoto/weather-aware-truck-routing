import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { HeatmapFrame } from "../types/route";
import type { HeatmapLayer } from "./RouteMap";

interface ForecastSliderProps {
  frames: HeatmapFrame[];
  hourIndex: number;
  layer: HeatmapLayer;
  onChangeHour: (hour: number) => void;
}

const LAYER_LABELS: Record<HeatmapLayer, string> = {
  wind: "Wind gust heatmap",
  rain: "Precipitation (rain) heatmap",
  snow: "Snowfall corridor heatmap",
};

export function ForecastSlider({
  frames,
  hourIndex,
  layer,
  onChangeHour,
}: ForecastSliderProps) {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const id = window.setInterval(() => {
      onChangeHour((hourIndex + 1) % frames.length);
    }, 350);
    return () => window.clearInterval(id);
  }, [playing, hourIndex, frames.length, onChangeHour]);

  if (!frames.length) return null;
  const current = frames[Math.min(hourIndex, frames.length - 1)];

  return (
    <div className="scrubber-wrap">
      <div className="scrubber-card">
        <div className="scrubber-top">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className="play-circle"
              aria-label={playing ? "Pause 48-hour forecast" : "Play 48-hour forecast"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700 }}>Corridor forecast</span>
                <span className="hour-badge">
                  +{String(current.hour_offset).padStart(2, "0")}h
                </span>
              </div>
              <div className="font-mono-num" style={{ fontSize: 11, color: "var(--outline)", marginTop: 2 }}>
                {new Date(current.timestamp).toUTCString()}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              className="step-btn"
              onClick={() => {
                setPlaying(false);
                onChangeHour(Math.max(0, hourIndex - 1));
              }}
            >
              -1h
            </button>
            <button
              type="button"
              className="step-btn"
              onClick={() => {
                setPlaying(false);
                onChangeHour(Math.min(frames.length - 1, hourIndex + 1));
              }}
            >
              +1h
            </button>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--on-surface-variant)", marginLeft: 6 }}>
              {LAYER_LABELS[layer]}
            </span>
          </div>
        </div>

        <input
          aria-label="Forecast Hour Slider"
          type="range"
          min={0}
          max={frames.length - 1}
          value={hourIndex}
          className="forecast-slider"
          onChange={(e) => {
            setPlaying(false);
            onChangeHour(Number(e.target.value));
          }}
        />
        <div className="slider-ticks">
          <span>0h</span>
          <span>12h</span>
          <span>24h</span>
          <span>36h</span>
          <span>48h</span>
        </div>
      </div>
    </div>
  );
}
