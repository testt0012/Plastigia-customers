"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { useFilteredStores } from "@/lib/useFilteredStores";
import { STATUS_LABELS } from "@/lib/types";
import type { Store } from "@/lib/types";

const primary = (s: Store) => s.contacts?.find((c) => c.primary) ?? s.contacts?.[0] ?? null;
import { toast } from "@/lib/toast";

export default function ExportButton({ fullWidth = false }: { fullWidth?: boolean }) {
  const filteredStores = useFilteredStores();
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const XLSX = await import("xlsx");

      const rows = filteredStores.map((s) => ({
        "Επωνυμία": s.name,
        "Κατηγορία": s.category ?? "",
        "Διεύθυνση": s.address ?? "",
        "Τηλέφωνο": s.phone ?? "",
        "Ιστοσελίδα": s.website ?? "",
        "Πόλη": s.city,
        "Διαμέρισμα": s.region,
        "Κατάσταση": STATUS_LABELS[s.status],
        "Επόμενη Επαφή": s.next_contact_date ?? "",
        "Email": s.email ?? "",
        "Υπεύθυνος": primary(s)?.name ?? "",
        "Ρόλος υπευθύνου": primary(s)?.role ?? "",
        "Τηλ. υπευθύνου": primary(s)?.phone ?? "",
        "Email υπευθύνου": primary(s)?.email ?? "",
        "Έκπτωση %": s.terms?.discount_pct ?? "",
        "Τιμοκατάλογος": s.terms?.price_list ?? "",
        "Τρόπος πληρωμής": s.terms?.payment_terms ?? "",
        "Πιστωτικό όριο €": s.terms?.credit_limit ?? "",
        "ΑΦΜ": s.vat_number ?? "",
        "ΔΟΥ": s.tax_office ?? "",
        "Ειδικές τιμές": (s.prices ?? [])
          .map((p) => `${p.product}: ${p.price ?? "—"}€${p.unit ? `/${p.unit}` : ""}${p.discount_pct != null ? ` (-${p.discount_pct}%)` : ""}`)
          .join("; "),
      }));

      const sheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, "Καταστήματα");

      const date = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(workbook, `plastigia-katastimata-${date}.xlsx`);
    } catch {
      toast.error("Η εξαγωγή σε Excel απέτυχε.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={exporting || filteredStores.length === 0}
      className={`flex items-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm ${
        fullWidth ? "w-full justify-start" : ""
      }`}
    >
      <Download className="h-4 w-4" aria-hidden />
      {exporting ? "Εξαγωγή…" : `Excel (${filteredStores.length})`}
    </button>
  );
}
