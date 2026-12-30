import { useEffect, useState } from "react";
import { Sparkles, History } from "lucide-react";
import { repo } from "../lib/repo";
import {
  APP_VERSION,
  releaseFor,
  releasesBetween,
  type ChangelogRelease,
} from "../lib/changelog";
import { intlLocale } from "../lib/date";
import { useT } from "../lib/i18n";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { Button, Modal } from "./ui";
import { ChangeList } from "./changelog/ChangeList";

export function WhatsNewModal() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const setView = useUiStore((s) => s.setView);
  const [releases, setReleases] = useState<ChangelogRelease[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const seen = await repo.getMeta("changelog:seenVersion");
        if (seen === APP_VERSION) return;
        let list: ChangelogRelease[] = [];
        if (seen) {
          list = releasesBetween(seen, APP_VERSION);
        } else {
          const current = releaseFor(APP_VERSION);
          list = current ? [current] : [];
        }
        await repo.setMeta("changelog:seenVersion", APP_VERSION);
        if (!cancelled && list.length > 0) setReleases(list);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!releases || releases.length === 0) return null;

  const close = () => setReleases(null);
  const openHistory = () => {
    close();
    setView("changelog");
  };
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
    <Modal
      open
      onClose={close}
      title={t("changelog.whatsNewTitle", { version: APP_VERSION })}
      widthClass="max-w-lg"
      footer={
        <>
          <Button variant="ghost" icon={<History size={14} />} onClick={openHistory}>
            {t("changelog.viewHistory")}
          </Button>
          <Button onClick={close}>{t("changelog.gotIt")}</Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-[14px] border border-accent/25 bg-accent/[0.07] p-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-accent/15 text-accent">
            <Sparkles size={17} />
          </span>
          <p className="text-xs leading-relaxed text-muted">
            {t("changelog.whatsNewHint")}
          </p>
        </div>
        {releases.map((release, idx) => (
          <div
            key={release.version}
            className={idx > 0 ? "border-t border-white/[0.07] pt-5" : ""}
          >
            <div className="mb-2.5 flex items-center gap-2">
              <span className="rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                v{release.version}
              </span>
              <span className="text-[11px] text-muted/70">
                {formatDate(release.date)}
              </span>
            </div>
            <ChangeList changes={release.changes} lang={lang} />
          </div>
        ))}
      </div>
    </Modal>
  );
}
