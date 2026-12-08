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

const MAJOR_FREIGHT_CITIES = [
  "Atlanta, Georgia", "Austin, Texas", "Baltimore, Maryland", "Baton Rouge, Louisiana",
  "Billings, Montana", "Birmingham, Alabama", "Boise, Idaho", "Boston, Massachusetts",
  "Buffalo, New York", "Charlotte, North Carolina", "Cheyenne, Wyoming", "Chicago, Illinois",
  "Cincinnati, Ohio", "Cleveland, Ohio", "Columbus, Ohio", "Dallas, Texas",
  "Denver, Colorado", "Des Moines, Iowa", "Detroit, Michigan", "El Paso, Texas",
  "Fargo, North Dakota", "Fort Worth, Texas", "Fresno, California", "Grand Rapids, Michigan",
  "Green Bay, Wisconsin", "Houston, Texas", "Indianapolis, Indiana", "Jacksonville, Florida",
  "Kansas City, Missouri", "Knoxville, Tennessee", "Laredo, Texas", "Las Vegas, Nevada",
  "Little Rock, Arkansas", "Los Angeles, California", "Louisville, Kentucky", "Lubbock, Texas",
  "Madison, Wisconsin", "Memphis, Tennessee", "Miami, Florida", "Milwaukee, Wisconsin",
  "Minneapolis, Minnesota", "Nashville, Tennessee", "New Orleans, Louisiana", "New York, New York",
  "Newark, New Jersey", "Oakland, California", "Oklahoma City, Oklahoma", "Omaha, Nebraska",
  "Orlando, Florida", "Philadelphia, Pennsylvania", "Phoenix, Arizona", "Pittsburgh, Pennsylvania",
  "Portland, Oregon", "Raleigh, North Carolina", "Reno, Nevada", "Richmond, Virginia",
  "Sacramento, California", "Salt Lake City, Utah", "San Antonio, Texas", "San Diego, California",
  "San Francisco, California", "Savannah, Georgia", "Seattle, Washington", "Shreveport, Louisiana",
  "Sioux Falls, South Dakota", "Spokane, Washington", "St. Louis, Missouri", "Tampa, Florida",
  "Toledo, Ohio", "Tucson, Arizona", "Tulsa, Oklahoma", "Wichita, Kansas",
];

const QUERY_CACHE = new Map<string, string[]>();

function formatSuggestion(feat: PhotonFeature): string {
  const { name, city, state, countrycode } = feat.properties;
  const primary = name || city || "";
  const parts = [primary];
  if (state && state !== primary) parts.push(state);
  if (countrycode && countrycode !== "US") parts.push(countrycode);
  return parts.filter(Boolean).join(", ");
}

function localMatches(query: string): string[] {
  const q = query.toLowerCase();
  return MAJOR_FREIGHT_CITIES.filter((c) => c.toLowerCase().includes(q)).slice(0, 5);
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

    const instant = localMatches(query);
    const cached = QUERY_CACHE.get(query.toLowerCase());
    if (cached) {
      setSuggestions(cached);
      setActiveIndex(-1);
      return;
    }
    if (instant.length) {
      setSuggestions(instant);
      setActiveIndex(-1);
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
        const remote = (data.features ?? []).map(formatSuggestion).filter(Boolean);
        const merged = Array.from(new Set([...instant, ...remote])).slice(0, 5);
        QUERY_CACHE.set(query.toLowerCase(), merged);
        setSuggestions(merged);
        setActiveIndex(-1);
      } catch {
        // Ignore aborted or offline autocomplete requests
      }
    }, 150);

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
