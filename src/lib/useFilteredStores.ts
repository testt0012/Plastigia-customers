import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useAppStore, type Filters } from "@/store/useAppStore";
import { normalizeText as normalize } from "./text";
import { isOverdue } from "./date";
import type { Store, StoreStatus } from "./types";

function useFilters(): Filters {
  return useAppStore(
    useShallow((s) => ({
      searchQuery: s.searchQuery,
      filterRegion: s.filterRegion,
      filterPrefecture: s.filterPrefecture,
      filterStatus: s.filterStatus,
      showOverdueOnly: s.showOverdueOnly,
    }))
  );
}

// Everything except the status filter — shared by the list itself and by
// the per-status counts on the filter chips (which must ignore the
// currently selected status, or every other chip would read 0).
function filterExceptStatus(stores: Store[], f: Filters): Store[] {
  const q = normalize(f.searchQuery.trim());
  return stores.filter((store) => {
    if (f.filterRegion !== "all" && store.region !== f.filterRegion) return false;
    if (f.filterPrefecture !== "all" && store.prefecture !== f.filterPrefecture) return false;
    if (f.showOverdueOnly && !isOverdue(store.next_contact_date)) return false;
    if (q.length === 0) return true;
    const haystack = normalize(
      [
        store.name,
        store.city,
        store.address ?? "",
        store.category ?? "",
        store.email ?? "",
        store.vat_number ?? "",
        // Find a shop by the person you deal with there.
        ...(store.contacts ?? []).flatMap((c) => [c.name, c.email]),
      ].join(" ")
    );
    return haystack.includes(q);
  });
}

export function useFilteredStores(): Store[] {
  const stores = useAppStore((s) => s.stores);
  const filters = useFilters();

  return useMemo(() => {
    const base = filterExceptStatus(stores, filters);
    return filters.filterStatus === "all"
      ? base
      : base.filter((s) => s.status === filters.filterStatus);
  }, [stores, filters]);
}

export function useStatusCounts(): Record<StoreStatus | "all", number> {
  const stores = useAppStore((s) => s.stores);
  const filters = useFilters();

  return useMemo(() => {
    const counts = { all: 0, not_client: 0, active: 0, in_progress: 0, rejected: 0 };
    for (const s of filterExceptStatus(stores, filters)) {
      counts.all++;
      counts[s.status]++;
    }
    return counts;
  }, [stores, filters]);
}

export function useHasActiveFilters(): boolean {
  const f = useFilters();
  return (
    f.searchQuery.trim() !== "" ||
    f.filterRegion !== "all" ||
    f.filterPrefecture !== "all" ||
    f.filterStatus !== "all" ||
    f.showOverdueOnly
  );
}
