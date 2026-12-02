"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

const DEFAULT_LAT = 10.773547;
const DEFAULT_LNG = 106.703945;

export interface LocationMapPickerProps {
  latitude: number | null;
  longitude: number | null;
  radiusMeters?: number;
  onChange?: (coords: { latitude: number; longitude: number }) => void;
  readOnly?: boolean;
  className?: string;
}

export default function LocationMapPickerClient({
  latitude,
  longitude,
  radiusMeters = 200,
  onChange,
  readOnly = false,
  className = "h-64 w-full rounded-xl border",
}: LocationMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const hasValidCoords =
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;

  const centerLat = hasValidCoords ? latitude : DEFAULT_LAT;
  const centerLng = hasValidCoords ? longitude : DEFAULT_LNG;
  const initialCenterRef = useRef<[number, number]>([centerLat, centerLng]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const map = L.map(containerRef.current, {
      center: initialCenterRef.current,
      zoom: 15,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    if (!readOnly) {
      map.on("click", (event: L.LeafletMouseEvent) => {
        const lat = Number(event.latlng.lat.toFixed(6));
        const lng = Number(event.latlng.lng.toFixed(6));
        onChangeRef.current?.({ latitude: lat, longitude: lng });
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, [readOnly]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    if (!hasValidCoords) {
      markerRef.current?.remove();
      markerRef.current = null;
      circleRef.current?.remove();
      circleRef.current = null;
      return;
    }

    const pos: [number, number] = [centerLat, centerLng];
    const safeRadius =
      Number.isFinite(radiusMeters) && radiusMeters > 0 ? radiusMeters : 200;

    if (!markerRef.current) {
      markerRef.current = L.circleMarker(pos, {
        radius: 8,
        color: "#1d4ed8",
        weight: 2,
        fillColor: "#3b82f6",
        fillOpacity: 0.9,
      }).addTo(map);
    } else {
      markerRef.current.setLatLng(pos);
    }

    if (!circleRef.current) {
      circleRef.current = L.circle(pos, {
        radius: safeRadius,
        color: "#2563eb",
        weight: 1.5,
        fillColor: "#3b82f6",
        fillOpacity: 0.15,
      }).addTo(map);
    } else {
      circleRef.current.setLatLng(pos);
      circleRef.current.setRadius(safeRadius);
    }

    map.panTo(pos, { animate: true });
  }, [centerLat, centerLng, hasValidCoords, radiusMeters]);

  return <div ref={containerRef} className={className} />;
}
