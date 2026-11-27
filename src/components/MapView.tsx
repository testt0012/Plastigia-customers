"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import { useAppStore } from "@/store/useAppStore";
import { useFilteredStores } from "@/lib/useFilteredStores";
import { Crosshair } from "lucide-react";
import { STATUS_STYLES, STATUS_LABELS, STATUS_OPTIONS } from "@/lib/types";
import type { Store } from "@/lib/types";

const GREECE_CENTER: [number, number] = [38.9, 23.7];
const GREECE_DEFAULT_ZOOM = 6;
const GREECE_MIN_ZOOM = 6;
// Slightly wider than Greece's landmass so panning to the edges (Crete,
// the Ionian islands, Evros) still leaves some breathing room.
const GREECE_BOUNDS: L.LatLngBoundsExpression = [
  [34.0, 18.8],
  [42.2, 29.8],
];

function makeIcon(status: Store["status"], isSelected: boolean) {
  const color = STATUS_STYLES[status].pin;
  const size = isSelected ? 26 : 18;
  return L.divIcon({
    className: "",
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${color};
      border:2px solid ${status === "not_client" ? "#525252" : "white"};
      box-shadow:0 1px 3px rgba(0,0,0,0.5);
      ${isSelected ? "outline:2px solid #171717;outline-offset:2px;" : ""}
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

// Only 8 distinct icons ever exist (4 statuses x selected/unselected), so
// build them once and hand out the same instance every time instead of
// creating a fresh L.divIcon per marker on every render. Passing a stable
// icon reference lets react-leaflet skip its setIcon() DOM update for every
// marker whose selection state didn't actually change — without this, e.g.
// clicking one marker was touching all ~700 markers instead of just two.
const iconCache = new Map<string, L.DivIcon>();
function getIcon(status: Store["status"], isSelected: boolean) {
  const key = `${status}:${isSelected}`;
  let icon = iconCache.get(key);
  if (!icon) {
    icon = makeIcon(status, isSelected);
    iconCache.set(key, icon);
  }
  return icon;
}

// Route-stop pins: numbered once a route is computed, a check mark before.
// Cached like the status icons above (a handful of distinct ones).
const routeIconCache = new Map<string, L.DivIcon>();
function getRouteIcon(label: string, status: Store["status"]) {
  const key = `${label}:${status}`;
  let icon = routeIconCache.get(key);
  if (!icon) {
    const ring = STATUS_STYLES[status].pin;
    icon = L.divIcon({
      className: "",
      html: `<div style="
        width:28px;height:28px;border-radius:9999px;
        background:#171717;color:white;
        display:flex;align-items:center;justify-content:center;
        font:700 13px/1 system-ui,sans-serif;
        border:3px solid ${ring};
        box-shadow:0 2px 6px rgba(0,0,0,0.45);
      ">${label}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    routeIconCache.set(key, icon);
  }
  return icon;
}

const originIcon = L.divIcon({
  className: "",
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid white;box-shadow:0 0 0 6px rgba(37,99,235,0.25),0 1px 3px rgba(0,0,0,0.4);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

// Draws the selected stops (outside the clusters, so every one stays
// visible), the computed road geometry, and fits the view to a new plan.
function RouteLayer() {
  const map = useMap();
  const routeMode = useAppStore((s) => s.routeMode);
  const routeStopIds = useAppStore((s) => s.routeStopIds);
  const routePlan = useAppStore((s) => s.routePlan);
  const stores = useAppStore((s) => s.stores);
  const toggleRouteStop = useAppStore((s) => s.toggleRouteStop);

  const byId = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores]);
  const ids = routePlan ? routePlan.storeIds : routeStopIds;
  const stops = ids
    .map((id) => byId.get(id))
    .filter((s): s is Store => !!s && Number.isFinite(s.lat) && Number.isFinite(s.lng));

  const line: [number, number][] | null = useMemo(() => {
    if (!routePlan) return null;
    if (routePlan.geometry) return routePlan.geometry;
    const pts = routePlan.storeIds
      .map((id) => byId.get(id))
      .filter((s): s is Store => !!s)
      .map((s) => [s.lat as number, s.lng as number] as [number, number]);
    const withOrigin = routePlan.origin ? [routePlan.origin, ...pts] : pts;
    return routePlan.roundtrip && withOrigin.length ? [...withOrigin, withOrigin[0]] : withOrigin;
  }, [routePlan, byId]);

  // Fit only when a new plan arrives — not when `line` is recomputed because
  // e.g. a store's status changed while the route is on screen. On mobile
  // the plan is usually computed while the map tab is hidden (zero-size
  // container), and fitting then yields NaN coordinates, so wait until the
  // map is actually visible.
  const lineRef = useRef(line);
  lineRef.current = line;
  useEffect(() => {
    if (!routePlan) return;
    const container = map.getContainer();
    const fit = () => {
      const pts = lineRef.current;
      if (!pts || pts.length === 0) return;
      try {
        map.invalidateSize();
        map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 13 });
      } catch (err) {
        console.error("fit route failed:", err);
      }
    };
    const visible = () => {
      const { width, height } = container.getBoundingClientRect();
      return width > 0 && height > 0;
    };
    if (visible()) {
      fit();
      return;
    }
    const observer = new ResizeObserver(() => {
      if (!visible()) return;
      observer.disconnect();
      fit();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [routePlan, map]);

  if (!routeMode) return null;

  return (
    <>
      {line && (
        <>
          <Polyline positions={line} pathOptions={{ color: "white", weight: 8, opacity: 0.9 }} />
          <Polyline
            positions={line}
            pathOptions={{
              color: "#dc2626",
              weight: 4,
              opacity: 0.9,
              dashArray: routePlan?.estimated ? "6 8" : undefined,
            }}
          />
        </>
      )}
      {routePlan?.origin && (
        <Marker position={routePlan.origin} icon={originIcon} zIndexOffset={900}>
          <Tooltip direction="top" offset={[0, -8]}>Η τοποθεσία μου</Tooltip>
        </Marker>
      )}
      {stops.map((s, i) => (
        <Marker
          key={s.id}
          position={[s.lat as number, s.lng as number]}
          icon={getRouteIcon(routePlan ? String(i + 1) : "✓", s.status)}
          zIndexOffset={1000}
          title={`${s.name} — πατήστε για αφαίρεση από τη διαδρομή`}
          eventHandlers={{ click: () => toggleRouteStop(s.id) }}
        >
          <Tooltip direction="top" offset={[0, -12]} opacity={1}>
            <span className="font-semibold">
              {routePlan ? `${i + 1}. ` : ""}
              {s.name}
            </span>
            <span className="text-neutral-500"> · {s.city}</span>
            <br />
            <span className="text-xs text-neutral-500">Πατήστε για αφαίρεση</span>
          </Tooltip>
        </Marker>
      ))}
    </>
  );
}

// Handles both fitting the map to the current region filter and providing
// a "reset view" button. Deliberately keys its region-change effect only
// on filterRegion (not the stores array) — selecting/deselecting a store
// on the map re-renders MapView with a fresh `storesWithCoords` array on
// every render, and if that array were a dependency here, opening or
// closing a store would keep re-firing this effect and flying the map
// back to the region view instead of leaving it where the user had
// zoomed/panned it.
function MapHomeControl({ stores }: { stores: Store[] }) {
  const map = useMap();
  const filterRegion = useAppStore((s) => s.filterRegion);
  const storesRef = useRef(stores);
  storesRef.current = stores;
  const hasFitRef = useRef(false);

  const flyHome = useCallback(
    (animate: boolean) => {
      const duration = animate ? 0.6 : 0;
      try {
        const points = storesRef.current
          .map((s): [number, number] => [s.lat as number, s.lng as number])
          .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
        if (filterRegion === "all" || points.length === 0) {
          map.flyToBounds(GREECE_BOUNDS, { padding: [20, 20], duration });
          return;
        }
        const bounds = L.latLngBounds(points);
        map.flyToBounds(bounds, { padding: [40, 40], maxZoom: 12, duration });
      } catch (err) {
        // Never let a bad coordinate crash the whole map view.
        console.error("flyHome failed:", err);
      }
    },
    [map, filterRegion]
  );

  // Leaflet computes its layout from the container's on-screen pixel size.
  // On mobile the map starts out CSS-hidden (behind the "Λίστα" tab) with
  // a zero-size container, so fitting bounds before it's actually visible
  // produces a corrupted, effectively random view — this was the "opens
  // zoomed into the sea" bug. A ResizeObserver waits for a real, non-zero
  // size (whenever that happens — tab switch, breakpoint change) before
  // invalidating the size and doing the very first fit.
  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      const { width, height } = container.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      map.invalidateSize();
      if (!hasFitRef.current) {
        hasFitRef.current = true;
        flyHome(false);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map, flyHome]);

  // Stores load after the map mounts. If a region filter was already set
  // (e.g. restored from the URL), the first fit ran with no points and fell
  // back to all of Greece — re-fit once the stores actually arrive.
  const hadStoresRef = useRef(stores.length > 0);
  useEffect(() => {
    if (hadStoresRef.current || stores.length === 0) return;
    hadStoresRef.current = true;
    if (hasFitRef.current && filterRegion !== "all") flyHome(false);
  }, [stores.length, filterRegion, flyHome]);

  // Re-fit whenever the region filter changes after that initial fit.
  useEffect(() => {
    if (!hasFitRef.current) return;
    flyHome(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterRegion]);

  return (
    <button
      type="button"
      onClick={() => flyHome(true)}
      aria-label="Επαναφορά αρχικής προβολής χάρτη"
      title="Επαναφορά αρχικής προβολής"
      className="absolute right-3 top-3 z-[1000] flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-700 shadow-md ring-1 ring-black/10 transition hover:bg-neutral-50"
    >
      <Crosshair className="h-5 w-5" aria-hidden />
    </button>
  );
}

export default function MapView() {
  const filteredStores = useFilteredStores();
  const selectedStoreId = useAppStore((s) => s.selectedStoreId);
  const routeMode = useAppStore((s) => s.routeMode);
  const routeStopIds = useAppStore((s) => s.routeStopIds);
  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  const clusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);

  const storesWithCoords = useMemo(
    () => filteredStores.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng)),
    [filteredStores]
  );

  // In route mode the chosen stops are drawn by <RouteLayer> instead, so
  // they're never swallowed by a cluster.
  const clusteredStores = useMemo(() => {
    if (!routeMode || routeStopIds.length === 0) return storesWithCoords;
    const inRoute = new Set(routeStopIds);
    return storesWithCoords.filter((s) => !inRoute.has(s.id));
  }, [storesWithCoords, routeMode, routeStopIds]);

  // Keyed by store id and only rebuilt when the filtered list itself
  // changes (not on every selection change), so clicking a marker doesn't
  // make react-leaflet unbind/rebind click listeners on every other marker.
  const eventHandlersById = useMemo(() => {
    const map: Record<string, { click: () => void }> = {};
    for (const store of storesWithCoords) {
      map[store.id] = {
        // Read the mode at click time so these handlers stay stable.
        click: () => {
          const st = useAppStore.getState();
          if (st.routeMode) st.toggleRouteStop(store.id);
          else st.selectStore(store.id);
        },
      };
    }
    return map;
  }, [storesWithCoords]);

  const setMarkerRef = useMemo(() => {
    const cache: Record<string, (ref: L.Marker | null) => void> = {};
    return (id: string) => {
      if (!cache[id]) {
        cache[id] = (ref) => {
          markerRefs.current[id] = ref;
        };
      }
      return cache[id];
    };
  }, []);

  // A selected marker may be hidden inside a collapsed cluster.
  // zoomToShowLayer() zooms/pans just enough to break the cluster open (or
  // does nothing extra if the marker is already visible). The store's
  // details open in the side panel / sheet, so no popup is needed here.
  useEffect(() => {
    if (!selectedStoreId) return;
    const marker = markerRefs.current[selectedStoreId];
    const group = clusterGroupRef.current;
    if (!marker) return;

    try {
      if (group) {
        group.zoomToShowLayer(marker, () => {});
      }
    } catch (err) {
      // Never let a bad coordinate crash the whole map view.
      console.error("Failed to focus selected marker:", err);
    }
  }, [selectedStoreId]);

  return (
    <div className="relative h-full w-full">
    <MapContainer
      center={GREECE_CENTER}
      zoom={GREECE_DEFAULT_ZOOM}
      minZoom={GREECE_MIN_ZOOM}
      maxBounds={GREECE_BOUNDS}
      maxBoundsViscosity={1.0}
      className="h-full w-full"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> συνεισφέροντες'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapHomeControl stores={storesWithCoords} />
      <MarkerClusterGroup ref={clusterGroupRef} chunkedLoading maxClusterRadius={60}>
        {clusteredStores.map((store) => (
          <Marker
            key={store.id}
            position={[store.lat as number, store.lng as number]}
            icon={getIcon(store.status, store.id === selectedStoreId)}
            ref={setMarkerRef(store.id)}
            title={`${store.name} — ${STATUS_LABELS[store.status]}`}
            eventHandlers={eventHandlersById[store.id]}
          >
            <Tooltip direction="top" offset={[0, -10]} opacity={1}>
              <span className="font-semibold">{store.name}</span>
              <span className="text-neutral-500"> · {store.city}</span>
              <br />
              <span className="text-xs">{STATUS_LABELS[store.status]}</span>
            </Tooltip>
          </Marker>
        ))}
      </MarkerClusterGroup>
      <RouteLayer />
    </MapContainer>
    {!routeMode && (
      <MapLegend stores={storesWithCoords} hiddenCount={filteredStores.length - storesWithCoords.length} />
    )}
    </div>
  );
}

function MapLegend({ stores, hiddenCount }: { stores: Store[]; hiddenCount: number }) {
  const counts = useMemo(() => {
    const c: Record<Store["status"], number> = { not_client: 0, active: 0, in_progress: 0, rejected: 0 };
    for (const s of stores) c[s.status]++;
    return c;
  }, [stores]);

  return (
    <div className="pointer-events-none absolute bottom-6 left-3 z-[1000] rounded-lg bg-white/95 px-3 py-2 text-xs shadow-md ring-1 ring-black/10 backdrop-blur">
      <ul className="flex flex-col gap-1">
        {STATUS_OPTIONS.map((opt) => (
          <li key={opt.value} className="flex items-center gap-2">
            <span
              aria-hidden
              className="h-3 w-3 shrink-0 rounded-full"
              style={{
                background: STATUS_STYLES[opt.value].pin,
                border: `2px solid ${opt.value === "not_client" ? "#525252" : "white"}`,
                boxShadow: "0 0 0 1px rgba(0,0,0,0.15)",
              }}
            />
            <span className="text-neutral-700">{opt.label}</span>
            <span className="ml-auto pl-2 tabular-nums text-neutral-400">{counts[opt.value]}</span>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <p className="mt-1.5 border-t border-neutral-100 pt-1.5 text-[11px] text-amber-700">
          {hiddenCount} χωρίς τοποθεσία
        </p>
      )}
    </div>
  );
}
