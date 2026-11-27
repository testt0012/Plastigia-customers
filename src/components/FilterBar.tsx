"use client";

import { useMemo, useState } from "react";
import { Clock, Search, SlidersHorizontal, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { STATUS_OPTIONS, STATUS_STYLES } from "@/lib/types";
import type { StoreStatus } from "@/lib/types";
import { useHasActiveFilters, useStatusCounts } from "@/lib/useFilteredStores";

const SELECT_CLASS =
  "w-full rounded-lg border border-neutral-300 bg-white px-2 py-2 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 sm:w-auto sm:px-3";

function StatusChip({
  label,
  count,
  active,
  dotClass,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  dotClass?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${
        active
          ? "border-neutral-900 bg-neutral-900 text-white"
          : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
      }`}
    >
      {dotClass && <span className={`h-2.5 w-2.5 rounded-full ${dotClass}`} aria-hidden />}
      {label}
      <span className={`tabular-nums text-xs ${active ? "text-neutral-300" : "text-neutral-400"}`}>
        {count}
      </span>
    </button>
  );
}

export default function FilterBar() {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const stores = useAppStore((s) => s.stores);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const filterRegion = useAppStore((s) => s.filterRegion);
  const setFilterRegion = useAppStore((s) => s.setFilterRegion);
  const filterPrefecture = useAppStore((s) => s.filterPrefecture);
  const setFilterPrefecture = useAppStore((s) => s.setFilterPrefecture);
  const filterStatus = useAppStore((s) => s.filterStatus);
  const setFilterStatus = useAppStore((s) => s.setFilterStatus);
  const showOverdueOnly = useAppStore((s) => s.showOverdueOnly);
  const setShowOverdueOnly = useAppStore((s) => s.setShowOverdueOnly);
  const clearFilters = useAppStore((s) => s.clearFilters);
  const counts = useStatusCounts();
  const hasActiveFilters = useHasActiveFilters();

  const regions = useMemo(() => {
    return Array.from(new Set(stores.map((s) => s.region))).sort((a, b) =>
      a.localeCompare(b, "el")
    );
  }, [stores]);

  const prefectures = useMemo(() => {
    if (filterRegion === "all") return [];
    return Array.from(
      new Set(
        stores
          .filter((s) => s.region === filterRegion)
          .map((s) => s.prefecture)
          .filter((p): p is string => !!p)
      )
    ).sort((a, b) => a.localeCompare(b, "el"));
  }, [stores, filterRegion]);

  const activeFilterCount = [
    filterRegion !== "all",
    filterPrefecture !== "all",
    filterStatus !== "all",
    showOverdueOnly,
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-2 border-b border-neutral-200 bg-white p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex gap-2 sm:flex-1">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Αναζήτηση με όνομα, πόλη, διεύθυνση ή κατηγορία…"
              aria-label="Αναζήτηση καταστημάτων"
              className="w-full rounded-lg border border-neutral-300 py-2 pl-9 pr-8 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Καθαρισμός αναζήτησης"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 sm:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            Φίλτρα
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        <div
          className={`${filtersOpen ? "grid" : "hidden"} grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center`}
        >
          <select
            value={filterRegion}
            onChange={(e) => setFilterRegion(e.target.value)}
            aria-label="Γεωγραφικό διαμέρισμα"
            className={SELECT_CLASS}
          >
            <option value="all">Όλα τα διαμερίσματα</option>
            {regions.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
          {filterRegion !== "all" && prefectures.length > 0 && (
            <select
              value={filterPrefecture}
              onChange={(e) => setFilterPrefecture(e.target.value)}
              aria-label="Νομός"
              className={SELECT_CLASS}
            >
              <option value="all">Όλοι οι νομοί</option>
              {prefectures.map((prefecture) => (
                <option key={prefecture} value={prefecture}>
                  {prefecture}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowOverdueOnly(!showOverdueOnly)}
            aria-pressed={showOverdueOnly}
            className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-sm font-medium transition sm:w-auto sm:px-3 ${
              showOverdueOnly
                ? "border-orange-600 bg-orange-600 text-white"
                : "border-neutral-300 text-neutral-700 hover:bg-neutral-50"
            }`}
          >
            <Clock className="h-4 w-4" aria-hidden />
            Εκπρόθεσμα
          </button>
        </div>
      </div>

      <div
        className={`${filtersOpen ? "flex" : "hidden"} items-center gap-2 sm:flex`}
      >
        <div
          role="group"
          aria-label="Κατάσταση πελάτη"
          className="no-scrollbar -mx-3 flex flex-1 gap-1.5 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <StatusChip
            label="Όλοι"
            count={counts.all}
            active={filterStatus === "all"}
            onClick={() => setFilterStatus("all")}
          />
          {STATUS_OPTIONS.map((opt) => (
            <StatusChip
              key={opt.value}
              label={opt.label}
              count={counts[opt.value]}
              dotClass={STATUS_STYLES[opt.value].dot}
              active={filterStatus === opt.value}
              onClick={() =>
                setFilterStatus(filterStatus === opt.value ? "all" : (opt.value as StoreStatus))
              }
            />
          ))}
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
          >
            <X className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Καθαρισμός φίλτρων</span>
            <span className="sm:hidden">Καθαρισμός</span>
          </button>
        )}
      </div>
    </div>
  );
}
