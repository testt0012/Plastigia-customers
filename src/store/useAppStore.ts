import { create } from "zustand";
import { supabase } from "@/lib/supabaseClient";
import { toast } from "@/lib/toast";
import { STATUS_LABELS } from "@/lib/types";
import type { Store, StoreStatus, StoreNote } from "@/lib/types";
import { MAX_ROUTE_STOPS, type RoutePlan } from "@/lib/route";

export interface Filters {
  searchQuery: string;
  filterRegion: string;
  filterPrefecture: string;
  filterStatus: StoreStatus | "all";
  showOverdueOnly: boolean;
}

export const DEFAULT_FILTERS: Filters = {
  searchQuery: "",
  filterRegion: "all",
  filterPrefecture: "all",
  filterStatus: "all",
  showOverdueOnly: false,
};

/** Fields a user can edit from the store panel. */
export type EditableStoreFields = Pick<
  Store,
  "name" | "category" | "address" | "phone" | "website" | "city" | "region" | "email"
>;

/** Thrown when a save touches columns the database doesn't have yet. */
export class MissingMigrationError extends Error {
  constructor() {
    super("Η βάση χρειάζεται ενημέρωση (migration 005).");
    this.name = "MissingMigrationError";
  }
}

function isMissingColumn(error: { code?: string; message?: string }): boolean {
  return error.code === "PGRST204" || error.code === "42703" || /column/i.test(error.message ?? "");
}

interface AppState extends Filters {
  stores: Store[];
  loading: boolean;
  /** Only for the initial load; mutation failures surface as toasts. */
  loadError: string | null;

  selectedStoreId: string | null;

  /** Route planning: while on, clicking a store toggles it as a stop. */
  routeMode: boolean;
  routeStopIds: string[];
  /** Last computed plan; cleared whenever the stops change. */
  routePlan: RoutePlan | null;
  setRouteMode: (on: boolean) => void;
  toggleRouteStop: (id: string) => void;
  setRouteStops: (ids: string[]) => void;
  setRoutePlan: (plan: RoutePlan | null) => void;

  fetchStores: () => Promise<void>;
  selectStore: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
  setFilterRegion: (region: string) => void;
  setFilterPrefecture: (prefecture: string) => void;
  setFilterStatus: (status: StoreStatus | "all") => void;
  setShowOverdueOnly: (value: boolean) => void;
  setFilters: (filters: Partial<Filters>) => void;
  clearFilters: () => void;

  updateStatus: (id: string, status: StoreStatus) => Promise<void>;
  updateNextContactDate: (id: string, date: string | null) => Promise<void>;
  /** Throws on failure (after rolling back) so bulk callers can count failures. */
  updateWebsite: (id: string, website: string) => Promise<void>;
  /** Throws on failure (after rolling back). Re-geocodes when city/region change. */
  updateStore: (id: string, fields: EditableStoreFields) => Promise<void>;
  /**
   * Generic optimistic patch (contacts, terms, prices, ΑΦΜ…). Throws on
   * failure after rolling back — MissingMigrationError if the columns
   * don't exist yet.
   */
  updateStoreFields: (id: string, patch: Partial<Store>) => Promise<void>;

  fetchStoreNotes: (storeId: string) => Promise<StoreNote[]>;
  addStoreNote: (storeId: string, note: string) => Promise<StoreNote>;
  deleteStoreNote: (noteId: string) => Promise<void>;
  addStore: (input: NewStoreInput) => Promise<Store>;
  addStoresBulk: (
    inputs: NewStoreInput[],
    onProgress?: (done: number, total: number) => void
  ) => Promise<{ succeeded: Store[]; failed: number }>;
  deleteStore: (id: string) => Promise<void>;
}

export interface NewStoreInput {
  name: string;
  category: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  city: string;
  region: string;
}

async function geocode(
  city: string,
  region: string
): Promise<{ lat: number | null; lng: number | null; prefecture: string | null } | null> {
  try {
    const res = await fetch(`/api/geocode?${new URLSearchParams({ city, region })}`);
    if (!res.ok) return null;
    const coords = await res.json();
    return { lat: coords.lat ?? null, lng: coords.lng ?? null, prefecture: coords.prefecture ?? null };
  } catch {
    return null;
  }
}

