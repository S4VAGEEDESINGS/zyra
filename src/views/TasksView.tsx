import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Trash2,
  CalendarDays,
  ListChecks,
  X,
  Pencil,
  Repeat,
  LayoutGrid,
  Users,
  Bug,
  Sparkles,
  PenTool,
  GripVertical,
  type LucideIcon,
} from "lucide-react";
import type { Priority, Recurrence, Task, TaskStatus } from "../types";
import { useT, type TKey } from "../lib/i18n";
import { formatDayLabel, todayISO } from "../lib/date";
import { newId } from "../lib/ids";
import {
  useTaskStore,
  createTask,
  updateTask,
  toggleTaskDone,
  clearCompletedTasks,
  setTaskStatus,
} from "../stores/taskStore";
import { useProjectStore } from "../stores/projectStore";
import { useSettingsStore } from "../stores/settingsStore";
import { useUiStore } from "../stores/uiStore";
import { Button, ConfirmDialog, EmptyState, IconButton, Modal, PageHeader } from "../components/ui";

export const PRIORITY_COLORS: Record<Priority, string> = {
  low: "#64748b",
  medium: "#0ea5e9",
  high: "#f59e0b",
  urgent: "#ef4444",
};

const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

type FilterId = "all" | "today" | "upcoming" | "done";
type SortId = "due" | "priority" | "created" | "title";
type TaskViewMode = "list" | "board";

const BOARD_COLUMNS: { status: TaskStatus; label: TKey; color: string }[] = [
  { status: "todo", label: "tasks.statusTodo", color: "#38bdf8" },
  { status: "in_progress", label: "tasks.statusInProgress", color: "#a78bfa" },
  { status: "done", label: "tasks.statusDone", color: "#34d399" },
];

const TASK_TEMPLATES: {
  id: string;
  nameKey: TKey;
  icon: LucideIcon;
  color: string;
  description: string;
  priority: Priority;
  subtasks: string[];
  tags: string[];
}[] = [
  {
    id: "meeting",
    nameKey: "tasks.templateMeeting",
    icon: Users,
    color: "#3b82f6",
    description: "Meeting notes and follow-up",
    priority: "medium",
    subtasks: ["Agenda", "Notes", "Follow-up"],
    tags: ["meeting"],
  },
  {
    id: "bug",
    nameKey: "tasks.templateBug",
    icon: Bug,
    color: "#ef4444",
    description: "Describe, reproduce and fix the bug",
    priority: "high",
    subtasks: ["Reproduce", "Find cause", "Fix", "Verify"],
    tags: ["bug"],
  },
  {
    id: "feature",
    nameKey: "tasks.templateFeature",
    icon: Sparkles,
    color: "#a855f7",
    description: "Plan and build a new feature",
    priority: "medium",
    subtasks: ["Spec", "Design", "Implement", "Test", "Ship"],
    tags: ["feature"],
  },
  {
    id: "content",
    nameKey: "tasks.templateContent",
    icon: PenTool,
    color: "#22c55e",
    description: "Idea, draft, review and publish",
    priority: "low",
    subtasks: ["Idea", "Draft", "Review", "Publish"],
    tags: ["content"],
  },
];

