import { Download, Rocket, Loader2, X, Sparkles, ChevronRight } from "lucide-react";
import { useT } from "../lib/i18n";
import { APP_VERSION, releasesBetween } from "../lib/changelog";
import { useUpdateStore } from "../stores/updateStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { CHANGE_META } from "./changelog/ChangeList";
import { Button } from "./ui";

export function UpdateBanner() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const setView = useUiStore((s) => s.setView);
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

  const releases = version ? releasesBetween(APP_VERSION, version) : [];
  const changes = releases.flatMap((r) => r.changes);
  const preview = changes.slice(0, 4);
  const remaining = changes.length - preview.length;

  return (
    <div className="glass-strong fixed bottom-5 left-5 z-[65] w-[360px] animate-scale-in overflow-hidden p-4">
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
          {status === "available" && preview.length === 0 && notes && (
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
        <div className="mt-2.5 rounded-[12px] border border-white/[0.07] bg-white/[0.035] p-2.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/70">
            <Sparkles size={11} className="text-accent" />
            {t("changelog.whatsNew")}
          </p>
          {preview.length > 0 ? (
            <ul className="space-y-1">
              {preview.map((change, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span
                    className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: CHANGE_META[change.kind].color }}
                  />
                  <span className="min-w-0 flex-1 text-[11px] leading-snug text-content/85">
                    {change.text[lang]}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] leading-relaxed text-muted">
              {t("changelog.noNotes")}
            </p>
          )}
          {remaining > 0 && (
            <p className="mt-1 pl-3 text-[10px] text-muted/70">
              +{remaining} {t("changelog.more")}
            </p>
          )}
          <button
            type="button"
            onClick={() => setView("changelog")}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
          >
            {t("changelog.viewAll")}
            <ChevronRight size={12} />
          </button>
        </div>
      )}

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
