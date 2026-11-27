import { useEffect, useRef } from "react";

// A single global Escape-key handler that only notifies the most recently
// opened layer (modal, side panel, dropdown). Without this, pressing Esc
// with e.g. the stats modal open on top of the store panel would close
// both at once.
const stack: { current: () => void }[] = [];
let listening = false;

function onKeyDown(e: KeyboardEvent) {
  if (e.key !== "Escape" || stack.length === 0) return;
  e.preventDefault();
  stack[stack.length - 1].current();
}

export function useEscapeLayer(onEscape: () => void, enabled = true) {
  const handlerRef = useRef(onEscape);
  handlerRef.current = onEscape;

  useEffect(() => {
    if (!enabled) return;
    const entry = { current: () => handlerRef.current() };
    stack.push(entry);
    if (!listening) {
      window.addEventListener("keydown", onKeyDown);
      listening = true;
    }
    return () => {
      const i = stack.indexOf(entry);
      if (i !== -1) stack.splice(i, 1);
    };
  }, [enabled]);
}
