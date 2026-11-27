"use client";

import { useState } from "react";
import { Pencil, Plus, ReceiptText, Trash } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import type { CommercialTerms, PriceItem, Store } from "@/lib/types";
import { toast } from "@/lib/toast";
import {
  Field,
  INPUT_CLASS,
  PRIMARY_BTN,
  SECONDARY_BTN,
  SectionHeader,
  TextAction,
  formatDate,
  formatEuro,
  formatPct,
  newId,
  numberToInput,
  parseNumber,
  saveFailedToast,
} from "./ui";

const PAYMENT_SUGGESTIONS = [
  "Μετρητά",
  "Αντικαταβολή",
  "Κατάθεση πριν την αποστολή",
  "Πίστωση 30 ημερών",
  "Πίστωση 60 ημερών",
  "Πίστωση 90 ημερών",
  "Επιταγή 60 ημερών",
  "Επιταγή 90 ημερών",
];
const PRICE_LIST_SUGGESTIONS = ["Χονδρική", "Λιανική", "Ειδικός τιμοκατάλογος"];
const UNIT_SUGGESTIONS = ["τεμ.", "κιβώτιο", "m²", "μέτρο", "σετ", "παλέτα"];

/** Net price after the item's own discount (or the general one if none). */
function netPrice(item: PriceItem, generalDiscount: number | null | undefined): number | null {
  if (item.price == null) return null;
  const pct = item.discount_pct ?? generalDiscount ?? 0;
  return item.price * (1 - pct / 100);
}

// ---------------------------------------------------------------------------
// Terms
// ---------------------------------------------------------------------------

interface TermsDraft {
  discount_pct: string;
  price_list: string;
  payment_terms: string;
  credit_limit: string;
  min_order: string;
  vat_number: string;
  tax_office: string;
  notes: string;
}

function toDraft(store: Store): TermsDraft {
  const t = store.terms ?? {};
  return {
    discount_pct: numberToInput(t.discount_pct),
    price_list: t.price_list ?? "",
    payment_terms: t.payment_terms ?? "",
    credit_limit: numberToInput(t.credit_limit),
    min_order: numberToInput(t.min_order),
    vat_number: store.vat_number ?? "",
    tax_office: store.tax_office ?? "",
    notes: t.notes ?? "",
  };
}

