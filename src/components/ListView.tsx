"use client";

import { useEffect, useRef } from "react";
import { Check, Clock, MapPinOff, Route, SearchX } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useFilteredStores, useHasActiveFilters } from "@/lib/useFilteredStores";
import { STATUS_LABELS, STATUS_STYLES } from "@/lib/types";
import { isOverdue } from "@/lib/date";
import type { Store } from "@/lib/types";

function StoreCard({ store }: { store: Store }) {
  const selectedStoreId = useAppStore((s) => s.selectedStoreId);
  const selectStore = useAppStore((s) => s.selectStore);
  const routeMode = useAppStore((s) => s.routeMode);
  const toggleRouteStop = useAppStore((s) => s.toggleRouteStop);
  const routeIndex = useAppStore((s) => s.routeStopIds.indexOf(store.id));
  const inRoute = routeIndex !== -1;
  const isSelected = routeMode ? inRoute : selectedStoreId === store.id;
  const styles = STATUS_STYLES[store.status];
  const overdue = isOverdue(store.next_contact_date);
  const noCoords = !Number.isFinite(store.lat) || !Number.isFinite(store.lng);

  return (
    <button
      onClick={() => (routeMode ? toggleRouteStop(store.id) : selectStore(store.id))}
      data-store-id={store.id}
      aria-current={!routeMode && isSelected ? "true" : undefined}
      aria-pressed={routeMode ? inRoute : undefined}
      className={`w-full rounded-lg border border-l-4 bg-white px-3 py-2.5 text-left transition hover:shadow-sm ${styles.accent} ${
        isSelected
          ? "border-y-neutral-900 border-r-neutral-900 shadow-sm ring-1 ring-neutral-900"
          : "border-y-neutral-200 border-r-neutral-200"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        {routeMode && (
          <span
            aria-hidden
            className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
              inRoute ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white"
            }`}
          >
            {inRoute && <Check className="h-3 w-3" strokeWidth={3} />}
          </span>
        )}
        <span className="flex-1 font-semibold leading-tight text-neutral-900">{store.name}</span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${styles.pill}`}
        >
          {STATUS_LABELS[store.status]}
        </span>
      </div>
      <div className="mt-0.5 text-xs text-neutral-500">
        {store.city} · {store.region}
        {store.category && <span className="text-neutral-400"> · {store.category}</span>}
      </div>
      {(overdue || noCoords) && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {overdue && (
            <span className="flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-medium text-orange-800">
              <Clock className="h-3 w-3" aria-hidden />
              Εκπρόθεσμο
            </span>
          )}
          {noCoords && (
            <span
              title="Λείπουν έγκυρες συντεταγμένες — δεν εμφανίζεται στον χάρτη"
              className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200"
            >
              <MapPinOff className="h-3 w-3" aria-hidden />
              Έλεγξε τοποθεσία
            </span>
          )}
        </div>
      )}
    </button>
  );
}

export function ListSkeleton() {
  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden p-3" aria-busy="true" aria-label="Φόρτωση καταστημάτων">
      <div className="h-3 w-24 animate-pulse rounded bg-neutral-200" />
      {Array.from({ length: 9 }).map((_, i) => (
        <div
          key={i}
          className="rounded-lg border border-l-4 border-neutral-200 bg-white px-3 py-3"
        >
          <div className="flex justify-between gap-3">
            <div className="h-4 w-2/3 animate-pulse rounded bg-neutral-200" />
            <div className="h-4 w-16 animate-pulse rounded-full bg-neutral-100" />
          </div>
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-neutral-100" />
        </div>
      ))}
    </div>
  );
}

export default function ListView() {
  const filteredStores = useFilteredStores();
  const hasActiveFilters = useHasActiveFilters();
  const clearFilters = useAppStore((s) => s.clearFilters);
  const totalStores = useAppStore((s) => s.stores.length);
  const selectedStoreId = useAppStore((s) => s.selectedStoreId);
  const routeMode = useAppStore((s) => s.routeMode);
  const setRouteMode = useAppStore((s) => s.setRouteMode);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedStoreId || !containerRef.current) return;
    const el = containerRef.current.querySelector(
      `[data-store-id="${selectedStoreId}"]`
    );
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedStoreId]);

  return (
    <div
      ref={containerRef}
      className={`custom-scroll flex h-full flex-col gap-2 overflow-y-auto p-3 ${
        routeMode ? "pb-24 sm:pb-3" : ""
      }`}
    >
      {filteredStores.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-3 px-4 text-center">
          <SearchX className="h-10 w-10 text-neutral-300" aria-hidden />
          <p className="text-sm text-neutral-500">
            {totalStores === 0
              ? "Δεν υπάρχουν ακόμα καταστήματα."
              : "Δεν βρέθηκαν καταστήματα με τα τρέχοντα κριτήρια."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Καθαρισμός φίλτρων
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs text-neutral-500">
              {filteredStores.length === totalStores
                ? `${totalStores} καταστήματα`
                : `${filteredStores.length} από ${totalStores} καταστήματα`}
            </p>
            <button
              type="button"
              onClick={() => setRouteMode(!routeMode)}
              aria-pressed={routeMode}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                routeMode
                  ? "bg-neutral-900 text-white"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
              }`}
            >
              <Route className="h-3.5 w-3.5" aria-hidden />
              {routeMode ? "Τέλος επιλογής" : "Σχεδιασμός διαδρομής"}
            </button>
          </div>
          {routeMode && (
            <p className="rounded-lg bg-neutral-900/5 px-3 py-2 text-xs text-neutral-600">
              Πατήστε τα καταστήματα που θέλετε να επισκεφθείτε — στη λίστα ή στον χάρτη.
            </p>
          )}
          {filteredStores.map((store) => (
            <StoreCard key={store.id} store={store} />
          ))}
        </>
      )}
    </div>
  );
}
