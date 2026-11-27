import { NextResponse } from "next/server";

// Server-side proxy to the public OSRM router (OpenStreetMap road network,
// includes ferry links — relevant for the islands). Two steps:
//   1. /trip   solves the visiting order (travelling-salesman) on real road
//              durations, not straight-line distance.
//   2. /route  returns the driving geometry + per-leg distance/duration for
//              that order, so the map can draw the actual roads.
const OSRM = "https://router.project-osrm.org";
const USER_AGENT = "b2b-crm-store-locator/1.0";
const MAX_STOPS = 50; // keep in sync with MAX_ROUTE_STOPS in src/lib/route.ts

interface OsrmLeg {
  distance: number;
  duration: number;
}

async function osrm(path: string) {
  const res = await fetch(`${OSRM}${path}`, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json();
  if (!res.ok || data.code !== "Ok") {
    throw new Error(data.message ?? `OSRM ${res.status}`);
  }
  return data;
}

export async function POST(request: Request) {
  let body: { points?: [number, number][]; hasOrigin?: boolean; roundtrip?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Μη έγκυρο αίτημα." }, { status: 400 });
  }

  const points = body.points ?? [];
  const hasOrigin = !!body.hasOrigin;
  const roundtrip = !!body.roundtrip;

  if (
    !Array.isArray(points) ||
    points.length < 2 ||
    points.length > MAX_STOPS + 1 ||
    !points.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
  ) {
    return NextResponse.json(
      { error: `Επιλέξτε από 2 έως ${MAX_STOPS} καταστήματα.` },
      { status: 400 }
    );
  }

  // OSRM wants lon,lat.
  const coordStr = (idx: number[]) => idx.map((i) => `${points[i][1]},${points[i][0]}`).join(";");
  const all = points.map((_, i) => i);

  try {
    // --- 1. Visiting order -------------------------------------------------
    let order: number[];
    if (hasOrigin) {
      // Start fixed at the user's location (index 0).
      const trip = await osrm(
        `/trip/v1/driving/${coordStr(all)}?source=first&roundtrip=${roundtrip}${
          roundtrip ? "" : "&destination=any"
        }&overview=false`
      );
      order = sortByWaypointIndex(trip.waypoints);
    } else {
      // No fixed start: solve the closed loop, then (for a one-way trip) cut
      // it at its longest leg — the best open path is almost always the
      // loop minus its most expensive hop.
      const trip = await osrm(`/trip/v1/driving/${coordStr(all)}?roundtrip=true&overview=false`);
      const cycle = sortByWaypointIndex(trip.waypoints);
      if (roundtrip) {
        order = cycle;
      } else {
        const legs: OsrmLeg[] = trip.trips[0].legs;
        let worst = 0;
        legs.forEach((l, i) => {
          if (l.duration > legs[worst].duration) worst = i;
        });
        // leg i goes cycle[i] -> cycle[i+1]; drop it, start after it.
        order = [...cycle.slice(worst + 1), ...cycle.slice(0, worst + 1)];
      }
    }

    // --- 2. Geometry + per-leg numbers for that order -----------------------
    const sequence = roundtrip ? [...order, order[0]] : order;
    const route = await osrm(
      `/route/v1/driving/${coordStr(sequence)}?overview=full&geometries=geojson`
    );
    const r = route.routes[0];

    return NextResponse.json({
      order,
      distance: r.distance,
      duration: r.duration,
      legs: (r.legs as OsrmLeg[]).map((l) => ({ distance: l.distance, duration: l.duration })),
      // GeoJSON is lon,lat; Leaflet wants lat,lng.
      geometry: (r.geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng]),
    });
  } catch (err) {
    console.error("route error:", err);
    return NextResponse.json(
      { error: "Η υπηρεσία δρομολόγησης δεν απάντησε." },
      { status: 502 }
    );
  }
}

function sortByWaypointIndex(waypoints: { waypoint_index: number }[]): number[] {
  return waypoints
    .map((w, inputIndex) => ({ inputIndex, pos: w.waypoint_index }))
    .sort((a, b) => a.pos - b.pos)
    .map((w) => w.inputIndex);
}