function TermsSection({ store }: { store: Store }) {
  const updateStoreFields = useAppStore((s) => s.updateStoreFields);
  const t: CommercialTerms = store.terms ?? {};
  const hasAny =
    t.discount_pct != null ||
    !!t.price_list ||
    !!t.payment_terms ||
    t.credit_limit != null ||
    t.min_order != null ||
    !!t.notes ||
    !!store.vat_number ||
    !!store.tax_office;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TermsDraft>(() => toDraft(store));
  const [saving, setSaving] = useState(false);
  const set = (k: keyof TermsDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft((prev) => ({ ...prev, [k]: e.target.value }));

  const discountInvalid = (() => {
    const n = parseNumber(draft.discount_pct);
    return draft.discount_pct.trim() !== "" && (n == null || n < 0 || n > 100);
  })();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (discountInvalid) return;
    setSaving(true);
    try {
      await updateStoreFields(store.id, {
        terms: {
          discount_pct: parseNumber(draft.discount_pct),
          price_list: draft.price_list.trim(),
          payment_terms: draft.payment_terms.trim(),
          credit_limit: parseNumber(draft.credit_limit),
          min_order: parseNumber(draft.min_order),
          notes: draft.notes.trim(),
        },
        vat_number: draft.vat_number.trim() || null,
        tax_office: draft.tax_office.trim() || null,
      });
      toast.success("Οι όροι συνεργασίας αποθηκεύτηκαν.", { duration: 2000 });
      setEditing(false);
    } catch (err) {
      saveFailedToast(err);
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Γενική έκπτωση %">
            <input
              inputMode="decimal"
              autoFocus
              value={draft.discount_pct}
              onChange={set("discount_pct")}
              placeholder="π.χ. 15"
              aria-invalid={discountInvalid}
              className={`${INPUT_CLASS} ${discountInvalid ? "border-red-500" : ""}`}
            />
          </Field>
          <Field label="Τιμοκατάλογος">
            <input
              value={draft.price_list}
              onChange={set("price_list")}
              list="price-lists"
              className={INPUT_CLASS}
            />
            <datalist id="price-lists">
              {PRICE_LIST_SUGGESTIONS.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          <Field label="Τρόπος πληρωμής" className="col-span-2">
            <input
              value={draft.payment_terms}
              onChange={set("payment_terms")}
              list="payment-terms"
              placeholder="π.χ. Πίστωση 60 ημερών"
              className={INPUT_CLASS}
            />
            <datalist id="payment-terms">
              {PAYMENT_SUGGESTIONS.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          <Field label="Πιστωτικό όριο €">
            <input inputMode="decimal" value={draft.credit_limit} onChange={set("credit_limit")} className={INPUT_CLASS} />
          </Field>
          <Field label="Ελάχ. παραγγελία €">
            <input inputMode="decimal" value={draft.min_order} onChange={set("min_order")} className={INPUT_CLASS} />
          </Field>
          <Field label="ΑΦΜ">
            <input inputMode="numeric" value={draft.vat_number} onChange={set("vat_number")} className={INPUT_CLASS} />
          </Field>
          <Field label="ΔΟΥ">
            <input value={draft.tax_office} onChange={set("tax_office")} className={INPUT_CLASS} />
          </Field>
          <Field label="Σημειώσεις όρων" className="col-span-2">
            <textarea
              rows={2}
              value={draft.notes}
              onChange={set("notes")}
              placeholder="π.χ. Δωρεάν μεταφορικά άνω των 500€"
              className={`${INPUT_CLASS} resize-none`}
            />
          </Field>
        </div>
        {discountInvalid && <p className="text-xs text-red-600">Η έκπτωση πρέπει να είναι από 0 έως 100.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setEditing(false)} className={SECONDARY_BTN}>
            Ακύρωση
          </button>
          <button type="submit" disabled={saving || discountInvalid} className={PRIMARY_BTN}>
            {saving ? "Αποθήκευση…" : "Αποθήκευση"}
          </button>
        </div>
      </form>
    );
  }

  const startEdit = () => {
    setDraft(toDraft(store));
    setEditing(true);
  };

  if (!hasAny) {
    return (
      <button
        type="button"
        onClick={startEdit}
        className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 px-4 py-6 text-sm text-neutral-500 hover:border-red-300 hover:text-red-600"
      >
        <ReceiptText className="h-7 w-7" aria-hidden />
        Ορίστε έκπτωση, τρόπο πληρωμής, πιστωτικό όριο…
      </button>
    );
  }

  const rows: [string, React.ReactNode][] = [
    ["Γενική έκπτωση", t.discount_pct != null ? <strong className="text-red-600">{formatPct(t.discount_pct)}</strong> : null],
    ["Τιμοκατάλογος", t.price_list || null],
    ["Πληρωμή", t.payment_terms || null],
    ["Πιστωτικό όριο", t.credit_limit != null ? formatEuro(t.credit_limit) : null],
    ["Ελάχ. παραγγελία", t.min_order != null ? formatEuro(t.min_order) : null],
    ["ΑΦΜ", store.vat_number || null],
    ["ΔΟΥ", store.tax_office || null],
  ];

  return (
    <div className="rounded-xl border border-neutral-200 p-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {rows
          .filter(([, v]) => v != null)
          .map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-neutral-500">{k}</dt>
              <dd className="text-neutral-900">{v}</dd>
            </div>
          ))}
      </dl>
      {t.notes && <p className="mt-2 whitespace-pre-wrap border-t border-neutral-100 pt-2 text-sm text-neutral-700">{t.notes}</p>}
      <div className="mt-2 flex justify-end">
        <TextAction icon={Pencil} onClick={startEdit}>
          Επεξεργασία
        </TextAction>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Special prices
// ---------------------------------------------------------------------------

interface PriceDraft {
  product: string;
  price: string;
  unit: string;
  discount_pct: string;
  note: string;
}

function PriceForm({
  initial,
  onCancel,
  onSave,
}: {
  initial: PriceItem;
  onCancel: () => void;
  onSave: (p: PriceItem) => Promise<void>;
}) {
  const [d, setD] = useState<PriceDraft>({
    product: initial.product,
    price: numberToInput(initial.price),
    unit: initial.unit,
    discount_pct: numberToInput(initial.discount_pct),
    note: initial.note,
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof PriceDraft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setD((prev) => ({ ...prev, [k]: e.target.value }));

  const priceInvalid = d.price.trim() !== "" && parseNumber(d.price) == null;
  const pct = parseNumber(d.discount_pct);
  const pctInvalid = d.discount_pct.trim() !== "" && (pct == null || pct < 0 || pct > 100);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!d.product.trim() || priceInvalid || pctInvalid) return;
        setSaving(true);
        try {
          const price = parseNumber(d.price);
          const discount = parseNumber(d.discount_pct);
          const changed =
            d.product.trim() !== initial.product ||
            price !== initial.price ||
            discount !== initial.discount_pct ||
            d.unit.trim() !== initial.unit;
          await onSave({
            ...initial,
            product: d.product.trim(),
            price,
            unit: d.unit.trim(),
            discount_pct: discount,
            note: d.note.trim(),
            // Only a real price change re-dates the entry.
            updated_at: changed ? new Date().toISOString() : initial.updated_at,
          });
        } finally {
          setSaving(false);
        }
      }}
      className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3"
    >
      <Field label="Προϊόν / κωδικός *">
        <input
          required
          autoFocus
          value={d.product}
          onChange={set("product")}
          placeholder="π.χ. Μπαταρία νιπτήρα Χ-200"
          className={INPUT_CLASS}
        />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Τιμή €">
          <input
            inputMode="decimal"
            value={d.price}
            onChange={set("price")}
            aria-invalid={priceInvalid}
            className={`${INPUT_CLASS} ${priceInvalid ? "border-red-500" : ""}`}
          />
        </Field>
        <Field label="Μονάδα">
          <input value={d.unit} onChange={set("unit")} list="price-units" placeholder="τεμ." className={INPUT_CLASS} />
          <datalist id="price-units">
            {UNIT_SUGGESTIONS.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </Field>
        <Field label="Έκπτωση %">
          <input
            inputMode="decimal"
            value={d.discount_pct}
            onChange={set("discount_pct")}
            aria-invalid={pctInvalid}
            className={`${INPUT_CLASS} ${pctInvalid ? "border-red-500" : ""}`}
          />
        </Field>
      </div>
      <Field label="Σημείωση">
        <input value={d.note} onChange={set("note")} placeholder="π.χ. για παραγγελίες άνω των 50 τεμ." className={INPUT_CLASS} />
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={SECONDARY_BTN}>
          Ακύρωση
        </button>
        <button type="submit" disabled={saving || !d.product.trim() || priceInvalid || pctInvalid} className={PRIMARY_BTN}>
          {saving ? "Αποθήκευση…" : "Αποθήκευση"}
        </button>
      </div>
    </form>
  );
}

