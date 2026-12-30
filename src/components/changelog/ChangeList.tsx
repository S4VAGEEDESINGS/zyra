import { Sparkles, TrendingUp, Bug, type LucideIcon } from "lucide-react";
import type { Language } from "../../types";
import type { ChangeKind, ChangelogChange } from "../../lib/changelog";
import { useT, type TKey } from "../../lib/i18n";

export const CHANGE_META: Record<
  ChangeKind,
  { icon: LucideIcon; color: string; bg: string; labelKey: TKey }
> = {
  new: {
    icon: Sparkles,
    color: "#34d399",
    bg: "rgba(52,211,153,0.12)",
    labelKey: "changelog.kindNew",
  },
  improved: {
    icon: TrendingUp,
    color: "#60a5fa",
    bg: "rgba(96,165,250,0.12)",
    labelKey: "changelog.kindImproved",
  },
  fixed: {
    icon: Bug,
    color: "#fbbf24",
    bg: "rgba(251,191,36,0.12)",
    labelKey: "changelog.kindFixed",
  },
};

export function ChangeList({
  changes,
  lang,
  compact = false,
  max,
}: {
  changes: ChangelogChange[];
  lang: Language;
  compact?: boolean;
  max?: number;
}) {
  const t = useT();
  const list = max ? changes.slice(0, max) : changes;
  return (
    <ul className={compact ? "space-y-1.5" : "space-y-2.5"}>
      {list.map((change, idx) => {
        const meta = CHANGE_META[change.kind];
        const Icon = meta.icon;
        if (compact) {
          return (
            <li key={idx} className="flex items-start gap-2">
              <span
                className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              <span className="min-w-0 flex-1 text-[11px] leading-snug text-content/85">
                {change.text[lang]}
              </span>
            </li>
          );
        }
        return (
          <li key={idx} className="flex items-start gap-2.5">
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[7px]"
              style={{ backgroundColor: meta.bg, color: meta.color }}
            >
              <Icon size={12} />
            </span>
            <div className="min-w-0 flex-1">
              <span
                className="mr-1.5 inline-block rounded-full px-1.5 py-0.5 align-middle text-[9px] font-semibold uppercase tracking-wide"
                style={{ backgroundColor: meta.bg, color: meta.color }}
              >
                {t(meta.labelKey)}
              </span>
              <span className="text-[13px] leading-relaxed text-content/90">
                {change.text[lang]}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
