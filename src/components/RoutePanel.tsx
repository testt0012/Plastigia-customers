"use client";

import { useMemo, useState } from "react";
import {
  ExternalLink,
  LoaderCircle,
  LocateFixed,
  MapPinOff,
  Navigation,
  Route,
  Shuffle,
  X,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import {
  MAX_ROUTE_STOPS,
  formatDistance,
  formatDuration,
  googleMapsRouteLinks,
  hasCoords,
  planRoute,
} from "@/lib/route";
import { STATUS_STYLES } from "@/lib/types";
import type { Store } from "@/lib/types";
import { toast } from "@/lib/toast";
import { useEscapeLayer } from "@/lib/escapeStack";
import Modal, { CloseButton } from "./Modal";

type StartMode = "location" | "auto";

function getLocation(): Promise<[number, number]> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve([pos.coords.latitude, pos.coords.longitude]),
      reject,
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

function StopBadge({ n, tone = "dark" }: { n: React.ReactNode; tone?: "dark" | "blue" | "muted" }) {
  const cls =
    tone === "blue"
      ? "bg-blue-600 text-white"
      : tone === "muted"
        ? "bg-neutral-200 text-neutral-600"
        : "bg-neutral-900 text-white";
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${cls}`}
    >
      {n}
    </span>
  );
}

function RemoveButton({ onClick, name }: { onClick: () => void; name: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Αφαίρεση ${name} από τη διαδρομή`}
      className="rounded p-1 text-neutral-300 hover:bg-neutral-100 hover:text-red-600"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

function RouteContent() {
  const stores = useAppStore((s) => s.stores);
  const routeStopIds = useAppStore((s) => s.routeStopIds);
  const routePlan = useAppStore((s) => s.routePlan);
  const toggleRouteStop = useAppStore((s) => s.toggleRouteStop);
  const setRoutePlan = useAppStore((s) => s.setRoutePlan);

  const [startMode, setStartMode] = useState<StartMode>("location");
  const [roundtrip, setRoundtrip] = useState(false);
  const [computing, setComputing] = useState(false);

  const storesById = useMemo(() => new Map(stores.map((s) => [s.id, s])), [stores]);
  const selected = routeStopIds.map((id) => storesById.get(id)).filter((s): s is Store => !!s);
  const routable = selected.filter(hasCoords);
  const unroutable = selected.filter((s) => !hasCoords(s));

  const minStops = startMode === "location" ? 1 : 2;
  const canCompute = routable.length >= minStops && !computing;

  async function compute() {
    setComputing(true);
    try {
      let origin: [number, number] | null = null;
      if (startMode === "location") {
        try {
          origin = await getLocation();
        } catch {
          if (routable.length < 2) {
            toast.error("Δεν βρέθηκε η τοποθεσία σας. Επιτρέψτε την πρόσβαση ή προσθέστε κι άλλη στάση.");
            return;
          }
          toast.info("Δεν βρέθηκε η τοποθεσία σας — η αφετηρία επιλέχθηκε αυτόματα.");
        }
      }
      const plan = await planRoute(routable, origin, roundtrip);
      if (plan.estimated) {
        toast.info("Η υπηρεσία δρομολόγησης δεν απάντησε — εμφανίζεται εκτίμηση σε ευθεία γραμμή.");
      }
      setRoutePlan(plan);
    } catch {
      toast.error("Ο υπολογισμός της διαδρομής απέτυχε.");
    } finally {
      setComputing(false);
    }
  }

  const changeOption = (fn: () => void) => {
    fn();
    setRoutePlan(null);
  };

  if (selected.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <Route className="h-10 w-10 text-neutral-300" aria-hidden />
        <p className="text-sm text-neutral-600">
          Πατήστε καταστήματα στη λίστα ή στον χάρτη για να τα προσθέσετε ως στάσεις.
        </p>
        <p className="text-xs text-neutral-400">
          Μέχρι {MAX_ROUTE_STOPS} στάσεις. Η σειρά υπολογίζεται αυτόματα.
        </p>
      </div>
    );
  }

  const ordered = routePlan
    ? routePlan.storeIds.map((id) => storesById.get(id)).filter((s): s is Store => !!s)
    : null;
  const links = routePlan ? googleMapsRouteLinks(routePlan, storesById) : [];
  // Leg index for stop i: with an origin, leg 0 is origin→stop 1.
  const legBefore = (i: number) =>
    routePlan ? routePlan.legs[routePlan.origin ? i : i - 1] : undefined;

  return (
    <div className="flex flex-col gap-5">
      {/* Options */}
      <div className="flex flex-col gap-3">
        <div>
          <span className="mb-2 block text-xs font-medium uppercase tracking-wide text-neutral-400">
            Αφετηρία
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1" role="radiogroup">
            {(
              [
                ["location", "Η τοποθεσία μου", LocateFixed],
                ["auto", "Αυτόματα", Shuffle],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={startMode === key}
                onClick={() => changeOption(() => setStartMode(key))}
                className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition ${
                  startMode === key ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input
            type="checkbox"
            checked={roundtrip}
            onChange={(e) => changeOption(() => setRoundtrip(e.target.checked))}
            className="h-4 w-4 accent-red-600"
          />
          Επιστροφή στην αφετηρία
        </label>
      </div>

      {unroutable.length > 0 && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
          <p className="flex items-center gap-1.5 font-medium">
            <MapPinOff className="h-3.5 w-3.5" aria-hidden />
            {unroutable.length} χωρίς τοποθεσία — δεν μπαίνουν στη διαδρομή:
          </p>
          <p className="mt-0.5">{unroutable.map((s) => s.name).join(", ")}</p>
        </div>
      )}

      {/* Result summary */}
      {routePlan && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-bold tabular-nums text-neutral-900">
              {formatDistance(routePlan.distance)}
            </span>
            <span className="text-sm text-neutral-600">≈ {formatDuration(routePlan.duration)} οδήγηση</span>
          </div>
          {routePlan.estimated && (
            <p className="mt-1 text-xs text-amber-700">Εκτίμηση σε ευθεία γραμμή — όχι πραγματικοί δρόμοι.</p>
          )}
          <div className="mt-3 flex flex-col gap-1.5">
            {links.map((l, i) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-700"
              >
                <Navigation className="h-4 w-4" aria-hidden />
                {links.length === 1
                  ? "Πλοήγηση στο Google Maps"
                  : `Τμήμα ${i + 1}: στάσεις ${l.from}–${l.to}`}
                <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden />
              </a>
            ))}
          </div>
          {links.length > 1 && (
            <p className="mt-1.5 text-xs text-neutral-500">
              Το Google Maps δέχεται έως 10 στάσεις ανά πλοήγηση, γι&apos; αυτό η διαδρομή χωρίστηκε σε
              τμήματα.
            </p>
          )}
        </div>
      )}

      {/* Stops */}
      <div>
        <span className="mb-2 block text-xs font-medium uppercase tracking-wide text-neutral-400">
          {ordered ? "Σειρά επισκέψεων" : `Στάσεις (${routable.length})`}
        </span>
        <ol className="flex flex-col">
          {ordered && routePlan?.origin && (
            <li className="flex items-center gap-2.5 py-1.5 text-sm">
              <StopBadge n={<LocateFixed className="h-3.5 w-3.5" />} tone="blue" />
              <span className="font-medium text-neutral-700">Η τοποθεσία μου</span>
            </li>
          )}
          {(ordered ?? routable).map((s, i) => {
            const leg = legBefore(i);
            return (
              <li key={s.id} className="flex flex-col">
                {leg && (
                  <span className="ml-3 border-l-2 border-dashed border-neutral-200 py-0.5 pl-4 text-[11px] tabular-nums text-neutral-400">
                    {formatDistance(leg.distance)} · {formatDuration(leg.duration)}
                  </span>
                )}
                <div className="flex items-center gap-2.5 py-1.5 text-sm">
                  <StopBadge n={ordered ? i + 1 : "•"} tone={ordered ? "dark" : "muted"} />
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${STATUS_STYLES[s.status].dot}`}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-neutral-900">{s.name}</span>
                    <span className="block truncate text-xs text-neutral-500">
                      {s.address ? `${s.address} · ` : ""}
                      {s.city}
                    </span>
                  </span>
                  <RemoveButton name={s.name} onClick={() => toggleRouteStop(s.id)} />
                </div>
              </li>
            );
          })}
          {ordered && routePlan?.roundtrip && (
            <li className="flex flex-col">
              {routePlan.legs.at(-1) && (
                <span className="ml-3 border-l-2 border-dashed border-neutral-200 py-0.5 pl-4 text-[11px] tabular-nums text-neutral-400">
                  {formatDistance(routePlan.legs.at(-1)!.distance)} ·{" "}
                  {formatDuration(routePlan.legs.at(-1)!.duration)}
                </span>
              )}
              <div className="flex items-center gap-2.5 py-1.5 text-sm text-neutral-500">
                <StopBadge n="↩" tone="muted" />
                Επιστροφή στην αφετηρία
              </div>
            </li>
          )}
        </ol>
      </div>

      {!routePlan && (
        <button
          type="button"
          onClick={compute}
          disabled={!canCompute}
          className="flex items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {computing ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Route className="h-4 w-4" aria-hidden />
          )}
          {computing
            ? "Υπολογισμός…"
            : routable.length < minStops
              ? `Επιλέξτε τουλάχιστον ${minStops === 1 ? "1 στάση" : "2 στάσεις"}`
              : "Υπολογισμός βέλτιστης διαδρομής"}
        </button>
      )}
    </div>
  );
}

export default function RoutePanel({
  variant,
  onCloseSheet,
}: {
  variant: "side" | "sheet";
  /** Sheet only: hide the sheet but stay in route mode (to look at the map). */
  onCloseSheet?: () => void;
}) {
  const setRouteMode = useAppStore((s) => s.setRouteMode);
  const setRouteStops = useAppStore((s) => s.setRouteStops);
  const count = useAppStore((s) => s.routeStopIds.length);
  const exit = () => setRouteMode(false);

  useEscapeLayer(exit, variant === "side");

  const subtitle = count === 0 ? "Καμία στάση ακόμα" : `${count} ${count === 1 ? "στάση" : "στάσεις"}`;
  const footer = (
    <>
      {count > 0 && (
        <button
          type="button"
          onClick={() => setRouteStops([])}
          className="mr-auto rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
        >
          Καθαρισμός στάσεων
        </button>
      )}
      <button
        type="button"
        onClick={exit}
        className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
      >
        Τέλος
      </button>
    </>
  );

  if (variant === "sheet") {
    return (
      <Modal onClose={onCloseSheet ?? exit} title="Διαδρομή" subtitle={subtitle} footer={footer} zIndex={1000}>
        <RouteContent />
      </Modal>
    );
  }

  return (
    <aside
      aria-label="Σχεδιασμός διαδρομής"
      className="animate-panel-in flex h-full w-[400px] shrink-0 flex-col border-l border-neutral-200 bg-white lg:w-[440px]"
    >
      <div className="flex items-start justify-between gap-2 border-b border-neutral-200 p-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold text-neutral-900">
            <Route className="h-5 w-5 text-red-600" aria-hidden />
            Διαδρομή
          </h2>
          <p className="text-sm text-neutral-500">{subtitle}</p>
        </div>
        <CloseButton onClick={exit} />
      </div>
      <div className="custom-scroll flex-1 overflow-y-auto p-4">
        <RouteContent />
      </div>
      <div className="flex justify-end gap-2 border-t border-neutral-200 p-3">{footer}</div>
    </aside>
  );
}
