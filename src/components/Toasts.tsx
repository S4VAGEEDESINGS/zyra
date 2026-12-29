import { CheckCircle2, Info, XCircle, X } from "lucide-react";
import { useUiStore } from "../stores/uiStore";

export function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[70] flex w-80 flex-col gap-2">
      {toasts.map((toast) => {
        const Icon =
          toast.kind === "success" ? CheckCircle2 : toast.kind === "error" ? XCircle : Info;
        const color =
          toast.kind === "success"
            ? "text-emerald-400"
            : toast.kind === "error"
              ? "text-red-400"
              : "text-sky-400";
        const border =
          toast.kind === "success"
            ? "border-l-emerald-400"
            : toast.kind === "error"
              ? "border-l-red-400"
              : "border-l-sky-400";
        return (
          <div
            key={toast.id}
            className={`glass pointer-events-auto flex animate-fade-in items-start gap-2.5 border-l-2 p-3 text-sm shadow-2xl ${border}`}
          >
            <Icon size={17} className={`mt-0.5 shrink-0 ${color}`} />
            <p className="flex-1 leading-snug">{toast.message}</p>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="shrink-0 rounded-md border border-white/[0.14] bg-white/[0.08] px-2 py-0.5 text-xs font-medium text-content transition hover:bg-white/[0.15]"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="text-muted transition hover:text-content"
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
