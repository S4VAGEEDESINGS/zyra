import { useMemo } from "react";
import {
  Activity,
  ArrowRight,
  Crown,
  FolderKanban,
  MessageSquare,
  Paperclip,
  Pencil,
  StickyNote,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { ProjectActivity, ProjectActivityType } from "../../types";
import { useT } from "../../lib/i18n";
import { formatTimeAgo } from "../../lib/date";
import { useCollabStore } from "../../stores/collabStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { Modal } from "../ui";

export function iconForActivity(type: ProjectActivityType): { Icon: typeof Users; color: string } {
  switch (type) {
    case "member_invited":
      return { Icon: UserPlus, color: "#38bdf8" };
    case "member_joined":
      return { Icon: Users, color: "#34d399" };
    case "member_removed":
      return { Icon: X, color: "#f87171" };
    case "member_role":
      return { Icon: Crown, color: "#fbbf24" };
    case "card_added":
      return { Icon: StickyNote, color: "#a78bfa" };
    case "card_updated":
      return { Icon: Pencil, color: "#60a5fa" };
    case "card_deleted":
      return { Icon: Trash2, color: "#f87171" };
    case "card_moved":
      return { Icon: ArrowRight, color: "#22d3ee" };
    case "chat_note":
      return { Icon: MessageSquare, color: "#fbbf24" };
    case "file_shared":
      return { Icon: Paperclip, color: "#f472b6" };
    default:
      return { Icon: FolderKanban, color: "#a78bfa" };
  }
}

function useDescribeActivity() {
  const t = useT();
  return (a: ProjectActivity, projectName: string): string => {
    const actor = a.actorName.trim() || a.actorEmail.split("@")[0] || t("projects.you");
    const target = a.target ?? "";
    switch (a.type) {
      case "member_invited":
        return t("projects.actInvited", { name: actor, target, project: projectName });
      case "member_joined":
        return t("projects.actJoined", { name: actor, project: projectName });
      case "member_removed":
        return t("projects.actRemoved", { name: actor, target, project: projectName });
      case "member_role": {
        const detail =
          a.detail === "editor"
            ? t("projects.roleEditor")
            : a.detail === "viewer"
              ? t("projects.roleViewer")
              : a.detail === "owner"
                ? t("projects.owner")
                : (a.detail ?? "");
        return t("projects.actRole", { name: actor, target, detail, project: projectName });
      }
      case "card_added":
        return t("projects.actCardAdded", { name: actor, target, project: projectName });
      case "card_updated":
        return t("projects.actCardUpdated", { name: actor, target, project: projectName });
      case "card_deleted":
        return t("projects.actCardDeleted", { name: actor, target, project: projectName });
      case "card_moved": {
        const detail =
          a.detail === "ideas"
            ? t("projects.boardIdeas")
            : a.detail === "todo"
              ? t("projects.boardTodo")
              : a.detail === "doing"
                ? t("projects.boardDoing")
                : a.detail === "done"
                  ? t("projects.boardDone")
                  : (a.detail ?? "");
        return t("projects.actCardMoved", { name: actor, target, detail, project: projectName });
      }
      case "chat_note": {
        const trimmed = target.length > 70 ? `${target.slice(0, 70)}…` : target;
        return t("projects.actChatNote", {
          name: actor,
          project: projectName,
          target: trimmed ? `: “${trimmed}”` : "",
        });
      }
      case "file_shared":
        return t("projects.actFileShared", { name: actor, target, project: projectName });
      default:
        return t("projects.actProjectUpdated", { name: actor, project: projectName });
    }
  };
}

export function ProjectActivityModal({
  open,
  projectId,
  onClose,
}: {
  open: boolean;
  projectId: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const describeActivity = useDescribeActivity();
  const doc = useCollabStore((s) =>
    projectId ? s.docs.find((d) => d.id === projectId) ?? null : null,
  );

  const events = useMemo(
    () =>
      [...(doc?.activity ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [doc?.activity],
  );

  if (!projectId) return null;
  const name = doc?.name ?? t("projects.activityTitle");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${t("projects.activityButton")} · ${name}`}
      widthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-[16px] border border-white/[0.07] bg-gradient-to-br from-accent/[0.14] via-white/[0.03] to-transparent p-4">
          <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-accent/20 blur-2xl" />
          <div className="relative flex flex-wrap items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-accent/15 text-accent">
              <Activity size={21} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold tracking-tight">{name}</p>
              <p className="mt-0.5 text-[11px] text-muted">{t("projects.activitySubtitle")}</p>
            </div>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium tabular-nums text-muted">
              {events.length}
            </span>
          </div>
        </div>

        {events.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[16px] border border-white/[0.07] bg-black/[0.16] px-4 py-10 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-[14px] border border-white/[0.09] bg-white/[0.05] text-muted">
              <Activity size={20} />
            </span>
            <p className="text-sm font-medium">{t("projects.activityEmpty")}</p>
          </div>
        ) : (
          <div className="max-h-[55vh] overflow-y-auto rounded-[16px] border border-white/[0.07] bg-black/[0.16] p-2">
            <div className="space-y-0.5">
              {events.map((a) => {
                const { Icon, color } = iconForActivity(a.type);
                return (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 rounded-[12px] px-2.5 py-2.5 transition hover:bg-white/[0.04]"
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `${color}1f`, color }}
                    >
                      <Icon size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs leading-snug text-content/90">
                        {describeActivity(a, name)}
                      </p>
                      <p className="mt-1 text-[10px] text-muted/75">
                        {formatTimeAgo(a.createdAt, lang)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
