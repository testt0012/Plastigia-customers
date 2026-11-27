"use client";

import { useState } from "react";
import { useAppStore, type EditableStoreFields } from "@/store/useAppStore";
import { supportsCommercialFields } from "@/lib/types";
import type { Store } from "@/lib/types";
import { GREEK_REGIONS } from "@/lib/regions";
import { normalizeWebsiteUrl } from "@/lib/url";
import { toast } from "@/lib/toast";
import { Field, INPUT_CLASS } from "./ui";

function toEditable(store: Store): EditableStoreFields {
  return {
    name: store.name,
    category: store.category ?? "",
    address: store.address ?? "",
    phone: store.phone ?? "",
    website: store.website ?? "",
    email: store.email ?? "",
    city: store.city,
    region: store.region,
  };
}

export default function EditStoreForm({
  formId,
  store,
  onDone,
  onSavingChange,
}: {
  formId: string;
  store: Store;
  onDone: () => void;
  onSavingChange: (saving: boolean) => void;
}) {
  const updateStore = useAppStore((s) => s.updateStore);
  const [form, setForm] = useState<EditableStoreFields>(() => toEditable(store));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSavingState] = useState(false);
  const hasEmailColumn = supportsCommercialFields(store);
  const setSaving = (v: boolean) => {
    setSavingState(v);
    onSavingChange(v);
  };

  const regionOptions: string[] = GREEK_REGIONS.includes(store.region as (typeof GREEK_REGIONS)[number])
    ? [...GREEK_REGIONS]
    : [store.region, ...GREEK_REGIONS];

  function field<K extends keyof EditableStoreFields>(key: K) {
    return {
      value: form[key] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setForm((prev) => ({ ...prev, [key]: e.target.value })),
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!form.name.trim() || !form.city.trim() || !form.region.trim()) {
      setError("Συμπληρώστε τουλάχιστον Επωνυμία, Πόλη και Γεωγραφικό Διαμέρισμα.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateStore(store.id, {
        name: form.name.trim(),
        category: form.category?.trim() || null,
        address: form.address?.trim() || null,
        phone: form.phone?.trim() || null,
        website: normalizeWebsiteUrl(form.website),
        city: form.city.trim(),
        region: form.region.trim(),
        // Only send email when the column exists (migration 005).
        ...(hasEmailColumn ? { email: form.email?.trim() || null } : {}),
      });
      toast.success("Τα στοιχεία αποθηκεύτηκαν.");
      onDone();
    } catch {
      setError("Η αποθήκευση απέτυχε. Δοκιμάστε ξανά.");
      setSaving(false);
    }
  }

  return (
    <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Field label="Επωνυμία *">
        <input required data-autofocus {...field("name")} className={INPUT_CLASS} />
      </Field>
      <Field label="Κατηγορία">
        <input {...field("category")} className={INPUT_CLASS} placeholder="π.χ. Είδη υγιεινής" />
      </Field>
      <Field label="Διεύθυνση">
        <input {...field("address")} className={INPUT_CLASS} placeholder="Οδός, αριθμός, Τ.Κ." />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Τηλέφωνο καταστήματος">
          <input type="tel" {...field("phone")} className={INPUT_CLASS} />
        </Field>
        {hasEmailColumn && (
          <Field label="Email καταστήματος">
            <input type="email" {...field("email")} className={INPUT_CLASS} />
          </Field>
        )}
        <Field label="Ιστοσελίδα" className={hasEmailColumn ? "sm:col-span-2" : ""}>
          <input {...field("website")} className={INPUT_CLASS} placeholder="www.example.gr" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Πόλη *">
          <input required {...field("city")} className={INPUT_CLASS} />
        </Field>
        <Field label="Διαμέρισμα *">
          <select required {...field("region")} className={INPUT_CLASS}>
            {regionOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {(form.city.trim() !== store.city.trim() || form.region !== store.region) && (
        <p className="text-xs text-neutral-500">Η θέση στον χάρτη θα υπολογιστεί ξανά από τη νέα πόλη.</p>
      )}
      <p className="text-xs text-neutral-400">
        Υπεύθυνοι επικοινωνίας, εκπτώσεις και τιμές συμπληρώνονται στις καρτέλες «Επαφές» και
        «Εμπορικά».
      </p>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </form>
  );
}
