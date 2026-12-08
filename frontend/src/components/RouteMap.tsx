import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Checkpoint, HeatmapFrame, HeatmapPoint, RiskLevel, RouteOption } from "../types/route";

export type MapTheme = "dispatch-light" | "dispatch-dark" | "liberty" | "positron";
export type HeatmapLayer = "wind" | "rain" | "snow";

interface RouteMapProps {
  routes: RouteOption[];
  selectedRouteId: string | null;
  heatmapFrame: HeatmapFrame | null;
  heatmapLayer?: HeatmapLayer;
  focusedCheckpoint?: Checkpoint | null;
  mapTheme?: MapTheme;
  is3D?: boolean;
}

const RISK_COLORS: Record<RiskLevel, string> = {
  Low: "#15803D",
  Moderate: "#A16207",
  High: "#C2410C",
  Severe: "#B91C1C",
  "No Travel": "#7F1D1D",
};

interface StylePalette {
  bg: string;
  park: string;
  water: string;
  waterway: string;
  building: string;
  stateBorder: string;
  countryBorder: string;
  roadMinor: string;
  roadPrimary: string;
  roadMotorway: string;
  roadLabel: string;
  stateLabel: string;
  cityLabel: string;
  poiLabel: string;
  halo: string;
}

function buildDispatchStyle(p: StylePalette): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      openmaptiles: {
        type: "vector",
        url: "https://tiles.openfreemap.org/planet",
      },
    },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    layers: [
      { id: "background", type: "background", paint: { "background-color": p.bg } },
      {
        id: "park",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "park",
        paint: { "fill-color": p.park, "fill-opacity": 0.6 },
      },
      {
        id: "water",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        paint: { "fill-color": p.water },
      },
      {
        id: "waterway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "waterway",
        paint: { "line-color": p.waterway, "line-width": 1.2 },
      },
      {
        id: "building",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        paint: { "fill-color": p.building, "fill-opacity": 0.55 },
      },
      {
        id: "boundary-state",
        type: "line",
        source: "openmaptiles",
        "source-layer": "boundary",
        filter: ["==", ["get", "admin_level"], 4],
        paint: {
          "line-color": p.stateBorder,
          "line-width": 1.2,
          "line-dasharray": [4, 3],
        },
      },
      {
        id: "boundary-country",
        type: "line",
        source: "openmaptiles",
        "source-layer": "boundary",
        filter: ["==", ["get", "admin_level"], 2],
        paint: { "line-color": p.countryBorder, "line-width": 1.8 },
      },
      {
        id: "road-minor",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 9,
        filter: ["in", ["get", "class"], ["literal", ["secondary", "tertiary", "minor", "service"]]],
        paint: { "line-color": p.roadMinor, "line-width": 1 },
      },
      {
        id: "road-primary",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 5,
        filter: ["in", ["get", "class"], ["literal", ["trunk", "primary"]]],
        paint: { "line-color": p.roadPrimary, "line-width": 1.6 },
      },
      {
        id: "road-motorway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["==", ["get", "class"], "motorway"],
        paint: {
          "line-color": p.roadMotorway,
          "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1.4, 10, 3.2],
        },
      },
      {
        id: "road-labels",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "transportation_name",
        minzoom: 6,
        layout: {
          "symbol-placement": "line",
          "text-field": ["coalesce", ["get", "ref"], ["get", "name:latin"]],
          "text-font": ["Noto Sans Bold"],
          "text-size": 10,
        },
        paint: { "text-color": p.roadLabel, "text-halo-color": p.halo, "text-halo-width": 1.5 },
      },
      {
        id: "place-state",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        maxzoom: 7,
        filter: ["==", ["get", "class"], "state"],
        layout: {
          "text-field": ["get", "name:latin"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 11,
          "text-transform": "uppercase",
          "text-letter-spacing": 0.15,
        },
        paint: { "text-color": p.stateLabel, "text-halo-color": p.bg, "text-halo-width": 1.5 },
      },
      {
        id: "place-city",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        filter: ["in", ["get", "class"], ["literal", ["city", "town", "village", "suburb", "hamlet"]]],
        layout: {
          "text-field": ["get", "name:latin"],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 4, 10, 10, 14],
        },
        paint: { "text-color": p.cityLabel, "text-halo-color": p.halo, "text-halo-width": 1.6 },
      },
      {
        id: "poi-driver-stops",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "poi",
        minzoom: 11,
        filter: [
          "in",
          ["get", "class"],
          ["literal", ["lodging", "fuel", "restaurant", "fast_food", "parking", "hospital", "cafe"]],
        ],
        layout: {
          "icon-image": [
            "match",
            ["get", "class"],
            "lodging", "poi-lodging",
            "fuel", "poi-fuel",
            "parking", "poi-parking",
            "hospital", "poi-hospital",
            "poi-food",
          ],
          "icon-size": 0.9,
          "icon-allow-overlap": true,
          "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": 11,
          "text-offset": [0, 1.0],
          "text-anchor": "top",
          "text-max-width": 10,
          "text-optional": true,
        },
        paint: { "text-color": p.poiLabel, "text-halo-color": p.halo, "text-halo-width": 1.5 },
      },
    ],
  };
}

