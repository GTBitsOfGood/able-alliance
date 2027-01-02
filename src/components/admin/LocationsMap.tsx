"use client";

import { toast } from "react-toast";
import React, { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { Location } from "@db/generated/browser";
import type { LngLat } from "@/types/admin";

const DEFAULT_CENTER: [number, number] = [-84.3988077, 33.7760948];
const DEFAULT_ZOOM = 15;

const MAP_CLASS =
  "w-full h-160 border border-grey-stroke-weak rounded-[0.8rem] overflow-hidden";

interface LocationsMapProps {
  /** Existing locations, each rendered as a dot with a hover label. */
  locations: (Pick<Location, "id" | "name" | "latitude" | "longitude"> & {
    total?: number;
  })[];
  scaleByActivity?: boolean;
  showLabels?: boolean;
  /** Point to mark with a pin, e.g. the location being created. */
  selected?: LngLat | null;
  selectedLabel?: string;
  /** When provided, clicking the map reports the clicked coordinates. */
  onSelect?: (point: LngLat) => void;
  className?: string;
}

function createLocationDot(
  name: string,
  size = 15,
  showLabel = true,
): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.className = "group flex items-center justify-center overflow-visible";

  const tooltip = document.createElement("div");
  tooltip.className = `pointer-events-none absolute bottom-[calc(100%+0.5rem)] left-1/2 z-10 -translate-x-1/2 rounded-[1.2rem]
      border border-grey-text-strong bg-brand-text px-[0.8rem] py-[0.4rem] font-paragraph text-[1.1rem]
      font-semibold whitespace-nowrap text-solid-bg-base opacity-0 transition-opacity duration-150
      group-hover:opacity-100 group-focus:opacity-100`;
  tooltip.textContent = name;

  const dot = document.createElement("div");
  dot.className =
    "size-6 rounded-full border-2 border-grey-text-strong bg-map-location-fill";

  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  wrapper.setAttribute("aria-label", name);
  if (showLabel) wrapper.tabIndex = 0;
  else wrapper.classList.add("pointer-events-none");

  if (showLabel) wrapper.appendChild(tooltip);
  wrapper.appendChild(dot);
  return wrapper;
}

function createPin(labelText: string): HTMLDivElement {
  const root = document.createElement("div");
  root.className = "flex flex-col items-center";

  const label = document.createElement("div");
  label.className =
    "rounded-[1.6rem] border-2 border-grey-text-strong bg-map-pin px-[1.1rem] py-[0.45rem] font-paragraph text-[1.1rem] leading-[1.4rem] font-bold whitespace-nowrap text-solid-bg-base";
  label.textContent = labelText;

  const stem = document.createElement("div");
  stem.className = "w-[0.2rem] h-[2.2rem] bg-map-pin";

  const dot = document.createElement("div");
  dot.className =
    "size-[1.4rem] rounded-full border-2 border-grey-text-strong bg-map-pin";

  root.appendChild(label);
  root.appendChild(stem);
  root.appendChild(dot);
  return root;
}

export default function LocationsMap({
  locations,
  selected,
  selectedLabel = "New location",
  scaleByActivity = false,
  showLabels = true,
  onSelect,
  className,
}: LocationsMapProps) {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const dotMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const pinMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const framedRef = useRef(false);
  const onSelectRef = useRef(onSelect);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const selectable = Boolean(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !token) return;

    let map: mapboxgl.Map;
    try {
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({
        container,
        style: "mapbox://styles/mapbox/streets-v12",
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
      });
    } catch (e) {
      // Surface failures from the external map API to the user.
      const message = e instanceof Error ? e.message : "Unknown error";
      toast.error(message);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMapError(message);
      return;
    }
    mapRef.current = map;

    map.on("load", () => {
      map.resize();
      setMapLoaded(true);
    });
    map.on("click", (e) => {
      onSelectRef.current?.({
        longitude: e.lngLat.lng,
        latitude: e.lngLat.lat,
      });
    });

    return () => {
      dotMarkersRef.current.forEach((marker) => marker.remove());
      dotMarkersRef.current = [];
      pinMarkerRef.current?.remove();
      pinMarkerRef.current = null;
      framedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    map.getCanvas().style.cursor = selectable ? "crosshair" : "";
  }, [mapLoaded, selectable]);

  // Draw a dot for every location. Frame them all in view only the first
  // time, so real-time updates don't move the camera out from under the user.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    dotMarkersRef.current.forEach((marker) => marker.remove());
    const maxTotal = Math.max(1, ...locations.map(({ total }) => total ?? 0));
    dotMarkersRef.current = locations.map((loc) =>
      new mapboxgl.Marker({
        element: createLocationDot(
          scaleByActivity ? `${loc.name}: ${loc.total ?? 0} stops` : loc.name,
          scaleByActivity
            ? Math.sqrt(36 + ((loc.total ?? 0) / maxTotal) * 1564)
            : 15,
          showLabels,
        ),
        anchor: "center",
      })
        .setLngLat([loc.longitude, loc.latitude])
        .addTo(map),
    );

    if (framedRef.current || locations.length === 0) return;
    framedRef.current = true;
    if (locations.length === 1) {
      map.jumpTo({
        center: [locations[0].longitude, locations[0].latitude],
        zoom: DEFAULT_ZOOM,
      });
    } else {
      const bounds = new mapboxgl.LngLatBounds();
      for (const loc of locations) bounds.extend([loc.longitude, loc.latitude]);
      map.fitBounds(bounds, {
        padding: 64,
        maxZoom: DEFAULT_ZOOM,
        duration: 0,
      });
    }
  }, [mapLoaded, locations, scaleByActivity, showLabels]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    if (!selected) {
      pinMarkerRef.current?.remove();
      pinMarkerRef.current = null;
      return;
    }
    const lngLat: [number, number] = [selected.longitude, selected.latitude];
    if (pinMarkerRef.current) {
      pinMarkerRef.current.setLngLat(lngLat);
    } else {
      pinMarkerRef.current = new mapboxgl.Marker({
        element: createPin(selectedLabel),
        anchor: "bottom",
      })
        .setLngLat(lngLat)
        .addTo(map);
    }
  }, [mapLoaded, selected, selectedLabel]);

  if (!token || mapError) {
    return (
      <div
        className={`${MAP_CLASS ?? ""} flex items-center justify-center font-paragraph text-[1.4rem] text-grey-text-weak ${className ?? ""}`}
      >
        {mapError
          ? `Unable to load map. ${mapError}`
          : "Map unavailable: NEXT_PUBLIC_MAPBOX_TOKEN is not set."}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`${MAP_CLASS} ${className ?? ""}`} />
  );
}
