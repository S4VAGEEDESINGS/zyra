import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  FolderKanban,
  Pencil,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Users,
  UserPlus,
  Crown,
  Eye,
  Lock,
  MailPlus,
  StickyNote,
  CheckCircle2,
  X,
  ChevronDown,
  MessageSquare,
  Activity,
  Paperclip,
} from "lucide-react";
import type {
  Note,
  Project,
  ProjectActivity,
  ProjectActivityType,
  ProjectCard,
  ProjectColumn,
  SharedProjectDoc,
} from "../types";
import { useT } from "../lib/i18n";
import { formatTimeAgo, nowISO } from "../lib/date";
import { useSettingsStore } from "../stores/settingsStore";
import {
  useProjectStore,
  createProject,
  updateProject,
  PROJECT_COLORS,
} from "../stores/projectStore";
import {
  useProjectCardStore,
  createProjectCard,
  updateProjectCard,
  moveProjectCard,
  reorderCards,
  newProjectCard,
  CARD_COLORS,
} from "../stores/projectCardStore";
import { useNoteStore } from "../stores/noteStore";
import { useCollabStore } from "../stores/collabStore";
import { useAuthStore } from "../stores/authStore";
import { useUiStore } from "../stores/uiStore";
import { ProjectBoard, type CardDraft } from "../components/project/ProjectBoard";
import { ShareModal } from "../components/project/ShareModal";
import { ProjectChatModal } from "../components/project/ProjectChatModal";
import {
  Button,
  ColorPicker,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  PageHeader,
} from "../components/ui";

function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h1|h2|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function draftFromNote(note: Note, untitled: string): CardDraft {
  return {
    kind: "note",
    title: note.title.trim() || untitled,
    content: htmlToText(note.content).slice(0, 4000),
    color: CARD_COLORS[(note.title.length + note.content.length) % CARD_COLORS.length],
  };
}

