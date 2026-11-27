import { create } from "zustand";

export type ToastKind = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  action?: ToastAction;
  duration: number;
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">) => number;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (t) => {
    const id = nextId++;
    // Keep at most 3 on screen so a burst of failures doesn't bury the UI.
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

// Imperative helpers so store actions and event handlers (outside React
// render) can fire toasts without needing a hook.
function show(kind: ToastKind, message: string, opts?: { action?: ToastAction; duration?: number }) {
  return useToastStore.getState().push({
    kind,
    message,
    action: opts?.action,
    duration: opts?.duration ?? (kind === "error" ? 6000 : 3000),
  });
}

export const toast = {
  success: (message: string, opts?: { action?: ToastAction; duration?: number }) =>
    show("success", message, opts),
  error: (message: string, opts?: { action?: ToastAction; duration?: number }) =>
    show("error", message, opts),
  info: (message: string, opts?: { action?: ToastAction; duration?: number }) =>
    show("info", message, opts),
  dismiss: (id: number) => useToastStore.getState().dismiss(id),
};
