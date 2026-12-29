import { Download, Rocket, Loader2, X } from "lucide-react";
import { useT } from "../lib/i18n";
import { useUpdateStore } from "../stores/updateStore";
import { Button } from "./ui";

export function UpdateBanner() {
  const t = useT();
  const status = useUpdateStore((s) => s.status);
  const version = useUpdateStore((s) => s.version);
  const notes = useUpdateStore((s) => s.notes);
  const progress = useUpdateStore((s) => s.progress);
  const dismissed = useUpdateStore((s) => s.dismissed);
  const install = useUpdateStore((s) => s.install);
  const dismiss = useUpdateStore((s) => s.dismiss);

  const visible =
    !dismissed &&
    (status === "available" || status === "downloading" || status === "installing");
  if (!visible) return null;

  return (
    <div className="glass-strong fixed bottom-5 left-5 z-[65] w-[330px] animate-scale-in overflow-hidden p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-accent/15 text-accent shadow-[0_0_18px_-6px_rgb(var(--c-accent)/0.8)]">
          {status === "available" ? (
            <Download size={18} />
          ) : status === "installing" ? (
            <Rocket size={18} />
          ) : (
            <Loader2 size={18} className="animate-spin" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold tracking-tight">
            {status === "available"
              ? t("update.available", { version: version ?? "" })
              : status === "installing"
                ? t("update.restarting")
                : t("update.downloading", { progress })}
          </p>
          {status === "available" && notes && (
            <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[11px] leading-relaxed text-muted">
              {notes}
            </p>
          )}
          {status === "downloading" && (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[rgb(var(--c-accent))] to-[rgb(var(--bg-glow-2))] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
        {status === "available" && (
          <button
            type="button"
            aria-label={t("update.later")}
            title={t("update.later")}
            onClick={dismiss}
            className="icon-btn h-7 w-7 shrink-0"
          >
            <X size={14} />
          </button>
        )}
      </div>
      {status === "available" && (
        <div className="mt-3 flex items-center gap-2">
          <Button
            className="flex-1 !py-1.5 text-xs"
            icon={<Download size={13} />}
            onClick={() => void install()}
          >
            {t("update.install")}
          </Button>
          <Button variant="ghost" className="!py-1.5 text-xs" onClick={dismiss}>
            {t("update.later")}
          </Button>
        </div>
      )}
    </div>
  );
}