function iconForActivity(type: ProjectActivityType): { Icon: typeof Users; color: string } {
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

function memberRole(
  doc: SharedProjectDoc,
  userId: string | undefined,
  email: string | undefined,
): "owner" | "editor" | "viewer" | null {
  if (userId && doc.ownerId === userId) return "owner";
  if (!email) return null;
  const found = doc.members.find(
    (m) => m.email.toLowerCase() === email.toLowerCase() && m.status === "accepted",
  );
  return found ? found.role : null;
}

export function ProjectsView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const session = useAuthStore((s) => s.session);
  const projects = useProjectStore((s) => s.items);
  const localCards = useProjectCardStore((s) => s.items);
  const docs = useCollabStore((s) => s.docs);
  const toast = useUiStore((s) => s.toast);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [chatProjectId, setChatProjectId] = useState<string | null>(null);
  const [feedExpanded, setFeedExpanded] = useState(false);

  useEffect(() => {
    void useCollabStore.getState().load();
    const onFocus = () => {
      if (session) void useCollabStore.getState().load();
    };
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(() => {
      if (session && document.visibilityState === "visible") {
        void useCollabStore.getState().load();
      }
    }, 6000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [session?.userId, session]);

  const email = session?.email.toLowerCase() ?? "";

  const pendingInvites = useMemo(
    () =>
      session
        ? docs.filter(
            (d) =>
              d.ownerId !== session.userId &&
              d.members.some(
                (m) => m.email.toLowerCase() === email && m.status === "pending",
              ),
          )
        : [],
    [docs, session, email],
  );

  const sharedWithMe = useMemo(
    () =>
      session
        ? docs.filter(
            (d) =>
              d.ownerId !== session.userId &&
              d.members.some(
                (m) => m.email.toLowerCase() === email && m.status === "accepted",
              ),
          )
        : [],
    [docs, session, email],
  );

  const ownedDocs = useMemo(
    () => new Map(docs.filter((d) => session && d.ownerId === session.userId).map((d) => [d.id, d])),
    [docs, session],
  );

  const feedDocs = useMemo(
    () =>
      docs.filter(
        (d) =>
          !!session &&
          (d.ownerId === session.userId ||
            d.members.some(
              (m) => m.email.toLowerCase() === email && m.status === "accepted",
            )),
      ),
    [docs, session, email],
  );

  const feed = useMemo(
    () =>
      feedDocs
        .flatMap((doc) => (doc.activity ?? []).map((a) => ({ a, doc })))
        .sort((x, y) => y.a.createdAt.localeCompare(x.a.createdAt)),
    [feedDocs],
  );

  const activeOwn = projects.find((p) => p.id === activeId) ?? null;
  const activeDoc = activeId ? docs.find((d) => d.id === activeId) ?? null : null;

  useEffect(() => {
    if (!activeId) return;
    const stillExists =
      projects.some((p) => p.id === activeId) ||
      sharedWithMe.some((d) => d.id === activeId);
    if (!stillExists) setActiveId(null);
  }, [activeId, projects, sharedWithMe]);

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const handleSavedProject = (saved: Project) => {
    const doc = ownedDocs.get(saved.id);
    if (doc) {
      void useCollabStore
        .getState()
        .syncOwned(saved, doc.cards)
        .catch((err) => console.warn("sync owned failed", err));
    }
  };

  const deleteProject = async (project: Project) => {
    const doc = ownedDocs.get(project.id);
    try {
      if (doc) await useCollabStore.getState().removeSharedDoc(project.id);
    } catch (err) {
      console.warn("remove shared doc failed", err);
    }
    const cards = useProjectCardStore.getState().items.filter((c) => c.projectId === project.id);
    for (const card of cards) await useProjectCardStore.getState().remove(card.id);
    await useProjectStore.getState().remove(project.id);
    if (activeId === project.id) setActiveId(null);
  };

  /* ------------------------------- Workspace ------------------------------- */

  if (activeId && (activeOwn || activeDoc)) {
    return (
      <>
        <ProjectWorkspace
          key={activeId}
          project={activeOwn}
          doc={activeDoc}
          onBack={() => setActiveId(null)}
          onOpenChat={() => setChatProjectId(activeId)}
        />
        <ProjectChatModal
          open={chatProjectId !== null}
          projectId={chatProjectId}
          onClose={() => setChatProjectId(null)}
        />
      </>
    );
  }

  const cardsCountFor = (projectId: string) => {
    const doc = ownedDocs.get(projectId);
    if (doc) return doc.cards.length;
    return localCards.filter((c) => c.projectId === projectId).length;
  };

  const describeActivity = (a: ProjectActivity, projectName: string): string => {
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

  const feedPreview = feedExpanded ? feed.slice(0, 40) : feed.slice(0, 5);

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<FolderKanban size={20} />}
        title={t("projects.title")}
        subtitle={t("projects.subtitle")}
        actions={
          <Button icon={<Plus size={16} />} onClick={openNew}>
            {t("projects.newProject")}
          </Button>
        }
      />

      {feedDocs.length > 0 && (
        <div className="card mb-6 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.07] bg-gradient-to-r from-accent/[0.09] via-transparent to-transparent px-4 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Activity size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold tracking-tight">
                {t("projects.activityTitle")}
              </h2>
              <p className="mt-0.5 truncate text-[11px] text-muted">
                {t("projects.activitySubtitle")}
              </p>
            </div>
            {feed.length > 0 && (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-muted">
                {feed.length}
              </span>
            )}
          </div>
          {feed.length === 0 ? (
            <p className="px-4 py-5 text-xs text-muted">{t("projects.activityEmpty")}</p>
          ) : (
            <div>
              <div className="divide-y divide-white/[0.05]">
                {feedPreview.map(({ a, doc }) => {
                  const { Icon, color } = iconForActivity(a.type);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setActiveId(doc.id);
                        if (a.type === "chat_note" || a.type === "file_shared") {
                          setChatProjectId(doc.id);
                        }
                      }}
                      className="group flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-white/[0.04]"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={{ backgroundColor: `${color}1f`, color }}
                      >
                        <Icon size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block text-xs leading-snug text-content/90">
                          {describeActivity(a, doc.name)}
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-[10px] text-muted/75">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: doc.color }}
                          />
                          <span className="truncate">{doc.name}</span>
                          <span>·</span>
                          <span className="shrink-0">{formatTimeAgo(a.createdAt, lang)}</span>
                        </span>
                      </span>
                      <ArrowRight
                        size={13}
                        className="shrink-0 text-muted/40 transition group-hover:text-accent"
                      />
                    </button>
                  );
                })}
              </div>
              {feed.length > 5 && (
                <button
                  type="button"
                  onClick={() => setFeedExpanded((v) => !v)}
                  className="w-full border-t border-white/[0.05] px-4 py-2 text-center text-[11px] font-medium text-accent transition hover:bg-white/[0.03]"
                >
                  {feedExpanded
                    ? t("projects.activityShowLess")
                    : t("projects.activityShowAll", { count: feed.length })}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {pendingInvites.length > 0 && (
        <div className="mb-6 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            {t("projects.invites")} · {pendingInvites.length}
          </p>
          {pendingInvites.map((doc) => {
            const me = doc.members.find(
              (m) => m.email.toLowerCase() === email && m.status === "pending",
            );
            if (!me) return null;
            return (
              <div
                key={doc.id}
                className="card flex flex-wrap items-center gap-3 border-accent/30 bg-accent/[0.04] p-4"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${doc.color}22`, color: doc.color }}
                >
                  <MailPlus size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {t("projects.inviteText", { name: doc.ownerName, project: doc.name })}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {t("projects.role")}:{" "}
                    <span className="text-accent">
                      {t(me.role === "viewer" ? "projects.roleViewer" : "projects.roleEditor")}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    icon={<CheckCircle2 size={15} />}
                    onClick={async () => {
                      try {
                        await useCollabStore.getState().acceptInvite(doc.id);
                        toast(t("projects.acceptedInvite"), "success");
                      } catch {
                        toast(t("common.error"), "error");
                      }
                    }}
                  >
                    {t("projects.accept")}
                  </Button>
                  <Button
                    variant="ghost"
                    icon={<X size={15} />}
                    onClick={async () => {
                      try {
                        await useCollabStore.getState().declineInvite(doc.id);
                        toast(t("projects.declinedInvite"), "info");
                      } catch {
                        toast(t("common.error"), "error");
                      }
                    }}
                  >
                    {t("projects.decline")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {projects.length === 0 && sharedWithMe.length === 0 ? (
        <EmptyState
          icon={<FolderKanban size={22} />}
          title={t("projects.noProjects")}
          hint={t("projects.noProjectsHint")}
          action={
            <Button icon={<Plus size={15} />} onClick={openNew}>
              {t("projects.newProject")}
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {projects.length > 0 && (
            <section>
              {sharedWithMe.length > 0 && (
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                  {t("projects.sectionMine")}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {projects.map((project) => {
                  const doc = ownedDocs.get(project.id);
                  const cardCount = cardsCountFor(project.id);
                  const acceptedMembers = doc
                    ? doc.members.filter((m) => m.status === "accepted").length
                    : 0;
                  return (
                    <div
                      key={project.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveId(project.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveId(project.id);
                        }
                      }}
                      className="project-card card group relative flex cursor-pointer flex-col p-4 transition hover:-translate-y-0.5"
                    >
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-24 rounded-t-xl opacity-[0.12]"
                        style={{
                          background: `radial-gradient(120px 70px at 20% 0%, ${project.color}, transparent 75%)`,
                        }}
                      />
                      <div className="relative flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{ backgroundColor: `${project.color}22`, color: project.color }}
                          >
                            <FolderKanban size={19} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-semibold tracking-tight">{project.name}</h3>
                            <p className="text-[11px] text-muted">
                              {t("projects.cardsCount", { count: cardCount })}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                          <IconButton
                            label={t("common.edit")}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditing(project);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil size={14} />
                          </IconButton>
                          <IconButton
                            label={t("common.delete")}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleting(project);
                            }}
                          >
                            <Trash2 size={14} />
                          </IconButton>
                        </div>
                      </div>

                      {project.description && (
                        <p className="relative mt-3 line-clamp-2 text-xs text-muted">
                          {project.description}
                        </p>
                      )}

                      <div className="relative mt-4 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {doc && (
                            <span className="flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">
                              <Users size={10} /> {t("projects.shareBadge")}
                              {acceptedMembers > 0 && ` · ${acceptedMembers + 1}`}
                            </span>
                          )}
                          {doc && (
                            <button
                              type="button"
                              title={t("projects.chat")}
                              onClick={(e) => {
                                e.stopPropagation();
                                setChatProjectId(project.id);
                              }}
                              className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-muted transition hover:border-amber-300/40 hover:bg-amber-300/10 hover:text-amber-200"
                            >
                              <MessageSquare size={11} />
                              {t("projects.chatButton")}
                              {(doc.chat?.length ?? 0) > 0 && (
                                <span className="rounded-full bg-amber-300/20 px-1.5 text-[10px] font-semibold text-amber-200">
                                  {doc.chat?.length}
                                </span>
                              )}
                            </button>
                          )}
                        </div>
                        <span className="flex items-center gap-1 text-[11px] font-medium text-accent opacity-0 transition group-hover:opacity-100">
                          {t("projects.openBoard")} <ArrowRight size={12} />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {sharedWithMe.length > 0 && (
            <section>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                {t("projects.sectionShared")} · {sharedWithMe.length}
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {sharedWithMe.map((doc) => {
                  const role = memberRole(doc, session?.userId, session?.email);
                  return (
                    <div
                      key={doc.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveId(doc.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveId(doc.id);
                        }
                      }}
                      className="project-card card group relative flex cursor-pointer flex-col p-4 transition hover:-translate-y-0.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{ backgroundColor: `${doc.color}22`, color: doc.color }}
                          >
                            <FolderKanban size={19} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-semibold tracking-tight">{doc.name}</h3>
                            <p className="truncate text-[11px] text-muted">
                              {t("projects.owner")}: {doc.ownerName}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            role === "editor"
                              ? "bg-sky-500/15 text-sky-400"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {role === "editor" ? <Users size={10} /> : <Eye size={10} />}
                          {t(role === "editor" ? "projects.roleEditor" : "projects.roleViewer")}
                        </span>
                      </div>
                      {doc.description && (
                        <p className="mt-3 line-clamp-2 text-xs text-muted">{doc.description}</p>
                      )}
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted">
                          {t("projects.cardsCount", { count: doc.cards.length })}
                        </span>
                        <span className="flex items-center gap-2">
                          <button
                            type="button"
                            title={t("projects.chat")}
                            onClick={(e) => {
                              e.stopPropagation();
                              setChatProjectId(doc.id);
                            }}
                            className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-muted transition hover:border-amber-300/40 hover:bg-amber-300/10 hover:text-amber-200"
                          >
                            <MessageSquare size={11} />
                            {t("projects.chatButton")}
                            {(doc.chat?.length ?? 0) > 0 && (
                              <span className="rounded-full bg-amber-300/20 px-1.5 text-[10px] font-semibold text-amber-200">
                                {doc.chat?.length}
                              </span>
                            )}
                          </button>
                          <span className="flex items-center gap-1 text-[11px] font-medium text-accent opacity-0 transition group-hover:opacity-100">
                            {t("projects.openBoard")} <ArrowRight size={12} />
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        project={editing}
        onClose={() => setModalOpen(false)}
        onSaved={handleSavedProject}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t("common.deleteConfirmTitle")}
        text={
          deleting && ownedDocs.has(deleting.id)
            ? `${deleting.name} — ${t("projects.deleteSharedWarning")}`
            : deleting?.name ?? ""
        }
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void deleteProject(deleting);
        }}
      />
      <ProjectChatModal
        open={chatProjectId !== null}
        projectId={chatProjectId}
        onClose={() => setChatProjectId(null)}
      />
    </div>
  );
}

/* ----------------------------- Workspace view ---------------------------- */

function ProjectWorkspace({
  project,
  doc,
  onBack,
  onOpenChat,
}: {
  project: Project | null;
  doc: SharedProjectDoc | null;
  onBack: () => void;
  onOpenChat: () => void;
}) {
  const t = useT();
  const session = useAuthStore((s) => s.session);
  const notes = useNoteStore((s) => s.items);
  const localCards = useProjectCardStore((s) => s.items);
  const toast = useUiStore((s) => s.toast);
  const presenceMap = useCollabStore((s) => s.presence);
  const [shareOpen, setShareOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);

  const activeId = project?.id ?? doc?.id ?? "";
  const peers = presenceMap[activeId] ?? [];

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | null = null;
    void useCollabStore
      .getState()
      .watchPresence(activeId)
      .then((un) => {
        if (cancelled) un();
        else cleanup = un;
      });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [activeId]);

  const cards: ProjectCard[] = doc
    ? doc.cards
    : localCards.filter((c) => c.projectId === activeId);

  const role = doc ? memberRole(doc, session?.userId, session?.email) : "owner";
  const isOwner = role === "owner";
  const editable = isOwner || role === "editor";
  const editableCards = useMemo(
    () => cards.filter((c) => c.projectId === activeId),
    [cards, activeId],
  );
  const name = project?.name ?? doc?.name ?? "";
  const description = project?.description ?? doc?.description ?? "";
  const color = project?.color ?? doc?.color ?? "#dc2626";

  const sortedNotes = useMemo(
    () => [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 40),
    [notes],
  );

  const saveShared = async (nextCards: ProjectCard[]) => {
    try {
      await useCollabStore.getState().saveCards(activeId, nextCards);
    } catch (err) {
      console.warn("save shared board failed", err);
      toast(t("common.error"), "error");
    }
  };

  const handleAddCard = async (column: ProjectColumn, draft: CardDraft) => {
    if (doc) {
      const order =
        editableCards
          .filter((c) => c.column === column)
          .reduce((max, c) => Math.max(max, c.order), 0) + 1;
      const card = newProjectCard({ projectId: activeId, ...draft, column, order });
      await saveShared([...editableCards, card]);
    } else {
      await createProjectCard({ projectId: activeId, ...draft, column });
    }
  };

  const handleAddFromNote = async (column: ProjectColumn, note: Note) => {
    await handleAddCard(column, draftFromNote(note, t("notes.untitled")));
    toast(t("projects.cardAdded"), "success");
  };

  const handleUpdateCard = async (id: string, patch: Partial<ProjectCard>) => {
    if (doc) {
      await saveShared(
        editableCards.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: nowISO() } : c,
        ),
      );
    } else {
      await updateProjectCard(id, patch);
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (doc) {
      await saveShared(editableCards.filter((c) => c.id !== id));
    } else {
      await useProjectCardStore.getState().remove(id);
    }
  };

  const handleMoveCard = async (
    id: string,
    column: ProjectColumn,
    beforeCardId: string | null,
  ) => {
    if (doc) {
      const next = reorderCards(editableCards, id, column, beforeCardId);
      await saveShared(next);
    } else {
      await moveProjectCard(id, column, beforeCardId);
    }
  };

  const members = doc ? doc.members.filter((m) => m.status === "accepted") : [];
  const ownerInitial = (doc?.ownerName || project?.name || "Z").slice(0, 1).toUpperCase();

  const selfEmail = session?.email.toLowerCase() ?? "";
  const othersOnline = peers.filter((p) => p.email.toLowerCase() !== selfEmail);
  interface MemberRow {
    key: string;
    name: string;
    email: string;
    role: "owner" | "editor" | "viewer";
    status: "accepted" | "pending";
    online: boolean;
    isSelf: boolean;
  }
  const memberRows: MemberRow[] = [];
  if (doc) {
    const ownerEmail = doc.ownerEmail.toLowerCase();
    const ownerIsSelf =
      !!session &&
      (session.userId === doc.ownerId || session.email.toLowerCase() === ownerEmail);
    memberRows.push({
      key: "owner",
      name: doc.ownerName || ownerEmail,
      email: doc.ownerEmail,
      role: "owner",
      status: "accepted",
      online:
        ownerIsSelf ||
        othersOnline.some((p) => p.email.toLowerCase() === ownerEmail),
      isSelf: ownerIsSelf,
    });
    for (const m of doc.members) {
      const em = m.email.toLowerCase();
      const self = selfEmail === em;
      memberRows.push({
        key: m.id,
        name: em,
        email: m.email,
        role: m.role,
        status: m.status,
        online:
          m.status === "accepted" &&
          (self || othersOnline.some((p) => p.email.toLowerCase() === em)),
        isSelf: self,
      });
    }
  }
  const totalOnline = memberRows.filter((r) => r.online).length;

  return (
    <div className="animate-fade-in flex h-full min-h-0 flex-col">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <IconButton label={t("projects.back")} onClick={onBack}>
          <ArrowLeft size={18} />
        </IconButton>
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${color}22`, color }}
        >
          <FolderKanban size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-xl font-semibold tracking-tight">{name}</h1>
            {doc && (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">
                <Users size={10} /> {t("projects.shareBadge")}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-muted">
            {description || t("projects.dragHint")}
          </p>
        </div>

        {doc && (
          <div className="flex items-center gap-1.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => setMembersOpen((o) => !o)}
                title={t("projects.viewMembers")}
                aria-expanded={membersOpen}
                className="flex items-center gap-1.5 rounded-full border border-transparent p-1 pr-1.5 transition hover:border-white/[0.1] hover:bg-white/[0.06]"
              >
                <div className="flex -space-x-2">
                  <span
                    title={doc.ownerName}
                    className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-base bg-accent/20 text-[10px] font-semibold text-accent"
                  >
                    {ownerInitial}
                    {memberRows[0]?.online && (
                      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[rgb(var(--c-surface))] bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                    )}
                  </span>
                  {members.slice(0, 4).map((m) => {
                    const row = memberRows.find((r) => r.key === m.id);
                    return (
                      <span
                        key={m.id}
                        title={m.email}
                        className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-base border border-white/[0.07] bg-white/[0.055] text-[10px] font-semibold text-muted"
                      >
                        {m.email.slice(0, 1).toUpperCase()}
                        {row?.online && (
                          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[rgb(var(--c-surface))] bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                        )}
                      </span>
                    );
                  })}
                  {doc.members.length > 4 && (
                    <span className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-base bg-white/[0.09] text-[10px] font-semibold text-muted">
                      +{doc.members.length - 4}
                    </span>
                  )}
                </div>
                {totalOnline > 0 && (
                  <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-medium text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                    {t("projects.online", { count: totalOnline })}
                  </span>
                )}
                <ChevronDown
                  size={14}
                  className={`text-muted transition ${membersOpen ? "rotate-180" : ""}`}
                />
              </button>

              {membersOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMembersOpen(false)}
                  />
                  <div
                    className="absolute right-0 top-full z-40 mt-2 w-[300px] origin-top-right animate-scale-in overflow-hidden rounded-[18px] border border-white/[0.14] p-3 shadow-[0_30px_80px_-24px_rgb(0_0_0/0.95),inset_0_1px_0_rgb(255_255_255/0.08)]"
                    style={{ backgroundColor: "rgb(var(--c-elevated))" }}
                  >
                    <div className="mb-2 flex items-center justify-between px-1">
                      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-tight">
                        <Users size={13} className="text-accent" />{" "}
                        {t("projects.membersList")}
                      </p>
                      <span className="chip !px-2 !py-0">
                        {memberRows.length} ·{" "}
                        <span className="text-emerald-400">
                          {t("projects.online", { count: totalOnline })}
                        </span>
                      </span>
                    </div>
                    <div className="max-h-72 space-y-0.5 overflow-y-auto">
                      {memberRows.map((row) => (
                        <div
                          key={row.key}
                          className="flex items-center gap-2.5 rounded-[11px] px-2 py-2 transition hover:bg-white/[0.05]"
                        >
                          <span
                            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold uppercase"
                            style={{
                              backgroundColor:
                                row.role === "owner"
                                  ? "rgb(var(--c-accent) / 0.18)"
                                  : "rgb(255 255 255 / 0.08)",
                              color:
                                row.role === "owner"
                                  ? "rgb(var(--c-accent))"
                                  : "rgb(var(--c-muted))",
                            }}
                          >
                            {(row.name || row.email).slice(0, 1)}
                            {row.status === "accepted" && (
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[rgb(var(--c-surface))] ${
                                  row.online
                                    ? "bg-emerald-400 shadow-[0_0_6px_#34d399]"
                                    : "bg-slate-500"
                                }`}
                              />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1.5 truncate text-xs font-medium">
                              <span className="truncate">{row.name}</span>
                              {row.isSelf && (
                                <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-medium text-accent">
                                  {t("projects.you")}
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[10px] text-muted">{row.email}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-0.5">
                            <span
                              className={`flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-medium ${
                                row.role === "owner"
                                  ? "bg-accent/15 text-accent"
                                  : row.role === "editor"
                                    ? "bg-sky-500/15 text-sky-400"
                                    : "bg-amber-500/15 text-amber-400"
                              }`}
                            >
                              {row.role === "owner" ? (
                                <Crown size={9} />
                              ) : row.role === "editor" ? (
                                <Users size={9} />
                              ) : (
                                <Eye size={9} />
                              )}
                              {t(
                                row.role === "owner"
                                  ? "projects.owner"
                                  : row.role === "editor"
                                    ? "projects.roleEditor"
                                    : "projects.roleViewer",
                              )}
                            </span>
                            {row.status === "pending" ? (
                              <span className="text-[9px] font-medium text-amber-400">
                                {t("projects.pendingInvite")}
                              </span>
                            ) : (
                              <span
                                className={`flex items-center gap-1 text-[9px] font-medium ${
                                  row.online ? "text-emerald-400" : "text-muted/70"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    row.online ? "bg-emerald-400" : "bg-slate-500"
                                  }`}
                                />
                                {row.online
                                  ? t("projects.onlineStatus")
                                  : t("projects.offlineStatus")}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <span
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                isOwner
                  ? "bg-accent/15 text-accent"
                  : role === "editor"
                    ? "bg-sky-500/15 text-sky-400"
                    : "bg-amber-500/15 text-amber-400"
              }`}
            >
              {isOwner ? (
                <Crown size={11} />
              ) : role === "editor" ? (
                <Users size={11} />
              ) : (
                <Eye size={11} />
              )}
              {t(
                isOwner
                  ? "projects.owner"
                  : role === "editor"
                    ? "projects.roleEditor"
                    : "projects.roleViewer",
              )}
            </span>
          </div>
        )}

        {doc && (
          <Button
            variant="outline"
            icon={<MessageSquare size={15} />}
            onClick={onOpenChat}
          >
            {t("projects.chatButton")}
            {(doc.chat?.length ?? 0) > 0 && (
              <span className="rounded-full bg-amber-300/20 px-1.5 text-[10px] font-semibold text-amber-200">
                {doc.chat?.length}
              </span>
            )}
          </Button>
        )}

        {isOwner && project && (
          <Button
            variant="outline"
            icon={<UserPlus size={15} />}
            onClick={() => setShareOpen(true)}
          >
            {t("projects.share")}
          </Button>
        )}
      </div>

      {!editable && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3.5 py-2.5 text-xs text-amber-300">
          <Lock size={14} className="shrink-0" />
          {t("projects.viewerCannotEdit")}
        </div>
      )}
      {editable && !isOwner && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-sky-500/25 bg-sky-500/[0.07] px-3.5 py-2.5 text-xs text-sky-300">
          <Users size={14} className="shrink-0" />
          {t("projects.editorHint")}
        </div>
      )}

      <div className="flex min-h-0 flex-1 gap-4">
        <div className="flex min-h-0 flex-1 flex-col">
          <ProjectBoard
            cards={editableCards}
            readOnly={!editable}
            notes={sortedNotes}
            onMoveCard={(id, column, beforeId) => void handleMoveCard(id, column, beforeId)}
            onAddCard={(column, draft) => void handleAddCard(column, draft)}
            onAddFromNote={(column, note) => void handleAddFromNote(column, note)}
            onUpdateCard={(id, patch) => void handleUpdateCard(id, patch)}
            onDeleteCard={(id) => void handleDeleteCard(id)}
          />
        </div>

        {editable && (
          <aside className="card hidden w-56 shrink-0 flex-col overflow-hidden 2xl:flex">
            <div className="border-b border-white/[0.085] px-3.5 py-3">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <StickyNote size={13} className="text-accent" /> {t("projects.notesPanel")}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted/80">
                {t("projects.notesPanelHint")}
              </p>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
              {sortedNotes.length === 0 ? (
                <p className="px-2 py-6 text-center text-[11px] leading-relaxed text-muted">
                  {t("projects.noNotesToDrag")}
                </p>
              ) : (
                sortedNotes.map((note) => (
                  <div
                    key={note.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("application/x-zyra-note", note.id);
                      e.dataTransfer.setData("text/plain", `zyra-note:${note.id}`);
                      e.dataTransfer.effectAllowed = "copy";
                      e.dataTransfer.dropEffect = "copy";
                    }}
                    className="cursor-grab rounded-lg border border-white/[0.1] border border-white/[0.06] bg-white/[0.04] px-2.5 py-2 transition hover:border-accent/40 hover:bg-elevated active:cursor-grabbing"
                  >
                    <p className="truncate text-xs font-medium">
                      {note.title || t("notes.untitled")}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-relaxed text-muted">
                      {htmlToText(note.content) || "—"}
                    </p>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        project={project}
      />
    </div>
  );
}

/* ------------------------------ Project modal ---------------------------- */

function ProjectModal({
  open,
  project,
  onClose,
  onSaved,
}: {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onSaved: (project: Project) => void;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS[0]);

  useEffect(() => {
    if (!open) return;
    if (project) {
      setName(project.name);
      setDescription(project.description);
      setColor(project.color);
    } else {
      setName("");
      setDescription("");
      setColor(PROJECT_COLORS[Math.floor(Math.random() * PROJECT_COLORS.length)]);
    }
  }, [open, project]);

  const save = async () => {
    if (!name.trim()) return;
    let saved: Project;
    if (project) {
      await updateProject(project.id, {
        name: name.trim(),
        description: description.trim(),
        color,
      });
      saved = {
        ...project,
        name: name.trim(),
        description: description.trim(),
        color,
        updatedAt: nowISO(),
      };
    } else {
      saved = await createProject(name.trim(), color, description.trim());
    }
    onSaved(saved);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? t("projects.editProject") : t("projects.newProject")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={!name.trim()}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">{t("projects.projectName")}</label>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("projects.projectNamePlaceholder")}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("projects.projectDescription")}</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="input resize-none"
          />
        </div>
        <div>
          <label className="label">{t("common.color")}</label>
          <ColorPicker value={color} colors={PROJECT_COLORS} onChange={setColor} />
        </div>
      </div>
    </Modal>
  );
}