export const useAppStore = create<AppState>((set, get) => {
  // Optimistically applies `patch` to one store and persists it. On failure,
  // reverts only the patched fields of that one store (not the whole list,
  // which could clobber other edits made meanwhile) and re-throws.
  async function patchStore(id: string, patch: Partial<Store>) {
    const before = get().stores.find((s) => s.id === id);
    if (!before) return;
    const original = Object.fromEntries(
      Object.keys(patch).map((k) => [k, before[k as keyof Store]])
    ) as Partial<Store>;
    const updated_at = new Date().toISOString();

    set({ stores: get().stores.map((s) => (s.id === id ? { ...s, ...patch, updated_at } : s)) });

    const { error } = await supabase
      .from("stores")
      .update({ ...patch, updated_at })
      .eq("id", id);

    if (error) {
      set({
        stores: get().stores.map((s) =>
          s.id === id ? { ...s, ...original, updated_at: before.updated_at } : s
        ),
      });
      throw isMissingColumn(error) ? new MissingMigrationError() : error;
    }
  }

  return {
    stores: [],
    loading: false,
    loadError: null,

    selectedStoreId: null,
    ...DEFAULT_FILTERS,

    fetchStores: async () => {
      set({ loading: true, loadError: null });
      const { data, error } = await supabase
        .from("stores")
        .select("*")
        .order("name", { ascending: true });

      if (error) {
        set({ loadError: error.message, loading: false });
        return;
      }
      set({ stores: (data ?? []) as Store[], loading: false });
    },

    selectStore: (id) => set({ selectedStoreId: id }),
    setSearchQuery: (q) => set({ searchQuery: q }),
    setFilterRegion: (region) => set({ filterRegion: region, filterPrefecture: "all" }),
    setFilterPrefecture: (prefecture) => set({ filterPrefecture: prefecture }),
    setFilterStatus: (status) => set({ filterStatus: status }),
    setShowOverdueOnly: (value) => set({ showOverdueOnly: value }),
    setFilters: (filters) => set(filters),
    clearFilters: () => set(DEFAULT_FILTERS),

    routeMode: false,
    routeStopIds: [],
    routePlan: null,
    setRouteMode: (on) => set({ routeMode: on, selectedStoreId: on ? null : get().selectedStoreId }),
    toggleRouteStop: (id) => {
      const ids = get().routeStopIds;
      if (ids.includes(id)) {
        set({ routeStopIds: ids.filter((x) => x !== id), routePlan: null });
        return;
      }
      if (ids.length >= MAX_ROUTE_STOPS) {
        toast.error(`Μέχρι ${MAX_ROUTE_STOPS} στάσεις ανά διαδρομή.`);
        return;
      }
      set({ routeStopIds: [...ids, id], routePlan: null });
    },
    setRouteStops: (ids) => set({ routeStopIds: ids.slice(0, MAX_ROUTE_STOPS), routePlan: null }),
    setRoutePlan: (plan) => set({ routePlan: plan }),

    updateStatus: async (id, status) => {
      try {
        await patchStore(id, { status });
        toast.success(`Κατάσταση: ${STATUS_LABELS[status]}`, { duration: 2000 });
      } catch {
        toast.error("Η αλλαγή κατάστασης απέτυχε.", {
          action: { label: "Επανάληψη", onClick: () => get().updateStatus(id, status) },
        });
      }
    },

    updateNextContactDate: async (id, date) => {
      try {
        await patchStore(id, { next_contact_date: date });
        toast.success(date ? "Η επόμενη επαφή ορίστηκε." : "Η υπενθύμιση αφαιρέθηκε.", {
          duration: 2000,
        });
      } catch {
        toast.error("Η αποθήκευση της ημερομηνίας απέτυχε.", {
          action: { label: "Επανάληψη", onClick: () => get().updateNextContactDate(id, date) },
        });
      }
    },

    updateStoreFields: async (id, patch) => {
      await patchStore(id, patch);
    },

    updateWebsite: async (id, website) => {
      await patchStore(id, { website });
    },

    updateStore: async (id, fields) => {
      const before = get().stores.find((s) => s.id === id);
      if (!before) return;
      const patch: Partial<Store> = { ...fields };

      const locationChanged =
        fields.city.trim() !== before.city.trim() || fields.region !== before.region;
      if (locationChanged) {
        const coords = await geocode(fields.city, fields.region);
        if (coords) {
          patch.lat = coords.lat;
          patch.lng = coords.lng;
          if (coords.prefecture) patch.prefecture = coords.prefecture;
        }
      }

      await patchStore(id, patch);
    },

    fetchStoreNotes: async (storeId) => {
      const { data, error } = await supabase
        .from("store_notes")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data ?? []) as StoreNote[];
    },

    addStoreNote: async (storeId, note) => {
      const { data, error } = await supabase
        .from("store_notes")
        .insert({ store_id: storeId, note })
        .select()
        .single();

      if (error) throw error;
      return data as StoreNote;
    },

    deleteStoreNote: async (noteId) => {
      const { error } = await supabase.from("store_notes").delete().eq("id", noteId);
      if (error) throw error;
    },

    addStore: async (input) => {
      const coords = await geocode(input.city, input.region);

      const newStore = {
        id: crypto.randomUUID(),
        region: input.region,
        prefecture: coords?.prefecture ?? null,
        city: input.city,
        name: input.name,
        category: input.category,
        address: input.address,
        phone: input.phone,
        website: input.website,
        google_rating: null,
        google_review_count: null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        status: "not_client" as const,
        notes: "",
      };

      let { data, error } = await supabase
        .from("stores")
        .insert(newStore)
        .select()
        .single();

      // Backward-compat: if this database hasn't had migration 004
      // (prefecture column) applied yet, retry without that field instead of
      // failing the whole "add store" action outright.
      if (error?.code === "PGRST204" || error?.message?.includes("prefecture")) {
        const { prefecture: _drop, ...withoutPrefecture } = newStore;
        void _drop;
        ({ data, error } = await supabase.from("stores").insert(withoutPrefecture).select().single());
      }

      if (error) throw error;

      const inserted = data as Store;
      set({ stores: [...get().stores, inserted] });
      return inserted;
    },

    addStoresBulk: async (inputs, onProgress) => {
      const succeeded: Store[] = [];
      let failed = 0;

      for (let i = 0; i < inputs.length; i++) {
        try {
          const created = await get().addStore(inputs[i]);
          succeeded.push(created);
        } catch {
          failed++;
        }
        onProgress?.(i + 1, inputs.length);
      }

      return { succeeded, failed };
    },

    deleteStore: async (id) => {
      const previous = get().stores;
      set({
        stores: previous.filter((s) => s.id !== id),
        selectedStoreId: get().selectedStoreId === id ? null : get().selectedStoreId,
        ...(get().routeStopIds.includes(id)
          ? { routeStopIds: get().routeStopIds.filter((x) => x !== id), routePlan: null }
          : {}),
      });

      const { error } = await supabase.from("stores").delete().eq("id", id);

      if (error) {
        const removed = previous.find((s) => s.id === id);
        if (removed) set({ stores: [...get().stores, removed] });
        throw error;
      }
    },
  };
});
