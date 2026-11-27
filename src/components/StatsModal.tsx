"use client";

import { useMemo } from "react";
import { useAppStore } from "@/store/useAppStore";
import { STATUS_OPTIONS, STATUS_STYLES } from "@/lib/types";
import type { Store } from "@/lib/types";
import Modal from "./Modal";

interface Breakdown {
  label: string;
  total: number;
  active: number;
  percentage: number;
}

function computeBreakdown(stores: Store[], keyOf: (s: Store) => string | null): Breakdown[] {
  const groups = new Map<string, { total: number; active: number }>();

  for (const s of stores) {
    const key = keyOf(s);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { total: 0, active: 0 });
    const g = groups.get(key)!;
    g.total++;
    if (s.status === "active") g.active++;
  }

  return Array.from(groups.entries())
    .map(([label, { total, active }]) => ({
      label,
      total,
      active,
      percentage: total === 0 ? 0 : (active / total) * 100,
    }))
    .sort((a, b) => b.percentage - a.percentage || b.total - a.total);
}

// Share of all stores in each status, as one stacked bar plus a labelled
// row per status — shows the pipeline, not just the "active" share.
function StatusFunnel({ stores }: { stores: Store[] }) {
  const total = stores.length;
  const rows = STATUS_OPTIONS.map((opt) => {
    const count = stores.filter((s) => s.status === opt.value).length;
    return { ...opt, count, pct: total === 0 ? 0 : (count / total) * 100 };
  });

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-neutral-800">Ανά Κατάσταση</h3>
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-100"
        role="img"
        aria-label={rows.map((r) => `${r.label} ${r.pct.toFixed(1)}%`).join(", ")}
      >
        {rows.map((r) =>
          r.count > 0 ? (
            <div
              key={r.value}
              style={{ width: `${r.pct}%`, background: STATUS_STYLES[r.value].pin }}
              className="h-full border-r border-white last:border-r-0"
            />
          ) : null
        )}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {rows.map((r) => (
          <li key={r.value} className="rounded-lg border border-neutral-200 px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-neutral-500">
              <span className={`h-2.5 w-2.5 rounded-full ${STATUS_STYLES[r.value].dot}`} aria-hidden />
              {r.label}
            </div>
            <div className="mt-0.5 text-lg font-bold tabular-nums text-neutral-900">{r.count}</div>
            <div className="text-xs tabular-nums text-neutral-400">{r.pct.toFixed(1)}%</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BreakdownTable({ title, rows }: { title: string; rows: Breakdown[] }) {
  const maxPct = Math.max(1, ...rows.map((r) => r.percentage));
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-neutral-800">{title}</h3>
      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead className="bg-neutral-50 text-xs text-neutral-500">
            <tr>
              <th className="p-2 font-medium">Όνομα</th>
              <th className="p-2 text-right font-medium">Σύνολο</th>
              <th className="p-2 text-right font-medium">Ενεργοί</th>
              <th className="w-[40%] p-2 font-medium">Διείσδυση</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-neutral-100">
                <td className="p-2">{r.label}</td>
                <td className="p-2 text-right tabular-nums text-neutral-600">{r.total}</td>
                <td className="p-2 text-right tabular-nums text-neutral-600">{r.active}</td>
                <td className="p-2">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className="h-full rounded-full bg-red-500"
                        style={{ width: `${(r.percentage / maxPct) * 100}%` }}
                      />
                    </div>
                    <span className="w-12 text-right text-xs font-semibold tabular-nums text-red-600">
                      {r.percentage.toFixed(1)}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StatsModal({ onClose }: { onClose: () => void }) {
  const stores = useAppStore((s) => s.stores);

  const byRegion = useMemo(() => computeBreakdown(stores, (s) => s.region || null), [stores]);
  const byCategory = useMemo(
    () => computeBreakdown(stores, (s) => s.category || null),
    [stores]
  );

  const total = stores.length;
  const active = stores.filter((s) => s.status === "active").length;

  return (
    <Modal
      onClose={onClose}
      size="lg"
      title="Στατιστικά Διείσδυσης Αγοράς"
      subtitle={`${active} ενεργοί πελάτες από ${total} καταστήματα (${
        total === 0 ? 0 : ((active / total) * 100).toFixed(1)
      }%)`}
    >
      <div className="flex flex-col gap-6">
        <StatusFunnel stores={stores} />
        <BreakdownTable title="Ανά Γεωγραφικό Διαμέρισμα" rows={byRegion} />
        <BreakdownTable title="Ανά Κατηγορία" rows={byCategory} />
      </div>
    </Modal>
  );
}
