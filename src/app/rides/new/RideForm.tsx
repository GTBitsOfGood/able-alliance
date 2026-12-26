"use client";

import RecurrenceFields from "@/components/RecurrenceFields/RecurrenceFields";
import BogSwitch from "@/components/BogSwitch/BogSwitch";
import type {
  RecurrenceFrequency,
  RecurrenceRequest,
} from "@/schemas/rideSeries";
import type { RouteResponse } from "@/types/api";
import {
  canStudentEditRide,
  EDITABLE_RIDE_STATUSES,
} from "@/utils/route-status";
import { STUDENT_EDIT_MIN_NOTICE_HOURS } from "@/utils/consts";

import React, { useState, useEffect, useRef } from "react";
import { useWindowSize } from "react-use";
import { fromZonedTime } from "date-fns-tz";
import { estTimeStr, estNowWallClock } from "@/utils/dateEst";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { TimeInput } from "@/components/TimeInput/TimeInput";
import { SearchableSelect } from "@/components/SearchableSelect/SearchableSelect";
import { RideTimingNote } from "@/components/RideTimingNote/RideTimingNote";
import { useLocationUpdates } from "@/hooks/useLocationUpdates";
import {
  TRIP_WINDOW_MAX_MINUTES,
  SERVICE_END_TIME,
  SERVICE_START_TIME,
} from "@/utils/consts";
import styles from "./styles.module.css";
import { getEarliestPickupTime, getTripWindowBounds } from "@/utils/rideTiming";

import mapboxgl from "mapbox-gl";
import { getDirectionsGeometry, getRouteLinePaint } from "@/utils/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";

import type { Location } from "@db/generated/browser";

