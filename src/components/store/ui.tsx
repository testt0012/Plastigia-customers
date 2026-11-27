"use client";

import { useState } from "react";
import { Copy, DatabaseZap } from "lucide-react";
import { MissingMigrationError } from "@/store/useAppStore";
import { toast } from "@/lib/toast";

export const INPUT_CLASS =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500";
export const SECTION_LABEL =
  "mb-2 block text-xs font-medium uppercase tracking-wide text-neutral-400";
export const PRIMARY_BTN =
  "rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40";
export const SECONDARY_BTN =
  "rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50";

export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="font-medium text-neutral-700">{label}</span>
      {children}
    </label>
  );
}

export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">{title}</span>
      {action}
    </div>
  );
}

export function TextAction({
  onClick,
  icon: Icon,
  children,
}: {
  onClick: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-red-600 hover:bg-red-50"
    >
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </button>
  );
}

export function newId(): string {
  return crypto.randomUUID();
}

/** "12,5" or "12.5" → 12.5; empty/invalid → null. */
export function parseNumber(input: string): number | null {
  const cleaned = input.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function numberToInput(n: number | null | undefined): string {
  return n == null ? "" : String(n).replace(".", ",");
}

const eur = new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" });
export function formatEuro(n: number | null | undefined): string {
  return n == null ? "—" : eur.format(n);
}

export function formatPct(n: number | null | undefined): string {
  return n == null ? "—" : `${String(n).replace(".", ",")}%`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("el-GR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function saveFailedToast(err: unknown, retry?: () => void) {
  if (err instanceof MissingMigrationError) {
    toast.error("Η βάση δεν έχει ακόμα τα νέα πεδία — τρέξτε το migration 005.");
    return;
  }
  toast.error("Η αποθήκευση απέτυχε.", retry ? { action: { label: "Επανάληψη", onClick: retry } } : undefined);
}

export const MIGRATION_005_SQL = `alter table public.stores
  add column if not exists email      text,
  add column if not exists vat_number text,
  add column if not exists tax_office text,
  add column if not exists contacts   jsonb not null default '[]'::jsonb,
  add column if not exists terms      jsonb not null default '{}'::jsonb,
  add column if not exists prices     jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';`;

// Shown in place of the new tabs until the database has the columns, so
// the feature explains itself instead of failing on save.
export function MigrationNotice() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="flex items-center gap-2 font-semibold">
        <DatabaseZap className="h-4 w-4" aria-hidden />
        Χρειάζεται μια ενημέρωση της βάσης
      </p>
      <p>
        Για να αποθηκεύονται επαφές, εκπτώσεις και τιμές, τρέξτε μία φορά το παρακάτω στο{" "}
        <strong>SQL Editor</strong> του Supabase (αρχείο{" "}
        <code className="rounded bg-amber-100 px-1 text-xs">supabase/migrations/005_…sql</code>) και
        ανανεώστε τη σελίδα.
      </p>
      <pre className="custom-scroll max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-white/70 p-2 text-[11px] leading-relaxed text-neutral-700">
        {MIGRATION_005_SQL}
      </pre>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(MIGRATION_005_SQL);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className="flex items-center gap-1.5 self-start rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden />
        {copied ? "Αντιγράφηκε!" : "Αντιγραφή SQL"}
      </button>
    </div>
  );
}
