"use client";

import {
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Navigation,
  Phone,
  ReceiptText,
  Tag,
  UserRound,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { STATUS_OPTIONS, STATUS_STYLES, supportsCommercialFields } from "@/lib/types";
import type { Store } from "@/lib/types";
import { googleMapsUrl } from "@/lib/url";
import { isOverdue } from "@/lib/date";
import { primaryContact } from "./ContactsTab";
import { formatNoteDate } from "./NotesTab";
import type { StoreNotesApi } from "./useStoreNotes";
import { SECTION_LABEL, formatEuro, formatPct } from "./ui";

export type DetailTab = "overview" | "contacts" | "commercial" | "notes";

function QuickAction({
  href,
  icon: Icon,
  label,
  external,
}: {
  href: string | null;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  external?: boolean;
}) {
  const cls = "flex flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-medium transition";
  if (!href) {
    return (
      <span className={`${cls} cursor-not-allowed bg-neutral-50 text-neutral-300`} aria-disabled="true" title={`${label}: δεν υπάρχει`}>
        <Icon className="h-5 w-5" />
        {label}
      </span>
    );
  }
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`${cls} bg-neutral-100 text-neutral-800 hover:bg-neutral-200`}
    >
      <Icon className="h-5 w-5 text-red-600" />
      {label}
    </a>
  );
}

