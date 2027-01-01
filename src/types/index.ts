export type Priority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "todo" | "in_progress" | "done";
export type Recurrence = "none" | "daily" | "weekly" | "monthly";

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  projectId: string | null;
  priority: Priority;
  status: TaskStatus;
  dueDate: string | null;
  dueTime?: string | null;
  tags: string[];
  subtasks: Subtask[];
  recurrence?: Recurrence;
  order?: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface TaskTemplate {
  id: string;
  nameEn: string;
  nameEs: string;
  icon: string;
  color: string;
  priority: Priority;
  description: string;
  subtasks: string[];
  tags: string[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  icon?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  groupId: string | null;
  pinned: boolean;
  tags?: string[];
  attachments?: NoteAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface QuickNoteCheck {
  id: string;
  text: string;
  done: boolean;
}

export interface QuickNote {
  id: string;
  content: string;
  color: string;
  pinned?: boolean;
  favorite?: boolean;
  urgent?: boolean;
  checklist?: QuickNoteCheck[];
  expiresAt?: string | null;
  groupId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NoteGroup {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export type EventRecurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  color: string;
  recurrence?: EventRecurrence;
  lastNotifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  unit: string;
  deadline: string | null;
  color: string;
  milestones: Milestone[];
  createdAt: string;
  updatedAt: string;
}

export type ReminderRepeat = "none" | "daily" | "weekly" | "monthly";

export interface Reminder {
  id: string;
  title: string;
  datetime: string;
  repeat: ReminderRepeat;
  enabled: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type FocusMode = "work" | "shortBreak" | "longBreak";

export interface FocusSession {
  id: string;
  mode: FocusMode;
  minutes: number;
  startedAt: string;
  completedAt: string;
}

export interface Achievement {
  id: string;
  unlockedAt: string;
}

export type CardStyle =
  | "default"
  | "glass"
  | "neumorphic"
  | "flat"
  | "frosted"
  | "soft-glow";

export type SidebarStyle = "glass" | "solid" | "vivid" | "minimal";

export interface CustomTheme {
  id: string;
  name: string;
  bg: string;
  surface: string;
  accent: string;
  text: string;
  cardStyle: CardStyle;
  createdAt: string;
}

export interface DailyHabit {
  id: string;
  name: string;
  color: string;
  days?: number[];
  createdAt: string;
  updatedAt: string;
}

export interface HabitCompletion {
  id: string;
  habitId: string;
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkSession {
  id: string;
  date: string;
  minutes: number;
  startedAt: string;
  endedAt: string;
}

export type ProjectCardKind = "note" | "task";
export type ProjectColumn = "ideas" | "todo" | "doing" | "done";

export interface CardComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface ProjectCard {
  id: string;
  projectId: string;
  kind: ProjectCardKind;
  title: string;
  content: string;
  color: string;
  column: ProjectColumn;
  order: number;
  done: boolean;
  comments?: CardComment[];
  createdAt: string;
  updatedAt: string;
}

export type NotificationKind = "reminder" | "focus" | "invite" | "friend" | "message" | "project" | "system";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  refId: string | null;
  read: boolean;
  createdAt: string;
}

export type CollabRole = "viewer" | "editor";
export type MemberStatus = "pending" | "accepted";

export interface ProjectMember {
  id: string;
  email: string;
  role: CollabRole;
  status: MemberStatus;
  userId: string | null;
  createdAt: string;
}

export interface PresencePeer {
  id: string;
  name: string;
  email: string;
  color: string;
  lastSeen: string;
}

export interface ProjectChatAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  expiresAt: string | null;
}

export interface ProjectChatNote {
  id: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  text: string;
  color: string;
  attachments?: ProjectChatAttachment[];
  createdAt: string;
}

export type ProjectActivityType =
  | "member_invited"
  | "member_joined"
  | "member_removed"
  | "member_role"
  | "card_added"
  | "card_updated"
  | "card_deleted"
  | "card_moved"
  | "chat_note"
  | "file_shared"
  | "project_updated";

export interface ProjectActivity {
  id: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  type: ProjectActivityType;
  target?: string;
  detail?: string;
  createdAt: string;
}

export interface SharedProjectDoc {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  name: string;
  description: string;
  color: string;
  members: ProjectMember[];
  cards: ProjectCard[];
  chat?: ProjectChatNote[];
  activity?: ProjectActivity[];
  updatedAt: string;
}

export interface WidgetConfig {
  id: string;
  type: string;
  visible: boolean;
  size: "small" | "medium" | "large";
}

export interface Settings {
  language: Language;
  username: string;
  notifications: boolean;
  soundsEnabled: boolean;
  themeId: string;
  accentColor: string;
  backgroundId: string;
  fontSize: number;
  density: "comfortable" | "compact";
  sidebarCollapsed: boolean;
  widgets: WidgetConfig[];
  dailyGoalMinutes: number;
  workStartTime: string;
  workEndTime: string;
  weatherCity: string;
  focusWorkMinutes: number;
  focusShortBreakMinutes: number;
  focusLongBreakMinutes: number;
  focusLongBreakEvery: number;
  shortcuts: Record<string, string>;
  wallpaperImage: string;
  glassBlur: number;
  mode: "dark" | "light";
  pinEnabled: boolean;
  pinSalt: string;
  pinHash: string;
  pinIterations?: number;
  cardStyle: CardStyle;
  cardRadius: number;
  fontId: string;
  sidebarStyle: SidebarStyle;
  uiScale: number;
  dateFormat: string;
  timeFormat: "HH:mm" | "hh:mm a";
  reduceMotion: boolean;
  highContrast: boolean;
  focusAutoStart: boolean;
  closeToTray: boolean;
  customThemes: CustomTheme[];
  createdAt: string;
  updatedAt: string;
}

export interface StatsData {
  tasksCompleted: number;
  notesCreated: number;
  focusMinutes: number;
  daysUsed: number;
  lastUsedDate: string;
  tasksCreated: number;
  projectsCreated: number;
  goalsCompleted: number;
  calendarEventsCreated: number;
  workMinutes?: number;
  activityByDay?: Record<string, { tasks: number; minutes: number }>;
  updatedAt: string;
}

export type SectionId =
  | "dashboard"
  | "personalize"
  | "projects"
  | "calendar"
  | "notes"
  | "friends"
  | "changelog"
  | "goals"
  | "focus"
  | "statistics"
  | "tools"
  | "settings"
  | "account";

export type Language = "en" | "es" | "fr" | "de" | "pt";

export interface StoredItem {
  collection: string;
  id: string;
  data: unknown;
  updatedAt: number;
  deletedAt: number | null;
}
