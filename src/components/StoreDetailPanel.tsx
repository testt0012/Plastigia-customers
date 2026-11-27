"use client";

import { useEffect, useId, useState } from "react";
import { Pencil, Route, Trash } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { STATUS_LABELS, STATUS_STYLES, supportsCommercialFields } from "@/lib/types";
import type { Store } from "@/lib/types";
import { toast } from "@/lib/toast";
import { useEscapeLayer } from "@/lib/escapeStack";
import Modal, { CloseButton } from "./Modal";
import ConfirmDialog from "./ConfirmDialog";
import EditStoreForm from "./store/EditStoreForm";
import OverviewTab, { type DetailTab } from "./store/OverviewTab";
import ContactsTab from "./store/ContactsTab";
import CommercialTab from "./store/CommercialTab";
import NotesTab from "./store/NotesTab";
import { useStoreNotes, type StoreNotesApi } from "./store/useStoreNotes";
import { MigrationNotice } from "./store/ui";

const TABS: { key: DetailTab; label: string }[] = [
  { key: "overview", label: "Γενικά" },
  { key: "contacts", label: "Επαφές" },
  { key: "commercial", label: "Εμπορικά" },
  { key: "notes", label: "Σημειώσεις" },
];

function TabBar({
  tab,
  onChange,
  counts,
}: {
  tab: DetailTab;
  onChange: (t: DetailTab) => void;
  counts: Partial<Record<DetailTab, number>>;
}) {
  return (
    <div className="no-scrollbar flex shrink-0 overflow-x-auto border-b border-neutral-200 px-2" role="tablist">
      {TABS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={tab === key}
          onClick={() => onChange(key)}
          className={`flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-2 py-2.5 text-sm font-medium transition ${
            tab === key ? "border-red-500 text-red-600" : "border-transparent text-neutral-500 hover:text-neutral-800"
          }`}
        >
          {label}
          {!!counts[key] && (
            <span
              className={`rounded-full px-1.5 text-[10px] font-semibold tabular-nums ${
                tab === key ? "bg-red-100 text-red-700" : "bg-neutral-100 text-neutral-500"
              }`}
            >
              {counts[key]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function TabBody({
  tab,
  store,
  notes,
  onEdit,
  onGoTo,
}: {
  tab: DetailTab;
  store: Store;
  notes: StoreNotesApi;
  onEdit: () => void;
  onGoTo: (t: DetailTab) => void;
}) {
  const supported = supportsCommercialFields(store);
  switch (tab) {
    case "overview":
      return <OverviewTab store={store} notes={notes} onEdit={onEdit} onGoTo={onGoTo} />;
    case "contacts":
      return supported ? <ContactsTab store={store} /> : <MigrationNotice />;
    case "commercial":
      return supported ? <CommercialTab store={store} /> : <MigrationNotice />;
    case "notes":
      return <NotesTab api={notes} />;
  }
}

// ---------------------------------------------------------------------------
// Shell: side panel on desktop, bottom sheet on mobile
// ---------------------------------------------------------------------------

export default function StoreDetailPanel({ variant }: { variant: "side" | "sheet" }) {
  const store = useAppStore((s) => s.stores.find((x) => x.id === s.selectedStoreId) ?? null);
  if (!store) return null;
  // Keyed by id so every tab's local state (drafts, open forms) resets when
  // switching to another store.
  return <StorePanelInner key={store.id} store={store} variant={variant} />;
}

function StorePanelInner({ store, variant }: { store: Store; variant: "side" | "sheet" }) {
  const selectStore = useAppStore((s) => s.selectStore);
  const deleteStore = useAppStore((s) => s.deleteStore);
  const notes = useStoreNotes(store.id);

  const [tab, setTab] = useState<DetailTab>("overview");
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const formId = useId();

  const close = () => selectStore(null);
  const handleEscape = () => (editing ? setEditing(false) : close());

  // The sheet variant gets Esc handling from <Modal>; the side panel
  // registers its own layer (below any modal opened on top of it).
  useEscapeLayer(handleEscape, variant === "side" && !confirmingDelete);

  // Scroll the body back to the top when switching tabs.
  const bodyId = useId();
  useEffect(() => {
    document.getElementById(bodyId)?.closest(".custom-scroll")?.scrollTo({ top: 0 });
  }, [tab, bodyId]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteStore(store.id);
      toast.success(`Το κατάστημα «${store.name}» διαγράφηκε.`);
    } catch {
      toast.error("Η διαγραφή απέτυχε. Δοκιμάστε ξανά.");
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const title = editing ? "Επεξεργασία Στοιχείων" : store.name;
  const subtitle = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>
        {store.city} · {store.region}
      </span>
      {!editing && (
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[store.status].pill}`}>
          {STATUS_LABELS[store.status]}
        </span>
      )}
    </span>
  );

  const headerButtons = !editing && (
    <>
      <RouteToggle storeId={store.id} />
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label="Επεξεργασία στοιχείων"
        title="Επεξεργασία στοιχείων"
        className="rounded-full p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
      >
        <Pencil className="h-4 w-4" />
      </button>
    </>
  );

  const counts: Partial<Record<DetailTab, number>> = {
    contacts: store.contacts?.length,
    commercial: store.prices?.length,
    notes: notes.notes.length,
  };

  const tabBar = !editing && <TabBar tab={tab} onChange={setTab} counts={counts} />;

  const footer = editing ? (
    <>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
      >
        Ακύρωση
      </button>
      <button
        type="submit"
        form={formId}
        disabled={savingEdit}
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {savingEdit ? "Αποθήκευση…" : "Αποθήκευση"}
      </button>
    </>
  ) : tab === "overview" ? (
    <button
      type="button"
      onClick={() => setConfirmingDelete(true)}
      className="mr-auto flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-500 transition hover:bg-red-50 hover:text-red-600"
    >
      <Trash className="h-4 w-4" aria-hidden />
      Διαγραφή καταστήματος
    </button>
  ) : null;

  const body = (
    <div id={bodyId}>
      {editing ? (
        <EditStoreForm formId={formId} store={store} onDone={() => setEditing(false)} onSavingChange={setSavingEdit} />
      ) : (
        <TabBody tab={tab} store={store} notes={notes} onEdit={() => setEditing(true)} onGoTo={setTab} />
      )}
    </div>
  );

  const confirm = confirmingDelete && (
    <ConfirmDialog
      title="Διαγραφή καταστήματος"
      message={
        <>
          Να διαγραφεί οριστικά το <strong>«{store.name}»</strong> μαζί με τις σημειώσεις, τις επαφές
          και τις τιμές του; Η ενέργεια δεν αναστρέφεται.
        </>
      }
      confirmLabel="Διαγραφή"
      busy={deleting}
      onConfirm={handleDelete}
      onCancel={() => setConfirmingDelete(false)}
    />
  );

  if (variant === "sheet") {
    return (
      <>
        <Modal
          onClose={handleEscape}
          title={title}
          subtitle={subtitle}
          headerExtra={headerButtons}
          belowHeader={tabBar}
          footer={footer}
          zIndex={1000}
        >
          {body}
        </Modal>
        {confirm}
      </>
    );
  }

  return (
    <aside
      aria-label={`Στοιχεία καταστήματος ${store.name}`}
      className="animate-panel-in flex h-full w-[400px] shrink-0 flex-col border-l border-neutral-200 bg-white lg:w-[440px]"
    >
      <div className="flex items-start justify-between gap-2 p-4 pb-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight text-neutral-900">{title}</h2>
          <div className="mt-0.5 text-sm text-neutral-500">{subtitle}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {headerButtons}
          <CloseButton onClick={close} />
        </div>
      </div>
      {tabBar || <div className="border-b border-neutral-200" />}
      <div className="custom-scroll flex-1 overflow-y-auto p-4">{body}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-neutral-200 p-3">{footer}</div>}
      {confirm}
    </aside>
  );
}

function RouteToggle({ storeId }: { storeId: string }) {
  const inRoute = useAppStore((s) => s.routeStopIds.includes(storeId));
  const toggleRouteStop = useAppStore((s) => s.toggleRouteStop);
  const label = inRoute ? "Αφαίρεση από τη διαδρομή" : "Προσθήκη στη διαδρομή";
  return (
    <button
      type="button"
      onClick={() => {
        toggleRouteStop(storeId);
        const nowIn = useAppStore.getState().routeStopIds.includes(storeId);
        if (nowIn !== inRoute) {
          toast.success(nowIn ? "Προστέθηκε στη διαδρομή." : "Αφαιρέθηκε από τη διαδρομή.", {
            duration: 2000,
          });
        }
      }}
      aria-pressed={inRoute}
      aria-label={label}
      title={label}
      className={`rounded-full p-2 transition ${
        inRoute ? "bg-red-50 text-red-600 hover:bg-red-100" : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
      }`}
    >
      <Route className="h-4 w-4" />
    </button>
  );
}