const DISPATCH_DARK_STYLE = buildDispatchStyle({
  bg: "#09182b",
  park: "#0b2234",
  water: "#030e1c",
  waterway: "#06172b",
  building: "#13263d",
  stateBorder: "#24364a",
  countryBorder: "#334d68",
  roadMinor: "#15263a",
  roadPrimary: "#1e3550",
  roadMotorway: "#2b4b70",
  roadLabel: "#93c5fd",
  stateLabel: "#4b6785",
  cityLabel: "#9fb8d6",
  poiLabel: "#cbd5e1",
  halo: "#051120",
});

const DISPATCH_LIGHT_STYLE = buildDispatchStyle({
  bg: "#eef4ff",
  park: "#dcfce7",
  water: "#c9dcf5",
  waterway: "#b6d0f2",
  building: "#dbe7f8",
  stateBorder: "#94a3b8",
  countryBorder: "#64748b",
  roadMinor: "#ffffff",
  roadPrimary: "#cbd5e1",
  roadMotorway: "#93c5fd",
  roadLabel: "#1d4ed8",
  stateLabel: "#64748b",
  cityLabel: "#091d2f",
  poiLabel: "#334155",
  halo: "#ffffff",
});

const THEME_STYLES: Record<MapTheme, string | maplibregl.StyleSpecification> = {
  "dispatch-light": DISPATCH_LIGHT_STYLE,
  "dispatch-dark": DISPATCH_DARK_STYLE,
  liberty: "https://tiles.openfreemap.org/styles/liberty",
  positron: "https://tiles.openfreemap.org/styles/positron",
};

function layerWeight(pt: HeatmapPoint, layer: HeatmapLayer): number {
  if (layer === "wind") return Math.min(1, Math.max(0.15, pt.wind_mph / 45));
  if (layer === "rain") return pt.rain_in_hr <= 0 ? 0 : Math.min(1, Math.max(0.25, pt.rain_in_hr / 0.5));
  return pt.snow_in_hr <= 0 ? 0 : Math.min(1, Math.max(0.25, pt.snow_in_hr / 1.5));
}

function buildPopupNode(cp: Checkpoint, routeName: string): HTMLElement {
  const wrap = document.createElement("div");
  const addLine = (label: string, value: string, bold = false) => {
    const row = document.createElement("div");
    const b = document.createElement(bold ? "strong" : "span");
    b.textContent = label ? `${label}: ${value}` : value;
    row.appendChild(b);
    wrap.appendChild(row);
  };

  addLine("", `${routeName} — MP ${cp.mile_marker}`, true);
  addLine("Risk", cp.risk_level, true);
  addLine("ETA", new Date(cp.eta).toUTCString());
  addLine("Wind", `${cp.wind_mph} mph`);
  addLine("Rain", `${cp.rain_in_hr} in/hr`);
  addLine("Snow", `${cp.snow_in_hr} in/hr`);
  if (cp.load_rule_applied) {
    addLine("Rule", cp.load_rule_applied);
  }
  return wrap;
}

