import { History, RefreshCw, Download, Rocket, Loader2, Sparkles } from "lucide-react";
import { useT } from "../lib/i18n";
import {
  APP_VERSION,
  CHANGELOG,
  releasesBetween,
  type ChangelogChange,
} from "../lib/changelog";
import { intlLocale } from "../lib/date";
import { useSettingsStore } from "../stores/settingsStore";
import { useUpdateStore } from "../stores/updateStore";
import { Button } from "../components/ui";
import { ChangeList } from "../components/changelog/ChangeList";

export function ChangelogView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const status = useUpdateStore((s) => s.status);
  const updateVersion = useUpdateStore((s) => s.version);
  const updateNotes = useUpdateStore((s) => s.notes);
  const progress = useUpdateStore((s) => s.progress);
  const checkUpdates = useUpdateStore((s) => s.check);
  const installUpdate = useUpdateStore((s) => s.install);

  const updateAvailable = status === "available" && !!updateVersion;
  const updateActive =
    !!updateVersion &&
    (status === "available" || status === "downloading" || status === "installing");
  const updateReleases = updateVersion ? releasesBetween(APP_VERSION, updateVersion) : [];
  const updateChanges: ChangelogChange[] = updateReleases.flatMap((r) => r.changes);

  const formatDate = (date: string): string => {
    const d = new Date(`${date}T00:00:00`);
    if (Number.isNaN(d.getTime())) return date;
    return new Intl.DateTimeFormat(intlLocale(lang), {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-[20px] border border-accent/25 bg-gradient-to-br from-accent/25 via-accent/10 to-transparent text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_20px_44px_-20px_rgb(var(--c-accent)/0.85)] sm:flex">
            <History size={28} />
          </div>
          <div className="min-w-0">
            <h1 className="text-gradient text-4xl font-semibold leading-none tracking-tight sm:text-[42px]">
              {t("changelog.title")}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_6px_rgb(var(--c-accent))]" />
                {t("changelog.currentVersion")} · v{APP_VERSION}
              </span>
              {updateAvailable && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  <Sparkles size={11} />
                  {t("changelog.newVersionAvailable", { version: updateVersion ?? "" })}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">{t("changelog.subtitle")}</p>
          </div>
        </div>
        <Button
          variant="outline"
          icon={
            <RefreshCw
              size={14}
              className={status === "checking" ? "animate-spin" : ""}
            />
          }
          disabled={
            status === "checking" || status === "downloading" || status === "installing"
          }
          onClick={() => void checkUpdates(false)}
        >
          {status === "up-to-date" ? t("update.upToDate") : t("update.check")}
        </Button>
      </div>

      {updateActive && updateVersion && (
        <div className="card relative mb-5 overflow-hidden border-accent/30 p-5">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/15 blur-3xl"
          />
          <div className="relative">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-accent/15 text-accent shadow-[0_0_20px_-6px_rgb(var(--c-accent)/0.8)]">
                <Download size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold tracking-tight">
                  {t("changelog.newVersionAvailable", { version: updateVersion })}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {t("changelog.currentVersion")} · v{APP_VERSION}
                </p>
              </div>
              {status === "downloading" || status === "installing" ? (
                <Button variant="outline" disabled icon={<Loader2 size={14} className="animate-spin" />}>
                  {status === "installing"
                    ? t("update.restarting")
                    : t("update.downloading", { progress })}
                </Button>
              ) : (
                <Button icon={<Rocket size={14} />} onClick={() => void installUpdate()}>
                  {t("update.install")}
                </Button>
              )}
            </div>
            {status === "downloading" && (
              <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.1]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[rgb(var(--c-accent))] to-[rgb(var(--bg-glow-2))] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
            <div className="rounded-[14px] border border-white/[0.07] bg-white/[0.03] p-4">
              <p className="mb-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted/70">
                <Sparkles size={12} className="text-accent" />
                {t("changelog.whatsNew")}
              </p>
              {updateChanges.length > 0 ? (
                <ChangeList changes={updateChanges} lang={lang} />
              ) : updateNotes ? (
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-content/90">
                  {updateNotes}
                </p>
              ) : (
                <p className="text-[13px] text-muted">{t("changelog.noNotes")}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {status === "checking" && (
        <div className="card mb-4 flex items-center gap-3 p-4">
          <Loader2 size={16} className="animate-spin text-accent" />
          <p className="text-xs text-muted">{t("update.checking")}</p>
        </div>
      )}

      <div className="relative mx-auto max-w-4xl">
        <div
          aria-hidden
          className="absolute bottom-6 left-[21px] top-6 hidden w-px bg-gradient-to-b from-accent/50 via-white/[0.08] to-transparent sm:block"
        />
        {CHANGELOG.map((release) => {
          const isCurrent = release.version === APP_VERSION;
          const isAvailable = updateAvailable && release.version === updateVersion;
          return (
            <div key={release.version} className="relative mb-4 sm:pl-14">
              <span
                className={`absolute left-[11px] top-6 z-10 hidden h-[21px] w-[21px] items-center justify-center rounded-full border-4 border-[rgb(var(--c-surface))] sm:flex ${
                  isCurrent
                    ? "bg-accent shadow-[0_0_14px_rgb(var(--c-accent))]"
                    : isAvailable
                      ? "bg-emerald-400 shadow-[0_0_14px_rgb(52_211_153/0.8)]"
                      : "bg-white/20"
                }`}
              />
              <div
                className={`card p-5 transition ${
                  isCurrent
                    ? "border-accent/35 shadow-[0_0_0_1px_rgb(var(--c-accent)/0.12),0_22px_44px_-28px_rgb(var(--c-accent)/0.5)]"
                    : ""
                }`}
              >
                <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] ${
                      isCurrent
                        ? "bg-accent/15 text-accent"
                        : "bg-white/[0.05] text-muted"
                    }`}
                  >
                    <Sparkles size={18} />
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold tracking-tight">
                      v{release.version}
                    </h2>
                    {isCurrent && (
                      <span className="chip border-accent/35 bg-accent/12 text-accent">
                        {t("changelog.currentVersion")}
                      </span>
                    )}
                    {isAvailable && (
                      <span className="chip border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
                        {t("changelog.available")}
                      </span>
                    )}
                  </div>
                  <span className="ml-auto text-[11px] font-medium text-muted/70">
                    {formatDate(release.date)}
                  </span>
                </div>
                <ChangeList changes={release.changes} lang={lang} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
