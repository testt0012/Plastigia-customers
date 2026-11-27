import { useEffect } from "react";
import { useAppStore, DEFAULT_FILTERS } from "@/store/useAppStore";
import { STATUS_OPTIONS } from "./types";
import type { StoreStatus } from "./types";

// Keeps the filters (and the open store) in the URL query string so a
// refresh keeps your place and a link can be shared with a colleague:
//   ?q=λάρισα&region=Θεσσαλία&pref=Λαρίσης&status=active&overdue=1&store=<id>
// Uses history.replaceState rather than the Next router so typing in the
// search box doesn't trigger navigations or pile up history entries.
export function useUrlSync() {
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const status = p.get("status");
    const validStatus = STATUS_OPTIONS.some((o) => o.value === status);
    useAppStore.setState({
      searchQuery: p.get("q") ?? DEFAULT_FILTERS.searchQuery,
      filterRegion: p.get("region") ?? DEFAULT_FILTERS.filterRegion,
      filterPrefecture: p.get("pref") ?? DEFAULT_FILTERS.filterPrefecture,
      filterStatus: validStatus ? (status as StoreStatus) : DEFAULT_FILTERS.filterStatus,
      showOverdueOnly: p.get("overdue") === "1",
      selectedStoreId: p.get("store"),
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = useAppStore.subscribe((s) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const next = new URLSearchParams();
        if (s.searchQuery.trim()) next.set("q", s.searchQuery.trim());
        if (s.filterRegion !== "all") next.set("region", s.filterRegion);
        if (s.filterPrefecture !== "all") next.set("pref", s.filterPrefecture);
        if (s.filterStatus !== "all") next.set("status", s.filterStatus);
        if (s.showOverdueOnly) next.set("overdue", "1");
        if (s.selectedStoreId) next.set("store", s.selectedStoreId);
        const qs = next.toString();
        const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
        if (url !== `${window.location.pathname}${window.location.search}`) {
          window.history.replaceState(window.history.state, "", url);
        }
      }, 250);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);
}