const POI_EMOJIS: Record<string, string> = {
  "poi-lodging": "🏨",
  "poi-fuel": "⛽",
  "poi-parking": "🅿️",
  "poi-hospital": "🏥",
  "poi-food": "🍽️",
};

function registerPoiEmojiIcons(map: maplibregl.Map) {
  const size = 36;
  for (const [id, emoji] of Object.entries(POI_EMOJIS)) {
    if (map.hasImage(id)) continue;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.font = '24px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, size / 2, size / 2 + 2);
    const imgData = ctx.getImageData(0, 0, size, size);
    map.addImage(id, { width: size, height: size, data: imgData.data }, { pixelRatio: 2 });
  }
}

function ensureCustomLayers(map: maplibregl.Map) {
  registerPoiEmojiIcons(map);
  if (!map.getSource("heatmap-src")) {
    map.addSource("heatmap-src", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
  }
  if (!map.getLayer("corridor-heatmap")) {
    map.addLayer({
      id: "corridor-heatmap",
      type: "heatmap",
      source: "heatmap-src",
      paint: {
        "heatmap-weight": ["get", "weight"],
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 3, 1.1, 7, 1.6, 10, 2.2],
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 3, 45, 6, 80, 9, 120],
        "heatmap-opacity": 0.65,
        "heatmap-color": [
          "interpolate",
          ["linear"],
          ["heatmap-density"],
          0, "rgba(0,0,0,0)",
          0.18, "rgba(56,189,248,0.35)",
          0.4, "rgba(34,197,94,0.55)",
          0.62, "rgba(234,179,8,0.72)",
          0.82, "rgba(249,115,22,0.84)",
          1, "rgba(220,38,38,0.92)",
        ],
      },
    });
  }

  if (!map.getSource("routes-src")) {
    map.addSource("routes-src", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
  }
  if (!map.getLayer("routes-line-alt")) {
    map.addLayer({
      id: "routes-line-alt",
      type: "line",
      source: "routes-src",
      filter: ["==", ["get", "is_active"], false],
      paint: {
        "line-color": "#66798F",
        "line-width": 3.5,
        "line-opacity": 0.65,
        "line-dasharray": [2, 1.5],
      },
    });
  }
  if (!map.getLayer("routes-line-casing")) {
    map.addLayer({
      id: "routes-line-casing",
      type: "line",
      source: "routes-src",
      filter: ["==", ["get", "is_active"], true],
      paint: {
        "line-color": "#ffffff",
        "line-width": 9,
        "line-opacity": 0.9,
      },
    });
  }
  if (!map.getLayer("routes-line-active")) {
    map.addLayer({
      id: "routes-line-active",
      type: "line",
      source: "routes-src",
      filter: ["==", ["get", "is_active"], true],
      paint: {
        "line-color": "#2563eb",
        "line-width": 5,
        "line-opacity": 1,
      },
    });
  }

  if (!map.getSource("checkpoints-src")) {
    map.addSource("checkpoints-src", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
  }
  if (!map.getLayer("checkpoints-dots")) {
    map.addLayer({
      id: "checkpoints-dots",
      type: "circle",
      source: "checkpoints-src",
      filter: ["==", ["get", "is_active"], true],
      paint: {
        "circle-radius": 6.5,
        "circle-color": ["get", "color"],
        "circle-stroke-width": 2,
        "circle-stroke-color": "#ffffff",
      },
    });
  }
}

export function RouteMap({
  routes,
  selectedRouteId,
  heatmapFrame,
  heatmapLayer = "wind",
  focusedCheckpoint = null,
  mapTheme = "dispatch-light",
  is3D = false,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const latestDataRef = useRef({ routes, selectedRouteId, heatmapFrame, heatmapLayer });
  latestDataRef.current = { routes, selectedRouteId, heatmapFrame, heatmapLayer };

  const syncDataToMap = (map: maplibregl.Map) => {
    const { routes: curRoutes, selectedRouteId: curId, heatmapFrame: curFrame, heatmapLayer: curLayer } =
      latestDataRef.current;
    const activeId = curId ?? curRoutes[0]?.route_id ?? null;

    const routeFeatures = curRoutes.map((r) => ({
      type: "Feature" as const,
      properties: {
        route_id: r.route_id,
        is_active: r.route_id === activeId,
      },
      geometry: { type: "LineString" as const, coordinates: r.geometry },
    }));

    const cpFeatures = curRoutes.flatMap((r) =>
      r.checkpoints.map((cp) => ({
        type: "Feature" as const,
        properties: {
          color: RISK_COLORS[cp.risk_level],
          is_active: r.route_id === activeId,
          route_name: r.name,
          cp_json: JSON.stringify(cp),
        },
        geometry: { type: "Point" as const, coordinates: [cp.lng, cp.lat] },
      })),
    );

    const heatFeatures = (curFrame?.points ?? []).map((pt) => ({
      type: "Feature" as const,
      properties: { weight: layerWeight(pt, curLayer) },
      geometry: { type: "Point" as const, coordinates: [pt.lng, pt.lat] },
    }));

    (map.getSource("routes-src") as maplibregl.GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: routeFeatures,
    });
    (map.getSource("checkpoints-src") as maplibregl.GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: cpFeatures,
    });
    (map.getSource("heatmap-src") as maplibregl.GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: heatFeatures,
    });
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: THEME_STYLES[mapTheme],
      center: [-95.5, 41.2],
      zoom: 4.5,
      pitch: is3D ? 45 : 0,
    });
    map.addControl(new maplibregl.NavigationControl(), "top-left");

    map.on("style.load", () => {
      ensureCustomLayers(map);
      syncDataToMap(map);
    });

    map.on("click", "checkpoints-dots", (e) => {
      const feat = e.features?.[0];
      if (!feat || feat.geometry.type !== "Point") return;
      const props = feat.properties as Record<string, string>;
      const cp = JSON.parse(props.cp_json) as Checkpoint;
      popupRef.current?.remove();
      popupRef.current = new maplibregl.Popup({ closeButton: true })
        .setLngLat(feat.geometry.coordinates as [number, number])
        .setDOMContent(buildPopupNode(cp, props.route_name))
        .addTo(map);
    });

    map.on("mouseenter", "checkpoints-dots", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "checkpoints-dots", () => {
      map.getCanvas().style.cursor = "";
    });

    mapRef.current = map;
    return () => {
      markersRef.current.forEach((m) => m.remove());
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    mapRef.current?.setStyle(THEME_STYLES[mapTheme]);
  }, [mapTheme]);

  useEffect(() => {
    mapRef.current?.easeTo({ pitch: is3D ? 45 : 0, duration: 450 });
  }, [is3D]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.isStyleLoaded()) {
      ensureCustomLayers(map);
      syncDataToMap(map);
    }

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (routes.length && routes[0].geometry.length >= 2) {
      const first = routes[0].geometry[0];
      const last = routes[0].geometry[routes[0].geometry.length - 1];
      markersRef.current.push(
        new maplibregl.Marker({ color: "#3b82f6" }).setLngLat(first).addTo(map),
        new maplibregl.Marker({ color: "#ef4444" }).setLngLat(last).addTo(map),
      );
      const bounds = new maplibregl.LngLatBounds();
      for (const r of routes) {
        for (const pt of r.geometry) bounds.extend(pt);
      }
      map.fitBounds(bounds, { padding: 72, duration: 500 });
    }
  }, [routes, selectedRouteId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    syncDataToMap(map);
  }, [heatmapFrame, heatmapLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedCheckpoint || !map.isStyleLoaded()) return;
    const activeRoute = routes.find((r) => r.route_id === selectedRouteId) ?? routes[0];
    map.flyTo({ center: [focusedCheckpoint.lng, focusedCheckpoint.lat], zoom: 8, duration: 600 });
    popupRef.current?.remove();
    popupRef.current = new maplibregl.Popup({ closeButton: true })
      .setLngLat([focusedCheckpoint.lng, focusedCheckpoint.lat])
      .setDOMContent(buildPopupNode(focusedCheckpoint, activeRoute?.name ?? "Route"))
      .addTo(map);
  }, [focusedCheckpoint, routes, selectedRouteId]);

  return <div ref={containerRef} className="map-container" />;
}
