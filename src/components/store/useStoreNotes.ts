"use client";

import { useEffect, useRef, useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import type { StoreNote } from "@/lib/types";
import { toast } from "@/lib/toast";

const UNDO_WINDOW_MS = 5000;

// Note ids whose deletion is waiting out the undo window. Module-level so a
// re-opened panel (fresh component) still hides them while they're pending.
const pendingNoteDeletes = new Set<string>();

// Notes are loaded once per opened store at the panel level, so both the
// overview ("last note") and the notes tab share one fetch.
export function useStoreNotes(storeId: string) {
  const fetchStoreNotes = useAppStore((s) => s.fetchStoreNotes);
  const addStoreNote = useAppStore((s) => s.addStoreNote);
  const deleteStoreNote = useAppStore((s) => s.deleteStoreNote);

  const [notes, setNotes] = useState<StoreNote[]>([]);
  const [loading, setLoading] = useState(true);
  const storeIdRef = useRef(storeId);
  storeIdRef.current = storeId;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotes([]);
    fetchStoreNotes(storeId)
      .then((list) => {
        if (!cancelled) setNotes(list.filter((n) => !pendingNoteDeletes.has(n.id)));
      })
      .catch(() => {
        if (!cancelled) toast.error("Η φόρτωση των σημειώσεων απέτυχε.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId, fetchStoreNotes]);

  const restore = (note: StoreNote) => {
    if (storeIdRef.current !== note.store_id) return;
    setNotes((prev) =>
      [...prev.filter((n) => n.id !== note.id), note].sort((a, b) => b.created_at.localeCompare(a.created_at))
    );
  };

  async function add(text: string): Promise<boolean> {
    try {
      const created = await addStoreNote(storeId, text);
      if (storeIdRef.current === created.store_id) setNotes((prev) => [created, ...prev]);
      return true;
    } catch {
      toast.error("Η αποθήκευση της σημείωσης απέτυχε. Δοκιμάστε ξανά.");
      return false;
    }
  }

  // Soft delete with an undo window: hide immediately, delete for real only
  // once the toast's "Αναίρεση" has had a chance to be pressed.
  function remove(note: StoreNote) {
    pendingNoteDeletes.add(note.id);
    setNotes((prev) => prev.filter((n) => n.id !== note.id));

    const timer = setTimeout(async () => {
      try {
        await deleteStoreNote(note.id);
      } catch {
        toast.error("Η διαγραφή της σημείωσης απέτυχε.");
        restore(note);
      } finally {
        pendingNoteDeletes.delete(note.id);
      }
    }, UNDO_WINDOW_MS);

    toast.info("Η σημείωση διαγράφηκε.", {
      duration: UNDO_WINDOW_MS,
      action: {
        label: "Αναίρεση",
        onClick: () => {
          clearTimeout(timer);
          pendingNoteDeletes.delete(note.id);
          restore(note);
        },
      },
    });
  }

  return { notes, loading, add, remove };
}

export type StoreNotesApi = ReturnType<typeof useStoreNotes>;