function TripWindowErrorIcon({ className }: { className?: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      className={className}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M8.257 3.099C9.022 1.739 10.979 1.739 11.743 3.099L17.323 13.019C18.073 14.353 17.11 15.999 15.581 15.999H4.42C2.89 15.999 1.927 14.353 2.677 13.019L8.257 3.099ZM11 13C11 13.2652 10.8946 13.5196 10.7071 13.7071C10.5196 13.8946 10.2652 14 10 14C9.73478 14 9.48043 13.8946 9.29289 13.7071C9.10536 13.5196 9 13.2652 9 13C9 12.7348 9.10536 12.4804 9.29289 12.2929C9.48043 12.1054 9.73478 12 10 12C10.2652 12 10.5196 12.1054 10.7071 12.2929C10.8946 12.4804 11 12.7348 11 13ZM10 5C9.73478 5 9.48043 5.10536 9.29289 5.29289C9.10536 5.48043 9 5.73478 9 6V9C9 9.26522 9.10536 9.51957 9.29289 9.70711C9.48043 9.89464 9.73478 10 10 10C10.2652 10 10.5196 9.89464 10.7071 9.70711C10.8946 9.51957 11 9.26522 11 9V6C11 5.73478 10.8946 5.48043 10.7071 5.29289C10.5196 5.10536 10.2652 5 10 5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function isServiceDay(date: Date): boolean {
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

// Calendar dates on this page are New York days (see toEstUtc in handleSubmit),
// so "today" and "now" come from the New York clock, not the browser's.
function startOfToday(): Date {
  const now = estNowWallClock();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function isPastDay(date: Date): boolean {
  return date < startOfToday();
}

// Today, or the next weekday if today is a weekend or service has ended.
function getDefaultRideDate(): Date {
  const date = startOfToday();
  while (!isServiceDay(date) || !getEarliestPickupTime(date)) {
    date.setDate(date.getDate() + 1);
  }
  return date;
}

function getDefaultRideTimes() {
  const pickupTime =
    getEarliestPickupTime(getDefaultRideDate()) ?? SERVICE_START_TIME;
  const bounds = getTripWindowBounds(pickupTime);
  return {
    pickupTime,
    tripWindowFromTime: bounds.from,
    tripWindowToTime: bounds.to,
  };
}

export function RideForm({
  editId,
  admin = false,
}: {
  editId?: string;
  admin?: boolean;
}) {
  const router = useRouter();
  const { width: windowWidth } = useWindowSize();
  const isMobileLayout = windowWidth <= 900;
  const isMobileLayoutRef = useRef(isMobileLayout);
  useEffect(() => {
    isMobileLayoutRef.current = isMobileLayout;
  }, [isMobileLayout]);

  function scrollFieldIntoView(e: React.FocusEvent<HTMLElement>) {
    if (!isMobileLayout) return;
    e.target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [editAllowed, setEditAllowed] = useState(!editId);
  const [originalRide, setOriginalRide] = useState<RouteResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [pickupLocationName, setPickupLocationName] = useState("");
  const [dropoffLocationName, setDropoffLocationName] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    getDefaultRideDate,
  );
  const [defaultTimes] = useState(getDefaultRideTimes);
  const [pickupTime, setPickupTime] = useState(defaultTimes.pickupTime);
  const [tripWindowFromTime, setTripWindowFromTime] = useState(
    defaultTimes.tripWindowFromTime,
  );
  const [tripWindowToTime, setTripWindowToTime] = useState(
    defaultTimes.tripWindowToTime,
  );
  const [currentMonth, setCurrentMonth] = useState(getDefaultRideDate);
  const [tripWindowErrorField, setTripWindowErrorField] = useState<
    "from" | "to" | null
  >(null);
  const [isRecurring, setIsRecurring] = useState(false);
  const [repeatDays, setRepeatDays] = useState<number[]>([
    getDefaultRideDate().getDay(),
  ]);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("weekly");
  const [recurrenceEndsOn, setRecurrenceEndsOn] = useState("");

  const recurrenceRequest: RecurrenceRequest = {
    frequency,
    daysOfWeek: repeatDays,
    ...(recurrenceEndsOn ? { endsOn: recurrenceEndsOn } : {}),
  };

  const selectedDateKey = selectedDate
    ? `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`
    : "";

  const errorRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  // map.loaded() is false whenever the camera is moving or tiles are loading,
  // and "load" fires only once, so track the initial load ourselves.
  const mapLoadedRef = useRef(false);
  const focusSelectedLocationsRef = useRef<
    (map: mapboxgl.Map, duration: number) => void
  >(() => {});
  const markerRefs = useRef<mapboxgl.Marker[]>([]);
  const dotMarkerRefs = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    if (error) {
      errorRef.current?.focus();
      errorRef.current?.scrollIntoView({ block: "center" });
    }
  }, [error]);

  useEffect(() => {
    async function fetchLocations() {
      try {
        const res = await fetch("/api/locations");
        if (!res.ok) throw new Error("Failed to fetch locations");
        const data = (await res.json()) as Location[];
        setLocations(data);

        if (editId) {
          const rideRes = await fetch(`/api/routes/${editId}`);
          const ride = (await rideRes.json()) as RouteResponse & {
            error?: string;
          };
          if (!rideRes.ok) throw new Error(ride.error ?? "Unable to load ride");
          setOriginalRide(ride);
          const allowed = admin
            ? EDITABLE_RIDE_STATUSES.has(ride.status)
            : canStudentEditRide(ride);
          setEditAllowed(allowed);
          if (!allowed)
            setError(
              `This ride cannot be edited. Students must edit more than ${STUDENT_EDIT_MIN_NOTICE_HOURS} hours before pickup.`,
            );
          const day = new Date(
            new Date(ride.scheduledPickupTime).toLocaleString("en-US", {
              timeZone: "America/New_York",
            }),
          );
          setSelectedDate(day);
          setCurrentMonth(day);
          const proposal = ride.proposedRideChange;

          setPickupTime(
            estTimeStr(
              new Date(
                proposal?.scheduledPickupTime ?? ride.scheduledPickupTime,
              ),
            ),
          );
          setTripWindowFromTime(
            estTimeStr(
              new Date(proposal?.tripWindowStart ?? ride.tripWindowStart),
            ),
          );
          setTripWindowToTime(
            estTimeStr(new Date(proposal?.tripWindowEnd ?? ride.tripWindowEnd)),
          );
          setPickupLocationName(proposal?.pickup.name ?? ride.pickup.name);
          setDropoffLocationName(proposal?.dropoff.name ?? ride.dropoff.name);
        } else if (!isMobileLayoutRef.current) {
          if (data.length > 0) {
            setPickupLocationName(data[0].name);
          }
          if (data.length > 1) {
            setDropoffLocationName(data[1].name);
          }
        }

        if (data.length === 0) {
          setError("No locations available. Please contact an administrator.");
        }
      } catch (e) {
        setError(
          "Unable to load locations. " +
            (e instanceof Error ? e.message : "Unknown error"),
        );
      } finally {
        setLoading(false);
      }
    }

    fetchLocations();
  }, [editId, admin]);

  // Pick up locations added or removed by an admin while this page is open.
  useLocationUpdates(async () => {
    try {
      const res = await fetch("/api/locations");
      if (!res.ok) return;
      const data = (await res.json()) as Location[];
      const names = new Set(data.map((l) => l.name));
      setLocations(data);
      setPickupLocationName((name) => (names.has(name) ? name : ""));
      setDropoffLocationName((name) => (names.has(name) ? name : ""));
    } catch {
      // Keep showing the last known locations.
    }
  });

  useEffect(() => {
    try {
      if (loading) return;

      const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
      const container = mapContainerRef.current;
      if (!container || !token) return;

      const defaultCenter: [number, number] = [-84.3988077, 33.7760948];
      const defaultZoom = 15;

      const pickup = locations.find((l) => l.name === pickupLocationName);
      const dropoff = locations.find((l) => l.name === dropoffLocationName);

      const center = (): [number, number] => {
        if (pickup && dropoff) {
          return [
            (pickup.longitude + dropoff.longitude) / 2,
            (pickup.latitude + dropoff.latitude) / 2,
          ];
        }
        if (pickup) return [pickup.longitude, pickup.latitude];
        if (dropoff) return [dropoff.longitude, dropoff.latitude];
        return defaultCenter;
      };

      const focusSelectedLocations = (map: mapboxgl.Map, duration: number) => {
        if (pickup && dropoff) {
          const pickupCoordinates: [number, number] = [
            pickup.longitude,
            pickup.latitude,
          ];
          const dropoffCoordinates: [number, number] = [
            dropoff.longitude,
            dropoff.latitude,
          ];
          const sameLocation =
            Math.abs(pickup.longitude - dropoff.longitude) < 0.0003 &&
            Math.abs(pickup.latitude - dropoff.latitude) < 0.0003;

          if (!sameLocation) {
            const bounds = new mapboxgl.LngLatBounds(
              pickupCoordinates,
              pickupCoordinates,
            );
            bounds.extend(dropoffCoordinates);
            map.fitBounds(bounds, {
              padding: 64,
              maxZoom: defaultZoom,
              duration,
            });
            return;
          }
        }

        map.flyTo({
          center: center(),
          zoom: defaultZoom,
          duration,
        });
      };
      focusSelectedLocationsRef.current = focusSelectedLocations;

      mapboxgl.accessToken = token;
      if (!mapRef.current) {
        mapRef.current = new mapboxgl.Map({
          container,
          style: "mapbox://styles/mapbox/streets-v12",
          center: center(),
          zoom: defaultZoom,
        });
        mapRef.current.on("load", () => {
          mapLoadedRef.current = true;
          if (!mapRef.current) return;
          mapRef.current.resize();
          focusSelectedLocationsRef.current(mapRef.current, 0);
        });
      } else if (mapLoadedRef.current) {
        focusSelectedLocations(mapRef.current, 700);
      }

      markerRefs.current.forEach((marker) => marker.remove());
      markerRefs.current = [];
      dotMarkerRefs.current.forEach((marker) => marker.remove());
      dotMarkerRefs.current = [];

      const createCustomPin = (
        labelText: string,
        color: string,
        extraStemPx = 0,
      ): HTMLDivElement => {
        const root = document.createElement("div");
        root.className = styles.mapPinRoot;
        root.style.setProperty("--pin-color", color);

        const label = document.createElement("div");
        label.textContent = labelText;
        label.className = styles.mapPinLabel;

        const stem = document.createElement("div");
        stem.className = styles.mapPinStem;
        if (extraStemPx > 0) {
          stem.style.height = `calc(2.2rem + ${extraStemPx}px)`;
        }

        const dot = document.createElement("div");
        dot.className = styles.mapPinDot;

        root.appendChild(label);
        root.appendChild(stem);
        root.appendChild(dot);
        return root;
      };

      const createLocationDot = (name: string): HTMLDivElement => {
        const wrapper = document.createElement("div");
        wrapper.className = styles.mapLocationDotWrapper;

        const tooltip = document.createElement("div");
        tooltip.className = styles.mapDotTooltip;
        tooltip.textContent = name;

        const dot = document.createElement("div");
        dot.className = styles.mapLocationDot;

        wrapper.appendChild(tooltip);
        wrapper.appendChild(dot);
        return wrapper;
      };

      const pickupLngLat: [number, number] | null = pickup
        ? [pickup.longitude, pickup.latitude]
        : null;
      const dropoffLngLat: [number, number] | null = dropoff
        ? [dropoff.longitude, dropoff.latitude]
        : null;
      const overlap =
        pickupLngLat !== null &&
        dropoffLngLat !== null &&
        Math.abs(pickupLngLat[0] - dropoffLngLat[0]) < 0.0003 &&
        Math.abs(pickupLngLat[1] - dropoffLngLat[1]) < 0.0003;

      const map = mapRef.current;
      let cancelled = false;
      const clearRoute = () => {
        if (map.getLayer("ride-route-line")) {
          map.removeLayer("ride-route-line");
        }
        if (map.getSource("ride-route")) {
          map.removeSource("ride-route");
        }
      };
      const updateRoute = async () => {
        if (!pickupLngLat || !dropoffLngLat) {
          clearRoute();
          return;
        }

        try {
          const geometry = await getDirectionsGeometry(
            pickupLngLat,
            dropoffLngLat,
            token,
            "driving-traffic",
          );
          if (cancelled) return;
          if (!geometry) {
            clearRoute();
            return;
          }

          const source = map.getSource("ride-route");
          const data = {
            type: "Feature" as const,
            properties: {},
            geometry,
          };
          if (source && "setData" in source) {
            source.setData(data);
            return;
          }

          map.addSource("ride-route", {
            type: "geojson",
            data,
          });
          map.addLayer({
            id: "ride-route-line",
            type: "line",
            source: "ride-route",
            layout: {
              "line-cap": "round",
              "line-join": "round",
            },
            paint: getRouteLinePaint(map.getContainer()),
          });
        } catch (error) {
          if (!cancelled) {
            console.warn("[mapbox] Unable to load ride route:", error);
            clearRoute();
          }
        }
      };
      const addMarkers = () => {
        // Add a dot for every non-selected campus location.
        for (const loc of locations) {
          const isPickup = loc.name === pickupLocationName;
          const isDropoff = loc.name === dropoffLocationName;
          if (!isPickup && !isDropoff) {
            const dotMarker = new mapboxgl.Marker({
              element: createLocationDot(loc.name),
              anchor: "center",
            })
              .setLngLat([loc.longitude, loc.latitude])
              .addTo(map);
            dotMarkerRefs.current.push(dotMarker);
          }
        }

        if (pickup && pickupLngLat) {
          const pickupMarker = new mapboxgl.Marker({
            element: createCustomPin(
              `Pickup: ${pickup.name}`,
              "var(--color-map-pickup)",
            ),
            anchor: "bottom",
          })
            .setLngLat(pickupLngLat)
            .addTo(map);
          markerRefs.current.push(pickupMarker);
        }

        if (dropoff && dropoffLngLat) {
          // Raise dropoff pin above pickup when they share the same location
          const dropoffMarker = new mapboxgl.Marker({
            element: createCustomPin(
              `Dropoff: ${dropoff.name}`,
              "var(--color-map-dropoff)",
              overlap ? 50 : 0,
            ),
            anchor: "bottom",
          })
            .setLngLat(dropoffLngLat)
            .addTo(map);
          markerRefs.current.push(dropoffMarker);
        }
      };

      const addMapContent = () => {
        if (cancelled) return;
        addMarkers();
        void updateRoute();
      };

      if (mapLoadedRef.current) addMapContent();
      else map.once("load", addMapContent);

      return () => {
        cancelled = true;
        map.off("load", addMapContent);
      };
    } catch (e) {
      // Surface failures from the external map API to the user.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(
        "Unable to load map. " +
          (e instanceof Error ? e.message : "Unknown error"),
      );
    }
  }, [loading, locations, pickupLocationName, dropoffLocationName]);

  useEffect(() => {
    return () => {
      markerRefs.current.forEach((marker) => marker.remove());
      markerRefs.current = [];
      dotMarkerRefs.current.forEach((marker) => marker.remove());
      dotMarkerRefs.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
      mapLoadedRef.current = false;
    };
  }, []);

  const locationOptions = locations
    .map(({ name }) => ({ value: name, label: name }))
    .toSorted((a, b) => a.label.localeCompare(b.label));
  // Hide the location chosen in the other field so pickup and drop-off
  // can't be set to the same place.
  const pickupLocationOptions = locationOptions.filter(
    (o) => o.value !== dropoffLocationName,
  );
  const dropoffLocationOptions = locationOptions.filter(
    (o) => o.value !== pickupLocationName,
  );
  const nameToId = locations.reduce(
    (acc, loc) => {
      acc[loc.name] = loc.id;
      return acc;
    },
    {} as Record<string, string>,
  );

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return { firstDay, daysInMonth };
  };

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const earliestPickupTime =
    (selectedDate && getEarliestPickupTime(selectedDate)) ?? SERVICE_START_TIME;
  const tripWindowBounds = getTripWindowBounds(pickupTime);

  // Reset the trip window around the new requested pickup
  // time (within service hours) whenever the pickup time changes.
  const updatePickupTime = (time: string) => {
    setPickupTime(time);
    if (admin) return;

    const bounds = getTripWindowBounds(time);
    setTripWindowFromTime(bounds.from);
    setTripWindowToTime(bounds.to);
  };

  const selectDate = (date: Date) => {
    if (
      selectedDate &&
      repeatDays.length === 1 &&
      repeatDays[0] === selectedDate.getDay()
    ) {
      setRepeatDays([date.getDay()]);
    }

    setSelectedDate(date);
    const earliest = getEarliestPickupTime(date);
    if (earliest && pickupTime < earliest) updatePickupTime(earliest);
  };

  const today = startOfToday();
  const isCurrentMonthOrEarlier =
    currentMonth.getFullYear() < today.getFullYear() ||
    (currentMonth.getFullYear() === today.getFullYear() &&
      currentMonth.getMonth() <= today.getMonth());

  const prevMonth = () => {
    if (isCurrentMonthOrEarlier) return;
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1),
    );
  };

  const nextMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1),
    );
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (submitting) return;

    setError(null);

    setTripWindowErrorField(null);

    const pickupId = nameToId[pickupLocationName];

    const dropoffId = nameToId[dropoffLocationName];

    if (!pickupId || !dropoffId) {
      setError("Please select both pickup and drop-off locations.");

      return;
    }

    if (pickupId === dropoffId) {
      setError("Pickup and drop-off locations must be different.");

      return;
    }

    if (!selectedDate) {
      setError("Please select a ride date.");

      return;
    }

    if (!isServiceDay(selectedDate)) {
      setError("Ride dates must be Monday through Friday.");

      return;
    }

    if (isPastDay(selectedDate)) {
      setError("Ride dates cannot be in the past.");

      return;
    }

    if (isRecurring && !repeatDays.includes(selectedDate.getDay())) {
      setError("Repeat days must include the selected ride's day.");

      return;
    }

    if (isRecurring && recurrenceEndsOn && recurrenceEndsOn < selectedDateKey) {
      setError("The recurrence end date must be on or after the ride date.");

      return;
    }

    if (!tripWindowFromTime || !tripWindowToTime) {
      setError("Please provide both trip window start and end times.");

      return;
    }

    const requestedTimes = [pickupTime, tripWindowFromTime, tripWindowToTime];

    if (
      requestedTimes.some(
        (time) => time < SERVICE_START_TIME || time > SERVICE_END_TIME,
      )
    ) {
      setError("Pickup time and window must be within service hours.");

      return;
    }

    // Build UTC timestamps treating the user-selected date/time as America/New_York
    const toEstUtc = (date: Date, timeStr: string): Date => {
      const [h, m] = timeStr.split(":").map(Number);

      return fromZonedTime(
        new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m, 0),
        "America/New_York",
      );
    };

    const [hours, minutes] = pickupTime.split(":").map(Number);

    const scheduledPickupTime = toEstUtc(
      selectedDate,
      `${hours}:${minutes}`,
    ).toISOString();

    const [windowStartHours, windowStartMinutes] = tripWindowFromTime
      .split(":")
      .map(Number);

    const [windowEndHours, windowEndMinutes] = tripWindowToTime
      .split(":")
      .map(Number);

    const tripWindowStart = toEstUtc(
      selectedDate,
      `${windowStartHours}:${windowStartMinutes}`,
    );

    const tripWindowEnd = toEstUtc(
      selectedDate,
      `${windowEndHours}:${windowEndMinutes}`,
    );

    if (tripWindowEnd <= tripWindowStart) {
      setError("Trip window end time must be after start time.");

      return;
    }

    const scheduledPickupDate = toEstUtc(selectedDate, `${hours}:${minutes}`);

    if (scheduledPickupDate <= new Date()) {
      setError("Pickup time cannot be in the past.");

      return;
    }

    const windowLimitMs = TRIP_WINDOW_MAX_MINUTES * 60 * 1000;

    if (
      !admin &&
      (scheduledPickupDate.getTime() - tripWindowStart.getTime() >
        windowLimitMs ||
        tripWindowEnd.getTime() - scheduledPickupDate.getTime() > windowLimitMs)
    ) {
      setError(
        `Trip window must be within ${TRIP_WINDOW_MAX_MINUTES} minutes of the pickup time.`,
      );

      return;
    }

    if (
      scheduledPickupDate < tripWindowStart ||
      scheduledPickupDate > tripWindowEnd
    ) {
      setTripWindowErrorField(
        scheduledPickupDate < tripWindowStart ? "from" : "to",
      );

      setError(
        isMobileLayout
          ? "Choose a pickup time within the trip window."
          : "Pickup time must fall within the trip window.",
      );

      return;
    }

    setSubmitting(true);

    try {
      if (
        editId &&
        !admin &&
        (!originalRide ||
          !canStudentEditRide(originalRide) ||
          scheduledPickupDate.getTime() - Date.now() <=
            STUDENT_EDIT_MIN_NOTICE_HOURS * 60 * 60 * 1000)
      ) {
        throw new Error(
          `Student edits require more than ${STUDENT_EDIT_MIN_NOTICE_HOURS} hours before pickup.`,
        );
      }

      const res = await fetch(
        editId ? `/api/routes/${editId}` : "/api/routes",
        {
          method: editId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pickupLocation: pickupId,
            dropoffLocation: dropoffId,
            scheduledPickupTime,
            tripWindowStart: tripWindowStart.toISOString(),
            tripWindowEnd: tripWindowEnd.toISOString(),
            // Omitted entirely for one-off rides so the API keeps its existing shape.
            ...(!editId && isRecurring ? { recurring: recurrenceRequest } : {}),
          }),
        },
      );

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(
          errData.error ||
            `Failed to ${editId ? "edit" : "create"} ride (${res.status})`,
        );
      }

      router.push(admin ? "/admin/rides" : "/rides");
    } catch (e) {
      setError(e instanceof Error ? e.message : "An error occurred");

      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className={styles.container}>
        <main className={styles.main}>
          <p>Loading...</p>
        </main>
      </div>
    );
  }

  const { firstDay, daysInMonth } = getDaysInMonth(currentMonth);
  const days = [];

  for (let i = 0; i < firstDay; i++) {
    days.push(<div key={`empty-${i}`} className={styles.dateEmpty} />);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      day,
    );
    const isSelected = selectedDate?.toDateString() === date.toDateString();
    const isToday = startOfToday().toDateString() === date.toDateString();
    const isPast = isPastDay(date) || !getEarliestPickupTime(date);
    const isAvailable = isServiceDay(date) && !isPast;

    days.push(
      <button
        key={day}
        type="button"
        className={`${styles.dateCell} ${isSelected ? styles.dateSelected : ""} ${isToday ? styles.dateToday : ""}`}
        onClick={() => selectDate(date)}
        disabled={!!editId || !isAvailable}
        title={
          isAvailable
            ? undefined
            : isPast
              ? "Rides cannot be scheduled in the past"
              : "Service is available Monday–Friday"
        }
      >
        {day}
      </button>,
    );
  }

  return (
    <div className={styles.container}>
      {error && (
        <div
          ref={errorRef}
          tabIndex={-1}
          className={styles.errorBanner}
          role="alert"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            className={styles.errorBannerIcon}
          >
            <circle
              cx="10"
              cy="10"
              r="9"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M10 6v5M10 13.5h.01"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          Error: {error}
        </div>
      )}
      <main className={styles.main}>
        <Link
          href={admin ? "/admin/rides" : "/rides"}
          className={styles.backButton}
        >
          ← Back to rides
        </Link>

        <h1 className={styles.pageTitle}>
          {editId ? "Edit Ride" : "Request Ride"}
        </h1>

        {editId && (
          <p className={styles.editHint}>
            Edits apply only to this ride. Ride date and recurrence cannot be
            changed here. To change either, cancel the affected rides and submit
            a new request.
          </p>
        )}

        <div className={styles.rideDetailsSection}>
          <form onSubmit={handleSubmit} className={styles.rideForm}>
            <div className={styles.rideDetailsOutline}>
              {/* Left Column */}
              <div className={styles.leftColumn}>
                {/* Ride Date */}
                <div className={`${styles.formGroup} ${styles.rideDateGroup}`}>
                  <h2 className={styles.formGroupTitle}>Ride Date</h2>
                  <div className={styles.datePicker}>
                    <div className={styles.calendarHeader}>
                      <button
                        type="button"
                        aria-label="Previous month"
                        onClick={prevMonth}
                        disabled={!!editId || isCurrentMonthOrEarlier}
                        className={styles.calendarNav}
                      >
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <path
                            d="M15 18L9 12L15 6"
                            stroke="#5B9BD5"
                            strokeWidth="2"
                          />
                        </svg>
                      </button>
                      <div className={styles.calendarMonth}>
                        <span className={styles.monthName}>
                          {monthNames[currentMonth.getMonth()]}
                        </span>
                        <span className={styles.yearName}>
                          {currentMonth.getFullYear()}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Next month"
                        disabled={!!editId}
                        onClick={nextMonth}
                        className={styles.calendarNav}
                      >
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <path
                            d="M9 18L15 12L9 6"
                            stroke="#5B9BD5"
                            strokeWidth="2"
                          />
                        </svg>
                      </button>
                    </div>
                    <div className={styles.calendarGrid}>
                      <div className={styles.weekDays}>
                        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                          <div key={d} className={styles.weekDay}>
                            {d}
                          </div>
                        ))}
                      </div>
                      <div className={styles.datesGrid}>{days}</div>
                    </div>
                  </div>
                </div>

                {/* Pickup Time */}
                <div className={styles.formGroup}>
                  <h2 className={styles.formGroupTitle}>Pickup Time</h2>
                  <p className={styles.fieldDescription}>
                    Enter the time that you would like to be picked up.
                  </p>
                  <div
                    className={styles.timeCell}
                    onFocusCapture={scrollFieldIntoView}
                  >
                    <TimeInput
                      value={pickupTime}
                      onChange={updatePickupTime}
                      min={
                        admin && tripWindowFromTime > earliestPickupTime
                          ? tripWindowFromTime
                          : earliestPickupTime
                      }
                      max={admin ? tripWindowToTime : SERVICE_END_TIME}
                      inputClassName={styles.timeInput}
                      className={styles.timeInputWrapper}
                    />
                  </div>
                </div>

                {/* Trip window */}
                <div className={styles.formGroup}>
                  <h2 className={styles.formGroupTitle}>Trip Window</h2>
                  <p
                    className={`${styles.fieldDescription} ${tripWindowErrorField ? styles.fieldDescriptionError : ""}`}
                  >
                    {admin ? (
                      "Pickup and drop-off must stay within the student's trip window."
                    ) : (
                      <>
                        Must be ±{TRIP_WINDOW_MAX_MINUTES} mins from requested
                        pickup time.
                      </>
                    )}
                  </p>
                  <div className={styles.tripWindowRow}>
                    <div className={styles.tripWindowField}>
                      <label
                        className={styles.tripWindowLabel}
                        htmlFor="trip-window-from"
                      >
                        Earliest pickup
                      </label>
                      <div
                        className={`${styles.tripWindowCell} ${tripWindowErrorField === "from" ? styles.tripWindowCellError : ""}`}
                        onFocusCapture={scrollFieldIntoView}
                      >
                        <TimeInput
                          id="trip-window-from"
                          value={tripWindowFromTime}
                          disabled={admin}
                          onChange={setTripWindowFromTime}
                          min={tripWindowBounds.from}
                          max={pickupTime}
                          inputClassName={styles.tripWindowInput}
                          className={styles.tripWindowInputWrapper}
                        />
                        {tripWindowErrorField === "from" && (
                          <TripWindowErrorIcon
                            className={styles.tripWindowErrorIcon}
                          />
                        )}
                      </div>
                    </div>
                    <div className={styles.tripWindowField}>
                      <label
                        className={styles.tripWindowLabel}
                        htmlFor="trip-window-to"
                      >
                        Latest drop-off
                      </label>
                      <div
                        className={`${styles.tripWindowCell} ${tripWindowErrorField === "to" ? styles.tripWindowCellError : ""}`}
                        onFocusCapture={scrollFieldIntoView}
                      >
                        <TimeInput
                          id="trip-window-to"
                          value={tripWindowToTime}
                          disabled={admin}
                          onChange={setTripWindowToTime}
                          min={pickupTime}
                          max={tripWindowBounds.to}
                          inputClassName={styles.tripWindowInput}
                          className={styles.tripWindowInputWrapper}
                        />
                        {tripWindowErrorField === "to" && (
                          <TripWindowErrorIcon
                            className={styles.tripWindowErrorIcon}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                  <RideTimingNote className={styles.timingNote} />
                </div>

                {!editId && (
                  <div className={styles.formGroup}>
                    <label className={styles.recurrenceToggle}>
                      <span>Recurring</span>
                      <BogSwitch
                        checked={isRecurring}
                        onCheckedChange={(checked) => {
                          setIsRecurring(checked);

                          if (checked && selectedDate && !repeatDays.length)
                            setRepeatDays([selectedDate.getDay()]);
                        }}
                      />
                    </label>

                    {isRecurring && (
                      <RecurrenceFields
                        compact
                        frequency={frequency}
                        onFrequencyChange={setFrequency}
                        daysOfWeek={repeatDays}
                        endsOn={recurrenceEndsOn}
                        minDate={selectedDateKey}
                        onDaysChange={setRepeatDays}
                        onEndChange={setRecurrenceEndsOn}
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Column Divider */}
              <div className={styles.columnDivider} aria-hidden />

              {/* Right Column */}
              <div className={styles.rightColumn}>
                {/* Map */}
                <div className={`${styles.formGroup} ${styles.mapGroup}`}>
                  <h2 className={styles.formGroupTitle}>Ride Map</h2>
                  <div ref={mapContainerRef} className={styles.mapImage} />
                </div>

                {/* Pickup Location */}
                <div className={styles.formGroup}>
                  <h2 className={styles.formGroupTitle}>Pickup Location</h2>
                  <p className={styles.fieldDescription}>
                    Type or locate on the map the{" "}
                    <strong>on campus location</strong> that you&apos;d like to
                    be picked up at.
                  </p>
                  <div className={styles.locationCell}>
                    <svg
                      width="16"
                      height="20"
                      viewBox="0 0 16 20"
                      fill="none"
                      className={styles.locationIcon}
                    >
                      <path
                        d="M8 0C3.58 0 0 3.58 0 8c0 5.25 8 12 8 12s8-6.75 8-12c0-4.42-3.58-8-8-8Z"
                        className={styles.locationIconFill}
                      />
                      <circle
                        cx="8"
                        cy="8"
                        r="3"
                        className={styles.locationIconCenter}
                      />
                    </svg>
                    <SearchableSelect
                      id="pickup-location"
                      aria-label="Pickup location"
                      value={pickupLocationName}
                      onChange={setPickupLocationName}
                      options={pickupLocationOptions}
                      placeholder="Enter pickup location"
                      className={styles.locationSelectWrapper}
                      inputClassName={styles.locationTextInput}
                      onFocusCapture={scrollFieldIntoView}
                      required
                    />
                  </div>
                </div>

                {/* Dropoff Location */}
                <div className={styles.formGroup}>
                  <h2 className={styles.formGroupTitle}>Dropoff Location</h2>
                  <p className={styles.fieldDescription}>
                    Type or locate on the map the{" "}
                    <strong>on campus location</strong> that you&apos;d like to
                    be dropped off at.
                  </p>
                  <div className={styles.locationCell}>
                    <svg
                      width="16"
                      height="20"
                      viewBox="0 0 16 20"
                      fill="none"
                      className={styles.locationIconGreen}
                    >
                      <path
                        d="M8 0C3.58 0 0 3.58 0 8c0 5.25 8 12 8 12s8-6.75 8-12c0-4.42-3.58-8-8-8Z"
                        className={styles.locationIconFill}
                      />
                      <circle
                        cx="8"
                        cy="8"
                        r="3"
                        className={styles.locationIconCenter}
                      />
                    </svg>
                    <SearchableSelect
                      id="dropoff-location"
                      aria-label="Dropoff location"
                      value={dropoffLocationName}
                      onChange={setDropoffLocationName}
                      options={dropoffLocationOptions}
                      placeholder="Enter dropoff location"
                      className={styles.locationSelectWrapper}
                      inputClassName={styles.locationTextInput}
                      onFocusCapture={scrollFieldIntoView}
                      required
                    />
                  </div>
                </div>

                {isMobileLayout ? (
                  <div className={styles.submitSection}>
                    <p className={styles.rideCountText}>
                      You are {editId ? "editing" : "requesting"}{" "}
                      <strong>1</strong> ride(s).
                    </p>
                    <button
                      type="submit"
                      disabled={submitting || !editAllowed}
                      className={styles.submitButton}
                    >
                      {submitting
                        ? "Submitting..."
                        : editId
                          ? admin
                            ? "Save changes"
                            : "Request edit"
                          : "Submit"}
                    </button>
                  </div>
                ) : (
                  <div className={styles.submitRow}>
                    {editId && (
                      <p className={styles.rideCountText}>
                        You are editing <strong>1</strong> ride(s).
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={submitting || !editAllowed}
                      className={styles.submitButton}
                    >
                      {submitting
                        ? "Submitting..."
                        : editId
                          ? admin
                            ? "Save changes"
                            : "Request edit"
                          : "Submit"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
