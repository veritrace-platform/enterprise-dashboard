"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

type LatLng = [number, number];

export interface RouteMapFacility {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
}

export interface RouteMapProps {
  origin: RouteMapFacility;
  destination: RouteMapFacility;
  checkpoints: RouteMapFacility[];
  /** Recorded positions, oldest first. */
  track: LatLng[];
  /** Stretches of the track where the temperature was out of bounds. */
  breachStretches: LatLng[][];
  /** Marks the last position as the current one. */
  isMoving: boolean;
  labels: {
    map: string;
    origin: string;
    destination: string;
    checkpoint: string;
    current: string;
    last: string;
  };
  className?: string;
}

const COLOR = {
  route: "#2563eb",
  breach: "#be123c",
  origin: "#0f172a",
  destination: "#047857",
  checkpoint: "#7c3aed",
  planned: "#64748b",
} as const;

/** Names come from other companies, so tooltips are built from text and never from HTML. */
function tooltip(label: string, detail?: string): HTMLElement {
  const root = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = label;
  root.append(strong);
  if (detail) {
    root.append(document.createElement("br"), detail);
  }
  return root;
}

export default function RouteMapClient({
  origin,
  destination,
  checkpoints,
  track,
  breachStretches,
  isMoving,
  labels,
  className = "h-64 w-full",
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const fittedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }
    const map = L.map(containerRef.current, { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      fittedRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) {
      return;
    }

    const originAt: LatLng = [origin.latitude, origin.longitude];
    const destinationAt: LatLng = [destination.latitude, destination.longitude];

    // Fit once for the planned route and once more when positions arrive, so that live readings never move the view.
    const fitKey = track.length > 0 ? "track" : "plan";
    if (fittedRef.current !== fitKey) {
      map.fitBounds(L.latLngBounds([originAt, destinationAt, ...track]), {
        padding: [36, 36],
        maxZoom: 16,
        animate: false,
      });
      fittedRef.current = fitKey;
    }

    layer.clearLayers();

    const current = track.at(-1);
    L.polyline([current ?? originAt, destinationAt], {
      color: COLOR.planned,
      weight: 2,
      opacity: 0.7,
      dashArray: "4 7",
      interactive: false,
    }).addTo(layer);
    if (track.length > 1) {
      L.polyline(track, {
        color: COLOR.route,
        weight: 4,
        opacity: 0.9,
        interactive: false,
      }).addTo(layer);
    }
    for (const stretch of breachStretches) {
      L.polyline(stretch, {
        color: COLOR.breach,
        weight: 5,
        interactive: false,
      }).addTo(layer);
    }

    const facility = (
      item: RouteMapFacility,
      at: LatLng,
      color: string,
      label: string,
    ) => {
      if (item.radiusMeters) {
        L.circle(at, {
          radius: item.radiusMeters,
          color,
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.1,
          interactive: false,
        }).addTo(layer);
      }
      L.circleMarker(at, {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      })
        .bindTooltip(tooltip(label, item.name))
        .addTo(layer);
    };

    facility(origin, originAt, COLOR.origin, labels.origin);
    facility(destination, destinationAt, COLOR.destination, labels.destination);
    for (const checkpoint of checkpoints) {
      facility(
        checkpoint,
        [checkpoint.latitude, checkpoint.longitude],
        COLOR.checkpoint,
        labels.checkpoint,
      );
    }

    if (current) {
      if (isMoving) {
        L.circleMarker(current, {
          radius: 14,
          stroke: false,
          fillColor: COLOR.route,
          fillOpacity: 0.2,
          interactive: false,
        }).addTo(layer);
      }
      L.circleMarker(current, {
        radius: 7,
        color: "#ffffff",
        weight: 2.5,
        fillColor: COLOR.route,
        fillOpacity: 1,
      })
        .bindTooltip(tooltip(isMoving ? labels.current : labels.last))
        .addTo(layer);
    }
  }, [
    origin,
    destination,
    checkpoints,
    track,
    breachStretches,
    isMoving,
    labels,
  ]);

  // z-0 opens a stacking context, so the map's controls stay under the page's sheets and toasts.
  return (
    <section
      ref={containerRef}
      aria-label={labels.map}
      className={`relative z-0 ${className}`}
    />
  );
}
