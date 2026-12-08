import { useEffect, useRef, useState, type ReactNode } from "react";

interface LocationInputProps {
  id: string;
  value: string;
  placeholder: string;
  icon: ReactNode;
  iconColor: string;
  onChange: (value: string) => void;
}

interface PhotonFeature {
  properties: {
    name?: string;
    city?: string;
    state?: string;
    countrycode?: string;
  };
}

function formatSuggestion(feat: PhotonFeature): string {
  const { name, city, state, countrycode } = feat.properties;
  const primary = name || city || "";
  const parts = [primary];
  if (state && state !== primary) parts.push(state);
  if (countrycode && countrycode !== "US") parts.push(countrycode);
  return parts.filter(Boolean).join(", ");
}

export function LocationInput({
  id,
  value,
  placeholder,
  icon,
  iconColor,
  onChange,
}: LocationInputProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const query = value.trim();
    if (!open || query.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en`,
          { signal: controller.signal },
        );
        if (!resp.ok) return;
        const data = (await resp.json()) as { features?: PhotonFeature[] };
        const labels = Array.from(
          new Set((data.features ?? []).map(formatSuggestion).filter(Boolean)),
        ).slice(0, 5);
        setSuggestions(labels);
        setActiveIndex(-1);
      } catch {
        // Ignore aborted or offline autocomplete requests
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  return (
    <div ref={wrapRef} className="autocomplete-wrap">
      <div className="input-wrap">
        <span className="input-icon" style={{ color: iconColor }}>
          {icon}
        </span>
        <input
          id={id}
          className="with-icon"
          value={value}
          autoComplete="off"
          placeholder={placeholder}
          required
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!open || !suggestions.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((i) => Math.min(suggestions.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter" && activeIndex >= 0) {
              e.preventDefault();
              onChange(suggestions[activeIndex]);
              setOpen(false);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
      </div>

      {open && suggestions.length > 0 && (
        <ul className="autocomplete-menu" role="listbox">
          {suggestions.map((item, idx) => (
            <li key={item}>
              <button
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                className={`autocomplete-item ${idx === activeIndex ? "active" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(item);
                  setOpen(false);
                }}
              >
                {item}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
