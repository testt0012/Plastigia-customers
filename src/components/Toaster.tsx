"use client";

import { useEffect } from "react";
import { CircleCheck, Info, TriangleExclamationPoint, X } from "lucide-react";
import { useToastStore, type Toast } from "@/lib/toast";

const KIND_STYLES = {
  success: { icon: CircleCheck, iconClass: "text-green-400" },
  error: { icon: TriangleExclamationPoint, iconClass: "text-red-400" },
  info: { icon: Info, iconClass: "text-sky-300" },
} as const;

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const { icon: Icon, iconClass } = KIND_STYLES[toast.kind];

  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, dismiss]);

  return (
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      className="animate-toast-in pointer-events-auto flex w-full items-center gap-3 rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg sm:w-auto sm:min-w-[320px] sm:max-w-md"
    >
      <Icon className={`h-5 w-5 shrink-0 ${iconClass}`} aria-hidden />
      <span className="flex-1">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action!.onClick();
            dismiss(toast.id);
          }}
          className="shrink-0 rounded-md px-2 py-1 font-semibold text-red-300 hover:bg-white/10"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => dismiss(toast.id)}
        aria-label="Απόκρυψη ειδοποίησης"
        className="shrink-0 rounded-md p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function Toaster() {
  const toasts = useToastStore((s) => s.toasts);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+4.5rem)] z-[2000] flex flex-col items-center gap-2 sm:bottom-6"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
