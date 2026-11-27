"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ChevronUp, FileUp, List, Map as MapIcon, PenLine, Plus, RotateCcw, Route, TriangleExclamationPoint, X } from "lucide-react";
import Header from "@/components/Header";
import FilterBar from "@/components/FilterBar";
import ListView, { ListSkeleton } from "@/components/ListView";
import StoreDetailPanel from "@/components/StoreDetailPanel";
import AddStoreModal from "@/components/AddStoreModal";
import Toaster from "@/components/Toaster";
import RoutePanel from "@/components/RoutePanel";
import { useAppStore } from "@/store/useAppStore";
import { useUrlSync } from "@/lib/useUrlSync";
import { useIsDesktop } from "@/lib/useMediaQuery";
import { useEscapeLayer } from "@/lib/escapeStack";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-neutral-200/60" aria-label="Φόρτωση χάρτη" />,
});

// Code-split: pulls in the ~200KB xlsx (SheetJS) parser, so keep it out of
// the initial page bundle and only load it when the import modal opens.
const ImportStoresModal = dynamic(() => import("@/components/ImportStoresModal"));

const ROUTE_STORAGE_KEY = "plastigia:route-stops";
// Module-level so the restore + subscription happen exactly once, even when
// the load effect runs twice (React StrictMode) — otherwise a late second
// load would overwrite stops picked in the meantime.
let routeStopsRestored = false;

