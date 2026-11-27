"use client";

import { useMemo } from "react";
import { TrendingUp } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useFilteredStores, useHasActiveFilters } from "@/lib/useFilteredStores";
import type { Store } from "@/lib/types";

function penetration(stores: Store[]) {
  const total = stores.length;
  const active = stores.filter((s) => s.status === "active").length;
  return { total, active, percentage: total === 0 ? 0 : (active / total) * 100 };
}

export default function StatsWidget({
  onClick,
  compact = false,
}: {
  onClick?: () => void;
  compact?: boolean;
}) {
  const stores = useAppStore((s) => s.stores);
  const filteredStores = useFilteredStores();
  const hasActiveFilters = useHasActiveFilters();

  const overall = useMemo(() => penetration(stores), [stores]);
  const filtered = useMemo(() => penetration(filteredStores), [filteredStores]);

  if (compact) {
    return (
      <button
        onClick={onClick}
        title="Διείσδυση αγοράς — δες αναλυτικά στατιστικά"
        className="flex shrink-0 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs font-semibold text-red-600 shadow-sm"
      >
        <TrendingUp className="h-3.5 w-3.5" aria-hidden />
        {overall.percentage.toFixed(1)}%
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      title="Δες αναλυτικά στατιστικά ανά διαμέρισμα/κατηγορία"
      className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-left shadow-sm transition hover:border-neutral-300 hover:shadow sm:gap-4 sm:px-4"
    >
      <div className="flex flex-col">
        <span className="text-[10px] font-medium uppercase tracking-wide text-neutral-500 sm:text-xs">
          Διείσδυση Αγοράς
        </span>
        <span className="text-xl font-bold tabular-nums text-red-600 sm:text-2xl">
          {overall.percentage.toFixed(1)}%
        </span>
      </div>
      <div className="h-8 w-px bg-neutral-200 sm:h-10" />
      <div className="flex flex-col text-xs text-neutral-600 sm:text-sm">
        <span>
          <span className="font-semibold tabular-nums text-neutral-900">{overall.active}</span> ενεργοί
          από <span className="font-semibold tabular-nums text-neutral-900">{overall.total}</span>
        </span>
        {hasActiveFilters ? (
          <span className="text-neutral-500">
            Στο φίλτρο:{" "}
            <span className="font-semibold tabular-nums text-neutral-800">
              {filtered.percentage.toFixed(1)}%
            </span>{" "}
            ({filtered.active}/{filtered.total})
          </span>
        ) : (
          <span className="text-neutral-400">καταστήματα συνολικά</span>
        )}
      </div>
    </button>
  );
}
