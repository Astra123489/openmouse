import { useEffect, useRef } from "react";
import { useToast } from "nori-ui";
import { useAppStore } from "../store/useAppStore";

/**
 * Bridges the store's single `notify()` toast into Nori UI's ToastProvider.
 * The provider (mounted in main.tsx) owns the viewport, stacking and auto-dismiss.
 */
export function ToastViewport() {
  const toast = useAppStore((state) => state.toast);
  const { toast: pushToast } = useToast();
  const lastId = useRef<number | null>(null);

  useEffect(() => {
    if (!toast || lastId.current === toast.id) return;
    lastId.current = toast.id;
    pushToast({
      title: toast.message,
      tone: toast.tone === "error" ? "danger" : "accent",
      duration: 2600,
    });
  }, [toast, pushToast]);

  return null;
}