function InfoRow({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const DATE_PRESETS: [string, number][] = [
  ["Αύριο", 1],
  ["+1 εβδ.", 7],
  ["+2 εβδ.", 14],
  ["+1 μήνα", 30],
];

export default function OverviewTab({
  store,
  notes,
  onEdit,
  onGoTo,
}: {
  store: Store;
  notes: StoreNotesApi;
  onEdit: () => void;
  onGoTo: (tab: DetailTab) => void;
}) {
  const updateStatus = useAppStore((s) => s.updateStatus);
  const updateNextContactDate = useAppStore((s) => s.updateNextContactDate);

  const supported = supportsCommercialFields(store);
  const contact = supported ? primaryContact(store) : null;
  const terms = store.terms ?? {};
  const callNumber = contact?.phone || store.phone;
  const emailAddr = store.email || contact?.email || null;
  const overdue = isOverdue(store.next_contact_date);
  const lastNote = notes.notes[0];

  const missing = [
    !store.phone && "τηλέφωνο",
    !store.address && "διεύθυνση",
    !store.website && "ιστοσελίδα",
  ].filter(Boolean) as string[];

  const termsSummary = [
    terms.discount_pct != null && `Έκπτωση ${formatPct(terms.discount_pct)}`,
    terms.payment_terms,
    terms.price_list,
    terms.credit_limit != null && `Όριο ${formatEuro(terms.credit_limit)}`,
  ].filter(Boolean) as string[];
  const priceCount = store.prices?.length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Quick actions */}
      <div className="flex gap-2">
        <QuickAction href={callNumber ? `tel:${callNumber}` : null} icon={Phone} label="Κλήση" />
        <QuickAction href={googleMapsUrl(store)} icon={Navigation} label="Οδηγίες" external />
        <QuickAction href={emailAddr ? `mailto:${emailAddr}` : null} icon={Mail} label="Email" />
        <QuickAction href={store.website} icon={Globe} label="Site" external />
      </div>

      {/* Contact + commercial at a glance */}
      {supported && (
        <div className="flex flex-col divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          <button
            type="button"
            onClick={() => onGoTo("contacts")}
            className="flex items-center gap-3 rounded-t-xl p-3 text-left hover:bg-neutral-50"
          >
            <UserRound className="h-5 w-5 shrink-0 text-neutral-400" aria-hidden />
            <span className="min-w-0 flex-1">
              {contact ? (
                <>
                  <span className="block truncate text-sm font-medium text-neutral-900">{contact.name}</span>
                  <span className="block truncate text-xs text-neutral-500">
                    {[contact.role, contact.phone].filter(Boolean).join(" · ") || "Υπεύθυνος επικοινωνίας"}
                    {(store.contacts?.length ?? 0) > 1 && ` · +${(store.contacts?.length ?? 0) - 1} ακόμα`}
                  </span>
                </>
              ) : (
                <span className="text-sm text-neutral-500">Προσθήκη υπεύθυνου επικοινωνίας</span>
              )}
            </span>
            <ChevronRight className="h-4 w-4 text-neutral-300" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onGoTo("commercial")}
            className="flex items-center gap-3 rounded-b-xl p-3 text-left hover:bg-neutral-50"
          >
            <ReceiptText className="h-5 w-5 shrink-0 text-neutral-400" aria-hidden />
            <span className="min-w-0 flex-1">
              {termsSummary.length > 0 || priceCount > 0 ? (
                <>
                  <span className="block text-sm font-medium text-neutral-900">
                    {termsSummary.slice(0, 2).join(" · ") || "Εμπορικοί όροι"}
                  </span>
                  <span className="block truncate text-xs text-neutral-500">
                    {[...termsSummary.slice(2), priceCount > 0 && `${priceCount} ειδικές τιμές`]
                      .filter(Boolean)
                      .join(" · ") || "Δείτε όρους & τιμές"}
                  </span>
                </>
              ) : (
                <span className="text-sm text-neutral-500">Προσθήκη έκπτωσης, όρων πληρωμής, τιμών</span>
              )}
            </span>
            <ChevronRight className="h-4 w-4 text-neutral-300" aria-hidden />
          </button>
        </div>
      )}

      {/* Store details */}
      <div className="flex flex-col gap-2">
        {store.category && (
          <InfoRow icon={Tag}>
            <span className="text-neutral-700">{store.category}</span>
          </InfoRow>
        )}
        {store.address && (
          <InfoRow icon={MapPin}>
            <a href={googleMapsUrl(store)} target="_blank" rel="noopener noreferrer" className="text-red-600 hover:underline">
              {store.address}
            </a>
          </InfoRow>
        )}
        {store.phone && (
          <InfoRow icon={Phone}>
            <a href={`tel:${store.phone}`} className="text-red-600 hover:underline">
              {store.phone}
            </a>
          </InfoRow>
        )}
        {store.email && (
          <InfoRow icon={Mail}>
            <a href={`mailto:${store.email}`} className="text-red-600 hover:underline">
              {store.email}
            </a>
          </InfoRow>
        )}
        {store.website && (
          <InfoRow icon={Globe}>
            <a
              href={store.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-red-600 hover:underline"
            >
              {store.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </InfoRow>
        )}
        {missing.length > 0 && (
          <button
            type="button"
            onClick={onEdit}
            className="self-start text-xs text-neutral-400 hover:text-neutral-700 hover:underline"
          >
            Λείπει: {missing.join(", ")} — συμπλήρωση
          </button>
        )}
      </div>

      {/* Status */}
      <div>
        <span className={SECTION_LABEL}>Κατάσταση Πελάτη</span>
        <div className="grid grid-cols-2 gap-2">
          {STATUS_OPTIONS.map((opt) => {
            const styles = STATUS_STYLES[opt.value];
            const isActive = store.status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => !isActive && updateStatus(store.id, opt.value)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${styles.bg} ${styles.text} ${styles.border} ${
                  isActive ? "ring-2 ring-neutral-900 ring-offset-1" : "opacity-60 hover:opacity-100"
                }`}
              >
                {isActive && <Check className="h-4 w-4" aria-hidden />}
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Next contact */}
      <div>
        <label htmlFor={`next-contact-${store.id}`} className={SECTION_LABEL}>
          Επόμενη Επαφή
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id={`next-contact-${store.id}`}
            type="date"
            value={store.next_contact_date ?? ""}
            onChange={(e) => updateNextContactDate(store.id, e.target.value || null)}
            className={`rounded-lg border bg-white p-2 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 ${
              overdue ? "border-orange-400 text-orange-700" : "border-neutral-300"
            }`}
          />
          {overdue && (
            <span className="flex items-center gap-1 text-xs font-medium text-orange-700">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              Εκπρόθεσμο
            </span>
          )}
          {store.next_contact_date && (
            <button
              type="button"
              onClick={() => updateNextContactDate(store.id, null)}
              className="text-xs text-neutral-400 hover:text-neutral-600 hover:underline"
            >
              Καθαρισμός
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DATE_PRESETS.map(([label, days]) => (
            <button
              key={label}
              type="button"
              onClick={() => updateNextContactDate(store.id, addDays(days))}
              className="rounded-full border border-neutral-200 px-2.5 py-1 text-xs text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Last note */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">Τελευταία σημείωση</span>
          <button
            type="button"
            onClick={() => onGoTo("notes")}
            className="text-xs font-medium text-red-600 hover:underline"
          >
            {notes.notes.length > 0 ? `Όλες (${notes.notes.length})` : "Προσθήκη"}
          </button>
        </div>
        {notes.loading ? (
          <div className="h-12 animate-pulse rounded-lg bg-neutral-100" />
        ) : lastNote ? (
          <button
            type="button"
            onClick={() => onGoTo("notes")}
            className="w-full rounded-lg bg-neutral-50 p-2.5 text-left text-sm hover:bg-neutral-100"
          >
            <span className="block text-xs text-neutral-400">{formatNoteDate(lastNote.created_at)}</span>
            <span className="line-clamp-3 whitespace-pre-wrap text-neutral-800">{lastNote.note}</span>
          </button>
        ) : (
          <p className="text-sm text-neutral-400">Δεν υπάρχουν σημειώσεις ακόμα.</p>
        )}
      </div>
    </div>
  );
}
