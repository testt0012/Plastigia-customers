"use client";

import { useMemo } from "react";
import { useAppStore } from "@/store/useAppStore";
import { normalizeText } from "@/lib/text";
import type { Store } from "@/lib/types";
import { STATUS_STYLES } from "@/lib/types";
import { CircleCheck } from "lucide-react";
import Modal from "./Modal";

function dupKey(name: string, city: string): string {
  return `${normalizeText(name)}::${normalizeText(city)}`;
}

// Phone formatting varies (country code, spaces) even for the same store,
// so comparing the last 8 digits catches duplicates that name+city misses.
function phoneKey(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-8) : null;
}

interface Issue {
  label: string;
  stores: Store[];
}

export default function DataQualityPanel({ onClose }: { onClose: () => void }) {
  const stores = useAppStore((s) => s.stores);
  const selectStore = useAppStore((s) => s.selectStore);

  const issues = useMemo<Issue[]>(() => {
    const noCoords = stores.filter((s) => s.lat == null || s.lng == null);
    const noCity = stores.filter((s) => !s.city?.trim());
    const noRegion = stores.filter((s) => !s.region?.trim());

    const groups = new Map<string, Store[]>();
    for (const s of stores) {
      const key = dupKey(s.name, s.city);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(s);
    }
    const duplicates = Array.from(groups.values())
      .filter((g) => g.length > 1)
      .flat();

    const phoneGroups = new Map<string, Store[]>();
    for (const s of stores) {
      if (!s.phone) continue;
      const key = phoneKey(s.phone);
      if (!key) continue;
      if (!phoneGroups.has(key)) phoneGroups.set(key, []);
      phoneGroups.get(key)!.push(s);
    }
    const dupIds = new Set(duplicates.map((s) => s.id));
    const phoneDuplicates = Array.from(phoneGroups.values())
      .filter((g) => g.length > 1 && !g.every((s) => dupIds.has(s.id)))
      .flat();

    return [
      { label: "Χωρίς συντεταγμένες (δεν φαίνονται στον χάρτη)", stores: noCoords },
      { label: "Πιθανά διπλότυπα (ίδια επωνυμία + πόλη)", stores: duplicates },
      { label: "Πιθανά διπλότυπα (ίδιο τηλέφωνο, διαφορετική επωνυμία)", stores: phoneDuplicates },
      { label: "Χωρίς πόλη", stores: noCity },
      { label: "Χωρίς γεωγραφικό διαμέρισμα", stores: noRegion },
    ].filter((issue) => issue.stores.length > 0);
  }, [stores]);

  const totalIssues = issues.reduce((sum, i) => sum + i.stores.length, 0);

  return (
    <Modal
      onClose={onClose}
      size="lg"
      title="Ποιότητα Δεδομένων"
      subtitle={
        totalIssues === 0
          ? "Δεν βρέθηκαν προβλήματα — όλα τα καταστήματα φαίνονται εντάξει."
          : `${totalIssues} καταστήματα με πιθανό πρόβλημα`
      }
    >
      {issues.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <CircleCheck className="h-10 w-10 text-green-500" aria-hidden />
          <p className="text-sm text-neutral-500">Η βάση είναι καθαρή.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {issues.map((issue) => (
            <div key={issue.label}>
              <h3 className="mb-2 text-sm font-semibold text-neutral-800">
                {issue.label}{" "}
                <span className="font-normal text-neutral-400">({issue.stores.length})</span>
              </h3>
              <div className="flex flex-col gap-1">
                {issue.stores.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      selectStore(s.id);
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-left text-sm hover:bg-neutral-50"
                  >
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLES[s.status].dot}`} aria-hidden />
                    <span className="min-w-0">
                      <span className="font-medium text-neutral-900">{s.name}</span>
                      <span className="text-neutral-500">
                        {" "}
                        — {s.city || "(χωρίς πόλη)"}, {s.region || "(χωρίς διαμέρισμα)"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
