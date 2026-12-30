import { Check, AlertCircle } from "lucide-react";
import { useAppStore } from "../store/useAppStore";

export function ToastViewport() {
  const toast = useAppStore((state) => state.toast);
  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.tone}`} role="status" key={toast.id}>
      {toast.tone === "error" ? (
        <AlertCircle size={15} />
      ) : (
        <Check size={15} />
      )}
      <span>{toast.message}</span>
    </div>
  );
}
