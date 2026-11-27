import type { Store } from "./types";

export const MAX_ROUTE_STOPS = 50;
// Google Maps directions links accept at most 9 intermediate waypoints, so a
// longer route is split into consecutive legs that share their endpoints.
const GMAPS_MAX_WAYPOINTS = 9;

export interface RoutePlan {
  /** Store ids in visiting order. */
  storeIds: string[];
  /** Start at the user's location, if it was used. */
  origin: [number, number] | null;
  roundtrip: boolean;
  /** Metres / seconds. */
  distance: number;
  duration: number;
  /** One per hop, in order (origin→1st, 1st→2nd, …, last→origin if roundtrip). */
  legs: { distance: number; duration: number }[];
  /** Road geometry, or null when it's only a straight-line estimate. */
  geometry: [number, number][] | null;
  estimated: boolean;
}

export function hasCoords(s: Store): boolean {
  return Number.isFinite(s.lat) && Number.isFinite(s.lng);
}

export async function planRoute(
  stops: Store[],
  origin: [number, number] | null,
  roundtrip: boolean
): Promise<RoutePlan> {
  const storePoints = stops.map((s) => [s.lat as number, s.lng as number] as [number, number]);
  const points = origin ? [origin, ...storePoints] : storePoints;

  try {
    const res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ points, hasOrigin: !!origin, roundtrip }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    const order: number[] = data.order;
    const storeOrder = origin ? order.filter((i) => i !== 0).map((i) => i - 1) : order;
    return {
      storeIds: storeOrder.map((i) => stops[i].id),
      origin,
      roundtrip,
      distance: data.distance,
      duration: data.duration,
      legs: data.legs,
      geometry: data.geometry,
      estimated: false,
    };
  } catch {
    return planLocally(stops, origin, roundtrip);
  }
}

// ---------------------------------------------------------------------------
// Offline fallback: nearest-neighbour + 2-opt on straight-line distance.
// Used only if the routing service is unreachable; numbers are estimates.
// ---------------------------------------------------------------------------

function haversine(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const ROAD_FACTOR = 1.3; // straight line → rough road distance
const AVG_SPEED = 60 / 3.6; // m/s

function planLocally(stops: Store[], origin: [number, number] | null, roundtrip: boolean): RoutePlan {
  const pts: [number, number][] = [
    ...(origin ? [origin] : []),
    ...stops.map((s) => [s.lat as number, s.lng as number] as [number, number]),
  ];
  const n = pts.length;
  const d = (i: number, j: number) => haversine(pts[i], pts[j]);

  // Nearest neighbour from 0.
  const path = [0];
  const used = new Set([0]);
  while (path.length < n) {
    const last = path[path.length - 1];
    let best = -1;
    for (let j = 0; j < n; j++) {
      if (!used.has(j) && (best === -1 || d(last, j) < d(last, best))) best = j;
    }
    path.push(best);
    used.add(best);
  }

  // 2-opt improvement (keep index 0 fixed when it's the user's origin).
  const cost = (p: number[]) => {
    let c = 0;
    for (let i = 0; i < p.length - 1; i++) c += d(p[i], p[i + 1]);
    return roundtrip ? c + d(p[p.length - 1], p[0]) : c;
  };
  let improved = true;
  let current = cost(path);
  while (improved) {
    improved = false;
    for (let i = 1; i < n - 1; i++) {
      for (let k = i + 1; k < n; k++) {
        const candidate = [...path.slice(0, i), ...path.slice(i, k + 1).reverse(), ...path.slice(k + 1)];
        const c = cost(candidate);
        if (c < current - 1) {
          path.splice(0, n, ...candidate);
          current = c;
          improved = true;
        }
      }
    }
  }

  const seq = roundtrip ? [...path, path[0]] : path;
  const legs = seq.slice(0, -1).map((from, i) => {
    const distance = d(from, seq[i + 1]) * ROAD_FACTOR;
    return { distance, duration: distance / AVG_SPEED };
  });
  const storeOrder = origin ? path.filter((i) => i !== 0).map((i) => i - 1) : path;

  return {
    storeIds: storeOrder.map((i) => stops[i].id),
    origin,
    roundtrip,
    distance: legs.reduce((s, l) => s + l.distance, 0),
    duration: legs.reduce((s, l) => s + l.duration, 0),
    legs,
    geometry: null,
    estimated: true,
  };
}

// ---------------------------------------------------------------------------
// Google Maps hand-off
// ---------------------------------------------------------------------------

function placeQuery(s: Store): string {
  // Street address finds the real shop better than a city-level pin.
  return s.address?.trim() ? `${s.address.trim()}, ${s.city}, Ελλάδα` : `${s.name}, ${s.city}, Ελλάδα`;
}

export interface MapsLink {
  url: string;
  /** 1-based stop numbers this link covers. */
  from: number;
  to: number;
}

export function googleMapsRouteLinks(plan: RoutePlan, storesById: Map<string, Store>): MapsLink[] {
  type P = { q: string; stopNo: number };
  const points: P[] = [];
  if (plan.origin) points.push({ q: `${plan.origin[0]},${plan.origin[1]}`, stopNo: 0 });
  plan.storeIds.forEach((id, i) => {
    const s = storesById.get(id);
    if (s) points.push({ q: placeQuery(s), stopNo: i + 1 });
  });
  if (plan.roundtrip && points.length > 0) points.push({ ...points[0] });

  const chunkSize = GMAPS_MAX_WAYPOINTS + 2; // origin + waypoints + destination
  const links: MapsLink[] = [];
  for (let start = 0; start < points.length - 1; start += chunkSize - 1) {
    const chunk = points.slice(start, start + chunkSize);
    if (chunk.length < 2) break;
    const params = new URLSearchParams({
      api: "1",
      origin: chunk[0].q,
      destination: chunk[chunk.length - 1].q,
      travelmode: "driving",
    });
    const waypoints = chunk.slice(1, -1).map((p) => p.q);
    if (waypoints.length) params.set("waypoints", waypoints.join("|"));
    links.push({
      url: `https://www.google.com/maps/dir/?${params.toString()}`,
      from: Math.max(1, chunk[0].stopNo || 1),
      to: chunk[chunk.length - 1].stopNo || plan.storeIds.length,
    });
  }
  return links;
}

export function formatDistance(m: number): string {
  return m >= 10000 ? `${Math.round(m / 1000)} χλμ` : `${(m / 1000).toFixed(1)} χλμ`;
}

export function formatDuration(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h === 0) return `${m} λεπ.`;
  return m === 0 ? `${h} ώρ.` : `${h} ώρ. ${m} λεπ.`;
}
