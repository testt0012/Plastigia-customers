"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { useEscapeLayer } from "@/lib/escapeStack";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
} as const;

interface ModalProps {
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Extra content rendered in the header, next to the close button. */
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  size?: keyof typeof SIZES;
  /** Stacking order; later/nested dialogs should pass a higher value. */
  zIndex?: number;
  /** Removes padding from the body (for content that manages its own). */
  bare?: boolean;
  /** Content between the header and the scrollable body (e.g. tabs). */
  belowHeader?: React.ReactNode;
}

// Shared dialog shell: bottom sheet on mobile, centered card on desktop.
// Handles Esc (topmost layer only), backdrop click, role="dialog",
// a focus trap, and restoring focus to whatever opened it.
export default function Modal({
  onClose,
  title,
  subtitle,
  headerExtra,
  footer,
  children,
  size = "md",
  zIndex = 1100,
  bare = false,
  belowHeader,
}: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // Only close on a click that both started and ended on the backdrop, so
  // selecting text in an input and releasing outside doesn't dismiss it.
  const downOnBackdrop = useRef(false);

  useEscapeLayer(onClose);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel) {
      const firstInput = panel.querySelector<HTMLElement>(
        "[data-autofocus], input:not([type=hidden]):not([type=file]), textarea"
      );
      // Don't pop the keyboard open on touch devices just because a sheet opened.
      const isTouch = window.matchMedia("(pointer: coarse)").matches;
      (firstInput && !isTouch ? firstInput : panel).focus({ preventScroll: true });
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      style={{ zIndex }}
      onMouseDown={(e) => {
        downOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (downOnBackdrop.current && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`animate-sheet-up flex max-h-[92dvh] w-full ${SIZES[size]} flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl outline-none sm:max-h-[88vh] sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-neutral-200 p-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-neutral-900">
              {title}
            </h2>
            {subtitle && <div className="text-sm text-neutral-500">{subtitle}</div>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {headerExtra}
            <CloseButton onClick={onClose} />
          </div>
        </div>
        {belowHeader}
        <div className={`custom-scroll flex-1 overflow-y-auto ${bare ? "" : "p-4"}`}>{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-neutral-200 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Κλείσιμο"
      className="rounded-full p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
    >
      <X className="h-5 w-5" />
    </button>
  );
}