export function TasksView() {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const tasks = useTaskStore((s) => s.items);
  const projects = useProjectStore((s) => s.items);
  const projectFilter = useUiStore((s) => s.taskProjectFilter);
  const setProjectFilter = useUiStore((s) => s.setTaskProjectFilter);
  const toast = useUiStore((s) => s.toast);

  const [filter, setFilter] = useState<FilterId>("all");
  const [sort, setSort] = useState<SortId>("due");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<TaskViewMode>("list");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>("todo");
  const [confirmClear, setConfirmClear] = useState(false);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const today = todayISO();
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks.filter((task) => {
      if (projectFilter && task.projectId !== projectFilter) return false;
      if (q) {
        const hay = `${task.title} ${task.description} ${task.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (viewMode === "board" && filter === "all") return true;
      if (filter === "done") return task.status === "done";
      if (task.status === "done") return false;
      if (filter === "today") return task.dueDate === today;
      if (filter === "upcoming") return !!task.dueDate && task.dueDate >= today;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === "priority") return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (sort === "created") return b.createdAt.localeCompare(a.createdAt);
      if (sort === "title") return a.title.localeCompare(b.title);
      return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
    });
  }, [tasks, filter, sort, query, projectFilter, today, viewMode]);

  const pendingCount = tasks.filter((x) => x.status !== "done").length;
  const doneCount = tasks.filter((x) => x.status === "done").length;
  const hasCompleted = doneCount > 0;

  const openNew = (status: TaskStatus = "todo") => {
    setEditing(null);
    setDefaultStatus(status);
    setModalOpen(true);
  };
  const openEdit = (task: Task) => {
    setEditing(task);
    setModalOpen(true);
  };

  const filterButtons: { id: FilterId; label: string }[] = [
    { id: "all", label: t("tasks.filterAll") },
    { id: "today", label: t("tasks.filterToday") },
    { id: "upcoming", label: t("tasks.filterUpcoming") },
    { id: "done", label: t("tasks.filterCompleted") },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<CheckCircle2 size={20} />}
        title={t("tasks.title")}
        subtitle={t("tasks.subtitle", { count: pendingCount, done: doneCount })}
        actions={
          <>
            {hasCompleted && (
              <Button variant="ghost" onClick={() => setConfirmClear(true)}>
                {t("tasks.clearCompleted")}
              </Button>
            )}
            <Button icon={<Plus size={16} />} onClick={() => openNew()}>
              {t("tasks.newTask")}
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("tasks.searchTasks")}
            className="input pl-9"
          />
        </div>
        <div className="segmented">
          {filterButtons.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`segmented-item ${filter === f.id ? "active active-accent" : ""}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="segmented">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`segmented-item flex items-center gap-1.5 ${
              viewMode === "list" ? "active active-accent" : ""
            }`}
          >
            <ListChecks size={13} /> {t("tasks.viewList")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("board")}
            className={`segmented-item flex items-center gap-1.5 ${
              viewMode === "board" ? "active active-accent" : ""
            }`}
          >
            <LayoutGrid size={13} /> {t("tasks.viewBoard")}
          </button>
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value as SortId)} className="input w-auto">
          <option value="due">{t("tasks.sortDue")}</option>
          <option value="priority">{t("tasks.sortPriority")}</option>
          <option value="created">{t("tasks.sortCreated")}</option>
          <option value="title">{t("tasks.sortTitle")}</option>
        </select>
        {projectFilter && (
          <button
            type="button"
            onClick={() => setProjectFilter(null)}
            className="flex items-center gap-1.5 rounded-lg bg-accent/15 px-2.5 py-1.5 text-xs text-accent"
          >
            {projectMap.get(projectFilter)?.name ?? t("tasks.project")}
            <X size={13} />
          </button>
        )}
      </div>

      {viewMode === "board" ? (
        <TaskBoard
          tasks={filtered}
          onEdit={openEdit}
          onDelete={setDeleting}
          onNew={(status) => openNew(status)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 size={22} />}
          title={t("tasks.noTasks")}
          hint={t("tasks.noTasksHint")}
          action={
            <Button icon={<Plus size={15} />} onClick={() => openNew()}>
              {t("tasks.newTask")}
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((task) => {
            const project = task.projectId ? projectMap.get(task.projectId) : undefined;
            const isDone = task.status === "done";
            const overdue = !isDone && !!task.dueDate && task.dueDate < today;
            const doneSubtasks = task.subtasks.filter((s) => s.done).length;
            return (
              <div
                key={task.id}
                className={`card group flex items-start gap-3 p-3.5 transition hover:border-accent/30 ${
                  isDone ? "opacity-60" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => void toggleTaskDone(task)}
                  title={isDone ? t("tasks.reopen") : t("tasks.markDone")}
                  className={`mt-0.5 shrink-0 transition ${
                    isDone ? "text-emerald-400" : "text-muted hover:text-accent"
                  }`}
                >
                  {isDone ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    className={`block w-full text-left text-sm font-medium ${
                      isDone ? "line-through" : ""
                    }`}
                  >
                    {task.title}
                  </button>
                  {task.description && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted">{task.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className="rounded-full px-2 py-0.5 font-medium"
                      style={{
                        backgroundColor: `${PRIORITY_COLORS[task.priority]}22`,
                        color: PRIORITY_COLORS[task.priority],
                      }}
                    >
                      {t(
                        task.priority === "low"
                          ? "tasks.priorityLow"
                          : task.priority === "medium"
                            ? "tasks.priorityMedium"
                            : task.priority === "high"
                              ? "tasks.priorityHigh"
                              : "tasks.priorityUrgent",
                      )}
                    </span>
                    {task.status === "in_progress" && (
                      <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-400">
                        {t("tasks.statusInProgress")}
                      </span>
                    )}
                    {task.dueDate && (
                      <span
                        className={`flex items-center gap-1 ${overdue ? "text-red-400" : "text-muted"}`}
                      >
                        <CalendarDays size={12} />
                        {formatDayLabel(task.dueDate, lang)}
                        {task.dueTime ? ` · ${task.dueTime}` : ""}
                        {overdue && ` · ${t("tasks.overdue")}`}
                      </span>
                    )}
                    {project && (
                      <span className="flex items-center gap-1 text-muted">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: project.color }} />
                        {project.name}
                      </span>
                    )}
                    {task.subtasks.length > 0 && (
                      <span className="flex items-center gap-1 text-muted">
                        <ListChecks size={12} />
                        {t("tasks.subtaskProgress")} {doneSubtasks}/{task.subtasks.length}
                      </span>
                    )}
                    {task.recurrence && task.recurrence !== "none" && (
                      <span className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-muted">
                        <Repeat size={11} />
                        {t(
                          task.recurrence === "daily"
                            ? "tasks.recurrenceDaily"
                            : task.recurrence === "weekly"
                              ? "tasks.recurrenceWeekly"
                              : "tasks.recurrenceMonthly",
                        )}
                      </span>
                    )}
                    {task.tags.map((tag) => (
                      <span key={tag} className="rounded-full border border-white/[0.07] bg-white/[0.055] px-2 py-0.5 text-muted">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                  {task.status === "todo" && !isDone && (
                    <IconButton
                      label={t("tasks.startTask")}
                      onClick={() => void updateTask(task.id, { status: "in_progress" })}
                    >
                      <Pencil size={14} />
                    </IconButton>
                  )}
                  <IconButton label={t("common.delete")} onClick={() => setDeleting(task)}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskModal
        open={modalOpen}
        task={editing}
        onClose={() => setModalOpen(false)}
        defaultProjectId={projectFilter}
        defaultStatus={defaultStatus}
      />

      <ConfirmDialog
        open={confirmClear}
        title={t("tasks.clearCompleted")}
        text={t("tasks.clearCompletedConfirm")}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => void clearCompletedTasks()}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t("common.deleteConfirmTitle")}
        text={deleting?.title ?? ""}
        confirmLabel={t("common.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const task = deleting;
          void useTaskStore
            .getState()
            .remove(task.id)
            .then(() => {
              toast(t("toast.deleted"), "info", {
                label: t("common.undo"),
                onClick: () => void useTaskStore.getState().upsert(task),
              });
            });
        }}
      />
    </div>
  );
}

function TaskBoard({
  tasks,
  onEdit,
  onDelete,
  onNew,
}: {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onNew: (status: TaskStatus) => void;
}) {
  const t = useT();
  const lang = useSettingsStore((s) => s.settings.language);
  const projects = useProjectStore((s) => s.items);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const today = todayISO();

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {BOARD_COLUMNS.map((col) => {
        const colTasks = tasks.filter((task) => task.status === col.status);
        return (
          <div
            key={col.status}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setDragOver(col.status);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget === e.target) setDragOver(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const plain = e.dataTransfer.getData("text/plain") || "";
              const rawId =
                e.dataTransfer.getData("application/x-zyra-task") ||
                (plain.startsWith("zyra-task:") ? plain.slice("zyra-task:".length) : "");
              const task = tasks.find((x) => x.id === rawId);
              if (task && task.status !== col.status) {
                void setTaskStatus(task, col.status);
              }
            }}
            className={`glass flex min-h-[320px] flex-col p-3 transition ${
              dragOver === col.status
                ? "border-accent/55 bg-accent/[0.06] shadow-[0_0_0_1px_rgb(var(--c-accent)/0.25)]"
                : ""
            }`}
          >
            <div className="mb-3 flex items-center gap-2 px-1">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: col.color, boxShadow: `0 0 10px ${col.color}88` }}
              />
              <span className="flex-1 truncate text-xs font-semibold uppercase tracking-wider text-muted">
                {t(col.label)}
              </span>
              <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-muted">
                {colTasks.length}
              </span>
              <IconButton label={t("tasks.newTask")} onClick={() => onNew(col.status)} className="h-6 w-6">
                <Plus size={14} />
              </IconButton>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
              {colTasks.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-[14px] border border-dashed border-white/[0.1] px-3 text-center text-[11px] text-muted/60">
                  {t("dashboard.noTasksToday")}
                </div>
              ) : (
                colTasks.map((task) => {
                  const project = task.projectId ? projectMap.get(task.projectId) : undefined;
                  const doneSubtasks = task.subtasks.filter((s) => s.done).length;
                  const overdue = task.status !== "done" && !!task.dueDate && task.dueDate < today;
                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/x-zyra-task", task.id);
                        e.dataTransfer.setData("text/plain", `zyra-task:${task.id}`);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.dropEffect = "move";
                      }}
                      onClick={() => onEdit(task)}
                      className={`card group cursor-grab p-3 transition hover:-translate-y-0.5 hover:border-white/[0.18] active:cursor-grabbing ${
                        task.status === "done" ? "opacity-70" : ""
                      }`}
                    >
                      <div className="mb-1.5 flex items-start gap-2">
                        <GripVertical size={12} className="mt-0.5 shrink-0 text-muted/50" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleTaskDone(task);
                          }}
                          className={`mt-0.5 shrink-0 transition ${
                            task.status === "done" ? "text-emerald-400" : "text-muted hover:text-accent"
                          }`}
                        >
                          {task.status === "done" ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                        </button>
                        <p
                          className={`min-w-0 flex-1 text-sm font-medium leading-snug ${
                            task.status === "done" ? "text-muted line-through" : ""
                          }`}
                        >
                          {task.title}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(task);
                          }}
                          className="rounded p-1 text-muted opacity-0 transition hover:bg-white/[0.1] hover:text-red-400 group-hover:opacity-100"
                          aria-label={t("common.delete")}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      {task.description && (
                        <p className="mb-1.5 line-clamp-2 pl-1 text-[11px] text-muted">
                          {task.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pl-1 text-[10px]">
                        <span
                          className="rounded-full px-1.5 py-0.5 font-medium"
                          style={{
                            backgroundColor: `${PRIORITY_COLORS[task.priority]}22`,
                            color: PRIORITY_COLORS[task.priority],
                          }}
                        >
                          {t(
                            task.priority === "low"
                              ? "tasks.priorityLow"
                              : task.priority === "medium"
                                ? "tasks.priorityMedium"
                                : task.priority === "high"
                                  ? "tasks.priorityHigh"
                                  : "tasks.priorityUrgent",
                          )}
                        </span>
                        {task.dueDate && (
                          <span
                            className={`flex items-center gap-1 ${overdue ? "text-red-400" : "text-muted"}`}
                          >
                            <CalendarDays size={11} />
                            {formatDayLabel(task.dueDate, lang)}
                            {task.dueTime ? ` · ${task.dueTime}` : ""}
                          </span>
                        )}
                        {project && (
                          <span className="flex items-center gap-1 text-muted">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: project.color }}
                            />
                            {project.name}
                          </span>
                        )}
                        {task.subtasks.length > 0 && (
                          <span className="flex items-center gap-1 text-muted">
                            <ListChecks size={11} /> {doneSubtasks}/{task.subtasks.length}
                          </span>
                        )}
                        {task.recurrence && task.recurrence !== "none" && (
                          <Repeat size={11} className="text-muted" />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TaskModal({
  open,
  task,
  onClose,
  defaultProjectId,
  defaultStatus = "todo",
}: {
  open: boolean;
  task: Task | null;
  onClose: () => void;
  defaultProjectId: string | null;
  defaultStatus?: TaskStatus;
}) {
  const t = useT();
  const projects = useProjectStore((s) => s.items);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [recurrence, setRecurrence] = useState<Recurrence>("none");
  const [projectId, setProjectId] = useState<string>("");
  const [tags, setTags] = useState("");
  const [subtasks, setSubtasks] = useState<Task["subtasks"]>([]);
  const [newSubtask, setNewSubtask] = useState("");

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(task.dueDate ?? "");
      setDueTime(task.dueTime ?? "");
      setRecurrence(task.recurrence ?? "none");
      setProjectId(task.projectId ?? "");
      setTags(task.tags.join(", "));
      setSubtasks(task.subtasks);
    } else {
      setTitle("");
      setDescription("");
      setPriority("medium");
      setStatus(defaultStatus);
      setDueDate("");
      setDueTime("");
      setRecurrence("none");
      setProjectId(defaultProjectId ?? "");
      setTags("");
      setSubtasks([]);
    }
    setNewSubtask("");
  }, [open, task, defaultProjectId, defaultStatus]);

  const save = async () => {
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      description: description.trim(),
      priority,
      status,
      dueDate: dueDate || null,
      dueTime: dueTime || null,
      recurrence,
      projectId: projectId || null,
      tags: tags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      subtasks,
    };
    if (task) {
      await updateTask(task.id, payload);
    } else {
      await createTask(payload);
    }
    onClose();
  };

  const addSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks([...subtasks, { id: newId("sub"), title: newSubtask.trim(), done: false }]);
    setNewSubtask("");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? t("tasks.editTask") : t("tasks.newTask")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void save()} disabled={!title.trim()}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!task && (
          <div>
            <label className="label">{t("tasks.templates")}</label>
            <div className="flex flex-wrap gap-2">
              {TASK_TEMPLATES.map((tpl) => {
                const Icon = tpl.icon;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setTitle(t(tpl.nameKey));
                      setDescription(tpl.description);
                      setPriority(tpl.priority);
                      setTags(tpl.tags.join(", "));
                      setSubtasks(
                        tpl.subtasks.map((sub) => ({ id: newId("sub"), title: sub, done: false })),
                      );
                    }}
                    className="flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium transition hover:border-accent/40 hover:bg-white/[0.08]"
                  >
                    <Icon size={12} style={{ color: tpl.color }} /> {t(tpl.nameKey)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div>
          <label className="label">{t("tasks.taskTitle")}</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
            }}
            placeholder={t("tasks.taskTitlePlaceholder")}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("tasks.taskDescription")}</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="input resize-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{t("common.priority")}</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className="input">
              <option value="low">{t("tasks.priorityLow")}</option>
              <option value="medium">{t("tasks.priorityMedium")}</option>
              <option value="high">{t("tasks.priorityHigh")}</option>
              <option value="urgent">{t("tasks.priorityUrgent")}</option>
            </select>
          </div>
          <div>
            <label className="label">{t("common.status")}</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className="input">
              <option value="todo">{t("tasks.statusTodo")}</option>
              <option value="in_progress">{t("tasks.statusInProgress")}</option>
              <option value="done">{t("tasks.statusDone")}</option>
            </select>
          </div>
          <div>
            <label className="label">{t("tasks.dueDate")}</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input"
              />
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="input w-28 shrink-0"
                aria-label={t("common.time")}
              />
            </div>
          </div>
          <div>
            <label className="label">{t("tasks.project")}</label>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="input">
              <option value="">{t("tasks.noProject")}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">{t("tasks.recurrence")}</label>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as Recurrence)}
              className="input"
            >
              <option value="none">{t("tasks.recurrenceNone")}</option>
              <option value="daily">{t("tasks.recurrenceDaily")}</option>
              <option value="weekly">{t("tasks.recurrenceWeekly")}</option>
              <option value="monthly">{t("tasks.recurrenceMonthly")}</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">{t("tasks.tags")}</label>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder={t("tasks.tagsPlaceholder")}
            className="input"
          />
        </div>
        <div>
          <label className="label">{t("tasks.subtasks")}</label>
          <div className="space-y-1.5">
            {subtasks.map((sub) => (
              <div key={sub.id} className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.045] px-2.5 py-1.5">
                <input
                  type="checkbox"
                  checked={sub.done}
                  onChange={(e) =>
                    setSubtasks(
                      subtasks.map((s) => (s.id === sub.id ? { ...s, done: e.target.checked } : s)),
                    )
                  }
                  className="h-4 w-4 rounded border-white/[0.085] bg-base accent-[rgb(var(--c-accent))]"
                />
                <span className={`flex-1 text-sm ${sub.done ? "text-muted line-through" : ""}`}>
                  {sub.title}
                </span>
                <IconButton
                  label={t("common.delete")}
                  onClick={() => setSubtasks(subtasks.filter((s) => s.id !== sub.id))}
                >
                  <X size={13} />
                </IconButton>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addSubtask();
                }}
                placeholder={t("tasks.subtaskPlaceholder")}
                className="input"
              />
              <Button variant="outline" onClick={addSubtask}>
                {t("tasks.addSubtask")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
