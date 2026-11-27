"use client";

import { useState } from "react";
import { Trash } from "lucide-react";
import type { StoreNotesApi } from "./useStoreNotes";
import { PRIMARY_BTN } from "./ui";

export function formatNoteDate(iso: string): string {
  return new Date(iso).toLocaleString("el-GR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotesTab({ api }: { api: StoreNotesApi }) {
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);

  async function submit() {
    const t = text.trim();
    if (!t || adding) return;
    setAdding(true);
    if (await api.add(t)) setText("");
    setAdding(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
          rows={3}
          aria-label="Νέα σημείωση"
          placeholder="Τι συζητήσατε; π.χ. ζήτησε κατάλογο, ξαναπάρε τηλ. τον Μάρτιο…"
          className="w-full resize-none rounded-lg border border-neutral-300 p-2.5 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="hidden text-[11px] text-neutral-400 sm:inline">Ctrl/⌘ + Enter για αποθήκευση</span>
          <button type="button" onClick={submit} disabled={!text.trim() || adding} className={`ml-auto ${PRIMARY_BTN} py-1.5`}>
            {adding ? "Αποθήκευση…" : "Προσθήκη Σημείωσης"}
          </button>
        </div>
      </div>

      {api.loading ? (
        <div className="flex flex-col gap-2">
          <div className="h-14 animate-pulse rounded-lg bg-neutral-100" />
          <div className="h-14 animate-pulse rounded-lg bg-neutral-100" />
        </div>
      ) : api.notes.length === 0 ? (
        <p className="text-center text-sm text-neutral-400">Δεν υπάρχουν σημειώσεις ακόμα.</p>
      ) : (
        <ol className="relative flex flex-col gap-3 border-l-2 border-neutral-100 pl-4">
          {api.notes.map((n) => (
            <li key={n.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-neutral-300 ring-2 ring-white" aria-hidden />
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-400">{formatNoteDate(n.created_at)}</span>
                <button
                  type="button"
                  onClick={() => api.remove(n)}
                  aria-label="Διαγραφή σημείωσης"
                  className="rounded p-1 text-neutral-300 hover:bg-neutral-100 hover:text-red-600"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="whitespace-pre-wrap text-sm text-neutral-800">{n.note}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