function PricesSection({ store }: { store: Store }) {
  const updateStoreFields = useAppStore((s) => s.updateStoreFields);
  const prices = store.prices ?? [];
  const generalDiscount = store.terms?.discount_pct;
  const [editing, setEditing] = useState<string | "new" | null>(null);

  async function save(next: PriceItem[]) {
    try {
      await updateStoreFields(store.id, { prices: next });
      return true;
    } catch (err) {
      saveFailedToast(err);
      return false;
    }
  }

  async function upsert(p: PriceItem) {
    const next = prices.some((x) => x.id === p.id) ? prices.map((x) => (x.id === p.id ? p : x)) : [...prices, p];
    if (await save(next)) {
      setEditing(null);
      toast.success("Η τιμή αποθηκεύτηκε.", { duration: 2000 });
    }
  }

  async function remove(p: PriceItem) {
    const previous = prices;
    if (await save(prices.filter((x) => x.id !== p.id))) {
      toast.info(`Η τιμή «${p.product}» διαγράφηκε.`, {
        duration: 5000,
        action: { label: "Αναίρεση", onClick: () => void save(previous) },
      });
    }
  }

  return (
    <div>
      <SectionHeader
        title={`Ειδικές τιμές${prices.length ? ` (${prices.length})` : ""}`}
        action={
          editing !== "new" && (
            <TextAction icon={Plus} onClick={() => setEditing("new")}>
              Νέα τιμή
            </TextAction>
          )
        }
      />
      <div className="flex flex-col gap-2">
        {prices.length === 0 && editing !== "new" && (
          <p className="rounded-xl bg-neutral-50 px-3 py-4 text-center text-sm text-neutral-500">
            Δεν υπάρχουν ειδικές τιμές. Καταγράψτε τιμές που έχετε συμφωνήσει ανά προϊόν.
          </p>
        )}
        {prices.map((p) =>
          editing === p.id ? (
            <PriceForm key={p.id} initial={p} onCancel={() => setEditing(null)} onSave={upsert} />
          ) : (
            <div key={p.id} className="rounded-xl border border-neutral-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-neutral-900">{p.product}</p>
                  <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="font-semibold tabular-nums text-neutral-900">
                      {formatEuro(p.price)}
                      {p.unit && <span className="font-normal text-neutral-500"> / {p.unit}</span>}
                    </span>
                    {(p.discount_pct ?? generalDiscount) != null && p.price != null && (
                      <span className="tabular-nums text-neutral-500">
                        −{formatPct(p.discount_pct ?? generalDiscount)}
                        {p.discount_pct == null && " (γενική)"} →{" "}
                        <span className="font-semibold text-red-600">{formatEuro(netPrice(p, generalDiscount))}</span>
                      </span>
                    )}
                  </p>
                  {p.note && <p className="mt-0.5 text-xs text-neutral-500">{p.note}</p>}
                  <p className="mt-1 text-[11px] text-neutral-400">Ενημ. {formatDate(p.updated_at)}</p>
                </div>
                <div className="flex shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditing(p.id)}
                    aria-label={`Επεξεργασία ${p.product}`}
                    className="rounded p-1.5 text-neutral-300 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(p)}
                    aria-label={`Διαγραφή ${p.product}`}
                    className="rounded p-1.5 text-neutral-300 hover:bg-neutral-100 hover:text-red-600"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )
        )}
        {editing === "new" && (
          <PriceForm
            initial={{
              id: newId(),
              product: "",
              price: null,
              unit: "",
              discount_pct: null,
              note: "",
              updated_at: new Date().toISOString(),
            }}
            onCancel={() => setEditing(null)}
            onSave={upsert}
          />
        )}
      </div>
    </div>
  );
}

export default function CommercialTab({ store }: { store: Store }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <SectionHeader title="Όροι συνεργασίας" />
        <TermsSection store={store} />
      </div>
      <PricesSection store={store} />
    </div>
  );
}
