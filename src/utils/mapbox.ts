export type LineStringGeometry = {
  type: "LineString";
  coordinates: [number, number][];
};

export async function getDirectionsGeometry(
  pickup: [number, number],
  dropoff: [number, number],
  token: string,
  profile: "driving" | "driving-traffic",
): Promise<LineStringGeometry | null> {
  const coordinates = `${pickup.join(",")};${dropoff.join(",")}`;
  const query = new URLSearchParams({
    overview: "full",
    geometries: "geojson",
    access_token: token,
  });
  const response = await fetch(
    `https://api.mapbox.com/directions/v5/mapbox/${profile}/${coordinates}?${query}`,
  );

  if (!response.ok) {
    throw new Error(`Directions API responded with ${response.status}`);
  }

  const data = (await response.json()) as {
    routes?: Array<{ geometry?: LineStringGeometry }>;
  };
  return data.routes?.[0]?.geometry ?? null;
}

/** Mapbox paint values must be resolved values rather than CSS variables. */
export function getRouteLinePaint(container: HTMLElement) {
  const theme = getComputedStyle(container);
  return {
    "line-color": theme.getPropertyValue("--color-map-route").trim(),
    "line-width": parseFloat(theme.getPropertyValue("--map-route-width")),
    "line-opacity": parseFloat(theme.getPropertyValue("--map-route-opacity")),
  };
}

/** Mapbox positions a DOM node anchored at the bottom of the pin. */
export function createRidePin(
  view: "form" | "detail",
  labelText: string,
  color: string,
  extraStemPx = 0,
): HTMLDivElement {
  const root = document.createElement("div");
  root.className = "flex flex-col items-center";
  root.style.setProperty("--pin-color", color);

  const label = document.createElement("div");
  label.textContent = labelText;
  label.className = `max-w-60 bg-(--pin-color) px-[1.1rem] text-center font-paragraph font-bold wrap-anywhere ${
    view === "form"
      ? "rounded-[1.6rem] border-2 border-grey-text-strong py-[0.45rem] text-[1.1rem] leading-[1.4rem] text-solid-bg-base"
      : "rounded-[0.6rem] py-[0.55rem] text-[1.2rem] leading-[140%] text-white shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
  }`;

  const stem = document.createElement("div");
  stem.className = `h-[2.2rem] bg-(--pin-color) ${view === "form" ? "w-[0.2rem]" : "w-1"}`;
  if (extraStemPx > 0) stem.style.height = `calc(2.2rem + ${extraStemPx}px)`;

  const dot = document.createElement("div");
  dot.className = `rounded-full bg-(--pin-color) ${
    view === "form"
      ? "size-[1.4rem] border-2 border-grey-text-strong"
      : "size-[1.05rem] border-[0.25rem] border-white shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
  }`;

  root.append(label, stem, dot);
  return root;
}
