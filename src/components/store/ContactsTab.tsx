"use client";

import { useState } from "react";
import { Mail, Pencil, Phone, Plus, Star, Trash, UserRound } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import type { Store, StoreContact } from "@/lib/types";
import { toast } from "@/lib/toast";
import {
  Field,
  INPUT_CLASS,
  PRIMARY_BTN,
  SECONDARY_BTN,
  SectionHeader,
  TextAction,
  newId,
  saveFailedToast,
} from "./ui";

const ROLE_SUGGESTIONS = ["Ιδιοκτήτης", "Υπεύθυνος αγορών", "Λογιστήριο", "Πωλητής", "Αποθήκη"];

function ContactForm({
  initial,
  onCancel,
  onSave,
}: {
  initial: StoreContact;
  onCancel: () => void;
  onSave: (c: StoreContact) => Promise<void>;
}) {
  const [c, setC] = useState(initial);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof StoreContact) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setC((prev) => ({ ...prev, [k]: e.target.value }));

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!c.name.trim()) return;
        setSaving(true);
        try {
          await onSave({
            ...c,
            name: c.name.trim(),
            role: c.role.trim(),
            phone: c.phone.trim(),
            email: c.email.trim(),
          });
        } finally {
          setSaving(false);
        }
      }}
      className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Ονοματεπώνυμο *">
          <input required autoFocus value={c.name} onChange={set("name")} className={INPUT_CLASS} />
        </Field>
        <Field label="Ρόλος">
          <input
            value={c.role}
            onChange={set("role")}
            list="contact-roles"
            placeholder="π.χ. Υπεύθυνος αγορών"
            className={INPUT_CLASS}
          />
          <datalist id="contact-roles">
            {ROLE_SUGGESTIONS.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Τηλέφωνο">
          <input type="tel" value={c.phone} onChange={set("phone")} className={INPUT_CLASS} />
        </Field>
        <Field label="Email">
          <input type="email" value={c.email} onChange={set("email")} className={INPUT_CLASS} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input
          type="checkbox"
          checked={c.primary}
          onChange={(e) => setC((prev) => ({ ...prev, primary: e.target.checked }))}
          className="h-4 w-4 accent-red-600"
        />
        Κύριος υπεύθυνος επικοινωνίας
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={SECONDARY_BTN}>
          Ακύρωση
        </button>
        <button type="submit" disabled={saving || !c.name.trim()} className={PRIMARY_BTN}>
          {saving ? "Αποθήκευση…" : "Αποθήκευση"}
        </button>
      </div>
    </form>
  );
}

export function primaryContact(store: Store): StoreContact | null {
  const list = store.contacts ?? [];
  return list.find((c) => c.primary) ?? list[0] ?? null;
}

export default function ContactsTab({ store }: { store: Store }) {
  const updateStoreFields = useAppStore((s) => s.updateStoreFields);
  const contacts = store.contacts ?? [];
  // null = no form, "new" = adding, otherwise the id being edited
  const [editing, setEditing] = useState<string | "new" | null>(null);

  async function save(next: StoreContact[]) {
    try {
      await updateStoreFields(store.id, { contacts: next });
      return true;
    } catch (err) {
      saveFailedToast(err);
      return false;
    }
  }

  async function upsert(c: StoreContact) {
    let next = contacts.some((x) => x.id === c.id)
      ? contacts.map((x) => (x.id === c.id ? c : x))
      : [...contacts, c];
    // Only one primary at a time; the first contact is primary by default.
    if (c.primary) next = next.map((x) => ({ ...x, primary: x.id === c.id }));
    if (!next.some((x) => x.primary) && next.length > 0) next[0] = { ...next[0], primary: true };
    if (await save(next)) {
      setEditing(null);
      toast.success("Η επαφή αποθηκεύτηκε.", { duration: 2000 });
    }
  }

  async function remove(c: StoreContact) {
    const previous = contacts;
    let next = contacts.filter((x) => x.id !== c.id);
    if (c.primary && next.length > 0) next = next.map((x, i) => ({ ...x, primary: i === 0 }));
    if (await save(next)) {
      toast.info(`Η επαφή «${c.name}» διαγράφηκε.`, {
        duration: 5000,
        action: { label: "Αναίρεση", onClick: () => void save(previous) },
      });
    }
  }

  async function makePrimary(c: StoreContact) {
    await save(contacts.map((x) => ({ ...x, primary: x.id === c.id })));
  }

  return (
    <div>
      <SectionHeader
        title={`Υπεύθυνοι επικοινωνίας${contacts.length ? ` (${contacts.length})` : ""}`}
        action={
          editing !== "new" && (
            <TextAction icon={Plus} onClick={() => setEditing("new")}>
              Νέα επαφή
            </TextAction>
          )
        }
      />

      <div className="flex flex-col gap-2">
        {contacts.length === 0 && editing !== "new" && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 px-4 py-8 text-sm text-neutral-500 hover:border-red-300 hover:text-red-600"
          >
            <UserRound className="h-8 w-8" aria-hidden />
            Προσθέστε τον πρώτο υπεύθυνο επικοινωνίας
          </button>
        )}

        {contacts.map((c) =>
          editing === c.id ? (
            <ContactForm key={c.id} initial={c} onCancel={() => setEditing(null)} onSave={upsert} />
          ) : (
            <div key={c.id} className="group rounded-xl border border-neutral-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold text-neutral-900">
                    {c.name}
                    {c.primary && (
                      <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700">
                        Κύριος
                      </span>
                    )}
                  </p>
                  {c.role && <p className="text-xs text-neutral-500">{c.role}</p>}
                </div>
                <div className="flex shrink-0 items-center">
                  {!c.primary && (
                    <button
                      type="button"
                      onClick={() => makePrimary(c)}
                      title="Ορισμός ως κύριος υπεύθυνος"
                      aria-label={`Ορισμός ${c.name} ως κύριος υπεύθυνος`}
                      className="rounded p-1.5 text-neutral-300 hover:bg-neutral-100 hover:text-amber-500"
                    >
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing(c.id)}
                    aria-label={`Επεξεργασία ${c.name}`}
                    className="rounded p-1.5 text-neutral-300 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(c)}
                    aria-label={`Διαγραφή ${c.name}`}
                    className="rounded p-1.5 text-neutral-300 hover:bg-neutral-100 hover:text-red-600"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {(c.phone || c.email) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {c.phone && (
                    <a
                      href={`tel:${c.phone}`}
                      className="flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2.5 py-1 text-sm text-neutral-800 hover:bg-neutral-200"
                    >
                      <Phone className="h-3.5 w-3.5 text-neutral-500" aria-hidden />
                      {c.phone}
                    </a>
                  )}
                  {c.email && (
                    <a
                      href={`mailto:${c.email}`}
                      className="flex min-w-0 items-center gap-1.5 rounded-lg bg-neutral-100 px-2.5 py-1 text-sm text-neutral-800 hover:bg-neutral-200"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden />
                      <span className="truncate">{c.email}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )
        )}

        {editing === "new" && (
          <ContactForm
            initial={{ id: newId(), name: "", role: "", phone: "", email: "", primary: contacts.length === 0 }}
            onCancel={() => setEditing(null)}
            onSave={upsert}
          />
        )}
      </div>
    </div>
  );
}