export default function Home() {
  const fetchStores = useAppStore((s) => s.fetchStores);
  const loading = useAppStore((s) => s.loading);
  const loadError = useAppStore((s) => s.loadError);
  const selectedStoreId = useAppStore((s) => s.selectedStoreId);
  const routeMode = useAppStore((s) => s.routeMode);
  const routeStopCount = useAppStore((s) => s.routeStopIds.length);
  const hasRoutePlan = useAppStore((s) => !!s.routePlan);
  const setRouteMode = useAppStore((s) => s.setRouteMode);
  const [routeSheetOpen, setRouteSheetOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");

  useUrlSync();
  useEscapeLayer(() => setFabOpen(false), fabOpen);

  useEffect(() => {
    fetchStores().then(() => {
      // A ?store=<id> from the URL that no longer exists (deleted, or a
      // stale link) shouldn't leave the selection stuck on nothing.
      const { stores, selectedStoreId: id } = useAppStore.getState();
      if (id && !stores.some((s) => s.id === id)) useAppStore.setState({ selectedStoreId: null });

      // Restore the route stops picked earlier on this device (dropping any
      // store that has since been deleted), then keep saving them.
      if (routeStopsRestored || stores.length === 0) return;
      routeStopsRestored = true;
      try {
        const saved = JSON.parse(localStorage.getItem(ROUTE_STORAGE_KEY) ?? "[]");
        if (Array.isArray(saved)) {
          const ids = new Set(stores.map((s) => s.id));
          useAppStore.getState().setRouteStops(saved.filter((x) => typeof x === "string" && ids.has(x)));
        }
      } catch {
        /* ignore corrupt storage */
      }
      useAppStore.subscribe((s, prev) => {
        if (s.routeStopIds !== prev.routeStopIds) {
          localStorage.setItem(ROUTE_STORAGE_KEY, JSON.stringify(s.routeStopIds));
        }
      });
    });
  }, [fetchStores]);

  // When a route gets computed on mobile, show the map with the route.
  useEffect(() => {
    if (hasRoutePlan && !isDesktop) {
      setMobileView("map");
      setRouteSheetOpen(false);
    }
  }, [hasRoutePlan, isDesktop]);

  useEffect(() => {
    if (!routeMode) setRouteSheetOpen(false);
  }, [routeMode]);

  const sidePanel: "route" | "store" | null = routeMode ? "route" : selectedStoreId ? "store" : null;
  const panelOpen = sidePanel !== null;

  return (
    <div className="flex h-dvh flex-col">
      <Header />
      <FilterBar />

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800"
        >
          <TriangleExclamationPoint className="h-4 w-4 shrink-0" aria-hidden />
          <span className="flex-1">Δεν ήταν δυνατή η φόρτωση των καταστημάτων. ({loadError})</span>
          <button
            type="button"
            onClick={() => fetchStores()}
            className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium hover:bg-red-100"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            Επανάληψη
          </button>
        </div>
      )}

      <div className="flex border-b border-neutral-200 bg-white sm:hidden" role="tablist">
        {(
          [
            ["list", "Λίστα", List],
            ["map", "Χάρτης", MapIcon],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            role="tab"
            aria-selected={mobileView === key}
            onClick={() => setMobileView(key)}
            className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm font-medium ${
              mobileView === key ? "border-b-2 border-red-500 text-red-600" : "text-neutral-500"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <main className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <div
          className={`w-full border-b border-neutral-200 sm:block sm:h-full sm:w-96 sm:flex-none sm:border-b-0 sm:border-r ${
            mobileView === "list" ? "flex-1" : "hidden"
          }`}
        >
          {loading ? <ListSkeleton /> : <ListView />}
        </div>
        <div
          className={`min-h-0 min-w-0 sm:block sm:flex-1 ${
            mobileView === "map" ? "flex-1" : "hidden"
          }`}
        >
          <MapView />
        </div>
        {/* Desktop: the store panel docks beside the map instead of covering it. */}
        {isDesktop && sidePanel === "store" && <StoreDetailPanel variant="side" />}
        {isDesktop && sidePanel === "route" && <RoutePanel variant="side" />}
      </main>

      {/* Mobile route bar: stop count + open the route sheet / finish. */}
      {!isDesktop && routeMode && (
        <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[900] flex items-center gap-2 rounded-2xl bg-neutral-900 p-2 pl-4 text-white shadow-xl">
          <Route className="h-5 w-5 shrink-0 text-red-400" aria-hidden />
          <span className="flex-1 text-sm">
            <span className="font-semibold">{routeStopCount}</span>{" "}
            {routeStopCount === 1 ? "στάση" : "στάσεις"}
          </span>
          <button
            type="button"
            onClick={() => setRouteSheetOpen(true)}
            className="flex items-center gap-1 rounded-xl bg-red-600 px-3 py-2 text-sm font-medium hover:bg-red-700"
          >
            {hasRoutePlan ? "Η διαδρομή" : "Διαδρομή"}
            <ChevronUp className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setRouteMode(false)}
            className="rounded-xl px-3 py-2 text-sm font-medium text-neutral-300 hover:bg-white/10"
          >
            Τέλος
          </button>
        </div>
      )}

      {fabOpen && !routeMode && (
        <>
          <button
            aria-hidden
            tabIndex={-1}
            onClick={() => setFabOpen(false)}
            className="fixed inset-0 z-[890]"
          />
          <div
            className={`fixed right-5 bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+4rem)] z-[900] flex flex-col items-end gap-2 ${
              isDesktop && panelOpen ? "sm:right-[calc(400px+1.25rem)] lg:right-[calc(440px+1.25rem)]" : ""
            }`}
          >
            <button
              onClick={() => {
                setImportModalOpen(true);
                setFabOpen(false);
              }}
              className="flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 shadow-lg ring-1 ring-neutral-200 hover:bg-neutral-50"
            >
              <FileUp className="h-4 w-4" aria-hidden />
              Εισαγωγή Αρχείου
            </button>
            <button
              onClick={() => {
                setAddModalOpen(true);
                setFabOpen(false);
              }}
              className="flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 shadow-lg ring-1 ring-neutral-200 hover:bg-neutral-50"
            >
              <PenLine className="h-4 w-4" aria-hidden />
              Νέο Κατάστημα
            </button>
          </div>
        </>
      )}

      {!routeMode && <button
        onClick={() => setFabOpen((v) => !v)}
        aria-label={fabOpen ? "Κλείσιμο μενού" : "Προσθήκη καταστήματος"}
        aria-expanded={fabOpen}
        className={`fixed right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[900] flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition hover:bg-red-700 ${
          isDesktop && panelOpen ? "sm:right-[calc(400px+1.25rem)] lg:right-[calc(440px+1.25rem)]" : ""
        }`}
      >
        {fabOpen ? <X className="h-6 w-6" /> : <Plus className="h-7 w-7" />}
      </button>}

      {!isDesktop && sidePanel === "store" && <StoreDetailPanel variant="sheet" />}
      {!isDesktop && routeMode && routeSheetOpen && (
        <RoutePanel variant="sheet" onCloseSheet={() => setRouteSheetOpen(false)} />
      )}
      {addModalOpen && <AddStoreModal onClose={() => setAddModalOpen(false)} />}
      {importModalOpen && <ImportStoresModal onClose={() => setImportModalOpen(false)} />}
      <Toaster />
    </div>
  );
}
