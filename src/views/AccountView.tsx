import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  UserCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  RefreshCw,
  LogOut,
  ShieldCheck,
  Mail,
  Lock,
  UserPlus,
  LogIn,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
} from "lucide-react";
import { useT, type TKey } from "../lib/i18n";
import { useAuthStore } from "../stores/authStore";
import { useSyncStore } from "../stores/syncStore";
import { useTaskStore } from "../stores/taskStore";
import { useProjectStore } from "../stores/projectStore";
import { useNoteStore, useQuickNoteStore, useNoteGroupStore } from "../stores/noteStore";
import { useCalendarStore } from "../stores/calendarStore";
import { useGoalStore } from "../stores/goalStore";
import { useReminderStore } from "../stores/reminderStore";
import { useFocusStore } from "../stores/focusStore";
import { useAchievementStore } from "../stores/achievementStore";
import { syncNow } from "../sync/syncEngine";
import { useUiStore } from "../stores/uiStore";
import { formatTimeAgo } from "../lib/date";
import { useSettingsStore } from "../stores/settingsStore";
import { Button, ConfirmDialog, PageHeader } from "../components/ui";

export function AccountView() {
  const t = useT();
  const session = useAuthStore((s) => s.session);
  const ready = useAuthStore((s) => s.ready);

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        {t("common.loading")}
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<UserCircle2 size={20} />} title={t("account.title")} subtitle={t("account.subtitle")} />
      {session ? <SignedIn /> : <AuthForms />}
    </div>
  );
}

function AuthForms() {
  const t = useT();
  const loading = useAuthStore((s) => s.loading);
  const storeError = useAuthStore((s) => s.error);
  const cloudConfigured = useAuthStore((s) => s.cloudConfigured);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const clearError = useAuthStore((s) => s.clearError);
  const setView = useUiStore((s) => s.setView);
  const toast = useUiStore((s) => s.toast);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [username, setUsername] = useState("");
  const [localError, setLocalError] = useState<TKey | null>(null);

  const switchMode = (next: "signin" | "signup") => {
    setMode(next);
    setLocalError(null);
    clearError();
  };

  const submit = async () => {
    setLocalError(null);
    clearError();
    if (mode === "signup") {
      if (password.length < 6) {
        setLocalError("account.passwordMin");
        return;
      }
      if (password !== confirmPassword) {
        setLocalError("account.passwordMismatch");
        return;
      }
      const ok = await signUp(email, password, username || email.split("@")[0]);
      if (ok) {
        toast(t("account.accountCreated"), "success");
        setView("dashboard");
      }
    } else {
      const ok = await signIn(email, password);
      if (ok) {
        const name = useAuthStore.getState().session?.username ?? "";
        toast(t("account.welcomeBack", { name }), "success");
        setView("dashboard");
      }
    }
  };

  const errorKey = localError ?? storeError;

  return (
    <div className="mx-auto max-w-md space-y-4">
      {!cloudConfigured && (
        <div className="card flex items-start gap-3 border-amber-500/30 bg-amber-500/[0.06] p-4">
          <CloudOff size={18} className="mt-0.5 shrink-0 text-amber-400" />
          <div>
            <p className="text-sm font-medium text-amber-300">{t("account.cloudNotConfigured")}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {t("account.cloudNotConfiguredHint")}
            </p>
          </div>
        </div>
      )}

      <div className="card p-6">
        <div className="segmented mb-5 flex w-full">
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className={`segmented-item flex flex-1 items-center justify-center gap-2 py-2 text-[13px] ${
              mode === "signin" ? "active active-accent" : ""
            }`}
          >
            <LogIn size={15} /> {t("account.signIn")}
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`segmented-item flex flex-1 items-center justify-center gap-2 py-2 text-[13px] ${
              mode === "signup" ? "active active-accent" : ""
            }`}
          >
            <UserPlus size={15} /> {t("account.signUp")}
          </button>
        </div>

        <div className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="label">{t("account.username")}</label>
              <div className="relative">
                <UserCircle2 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t("account.usernamePlaceholder")}
                  className="input pl-9"
                />
              </div>
            </div>
          )}
          <div>
            <label className="label">{t("account.email")}</label>
            <div className="relative">
              <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="input pl-9"
              />
            </div>
          </div>
          <div>
            <label className="label">{t("account.password")}</label>
            <div className="relative">
              <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && mode === "signin") void submit();
                }}
                placeholder="••••••••"
                className="input pl-9"
              />
            </div>
          </div>
          {mode === "signup" && (
            <div>
              <label className="label">{t("account.confirmPassword")}</label>
              <div className="relative">
                <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void submit();
                  }}
                  placeholder="••••••••"
                  className="input pl-9"
                />
              </div>
            </div>
          )}

          {errorKey && (
            <div className="flex items-center gap-2 rounded-lg bg-red-600/10 px-3 py-2.5 text-sm text-red-400">
              <AlertCircle size={15} className="shrink-0" />
              {t(errorKey)}
            </div>
          )}

          {mode === "signup" && (
            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <Info size={13} className="mt-0.5 shrink-0" />
              {t("account.localDataInfo")}
            </p>
          )}

          <Button
            className="w-full"
            onClick={() => void submit()}
            disabled={loading || !email.trim() || !password}
            icon={loading ? <Loader2 size={15} className="animate-spin" /> : undefined}
          >
            {mode === "signin" ? t("account.signIn") : t("account.createAccount")}
          </Button>

          <button
            type="button"
            onClick={() => setView("dashboard")}
            className="flex w-full items-center justify-center gap-1.5 text-xs text-muted transition hover:text-content"
          >
            {t("account.continueWithoutAccount")}
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      <div className="card p-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
          {t("account.localMode")}
        </p>
        <p className="mb-3 text-xs leading-relaxed text-muted">{t("account.localModeHint")}</p>
        <div className="space-y-2">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
            <Cloud size={14} className="mt-0.5 shrink-0 text-accent" />
            {t("account.tipOffline")}
          </p>
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-accent" />
            {t("account.tipFactoryReset")}
          </p>
        </div>
      </div>
    </div>
  );
}

function SignedIn() {
  const t = useT();
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const phase = useSyncStore((s) => s.phase);
  const pending = useSyncStore((s) => s.pending);
  const lastSyncAt = useSyncStore((s) => s.lastSyncAt);
  const syncError = useSyncStore((s) => s.error);
  const cloudConfigured = useAuthStore((s) => s.cloudConfigured);
  const lang = useSettingsStore((s) => s.settings.language);
  const toast = useUiStore((s) => s.toast);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const tasks = useTaskStore((s) => s.items.length);
  const projects = useProjectStore((s) => s.items.length);
  const notes = useNoteStore((s) => s.items.length);
  const quickNotes = useQuickNoteStore((s) => s.items.length);
  const groups = useNoteGroupStore((s) => s.items.length);
  const events = useCalendarStore((s) => s.items.length);
  const goals = useGoalStore((s) => s.items.length);
  const reminders = useReminderStore((s) => s.items.length);
  const sessions = useFocusStore((s) => s.sessions.length);
  const achievements = useAchievementStore((s) => s.items.length);

  const totalItems = useMemo(
    () =>
      tasks +
      projects +
      notes +
      quickNotes +
      groups +
      events +
      goals +
      reminders +
      sessions +
      achievements,
    [tasks, projects, notes, quickNotes, groups, events, goals, reminders, sessions, achievements],
  );

  if (!session) return null;

  const initial = (session.username || session.email || "U").slice(0, 1).toUpperCase();

  const statusInfo: { icon: ReactNode; text: string; color: string } = (() => {
    if (phase === "syncing") {
      return {
        icon: <Loader2 size={16} className="animate-spin" />,
        text: t("account.syncing"),
        color: "text-sky-400",
      };
    }
    if (phase === "offline") {
      return {
        icon: <CloudOff size={16} />,
        text: t("account.offline"),
        color: "text-amber-400",
      };
    }
    if (phase === "error") {
      return {
        icon: <AlertCircle size={16} />,
        text: `${t("account.syncError")}${syncError ? `: ${syncError}` : ""}`,
        color: "text-red-400",
      };
    }
    return {
      icon: <CheckCircle2 size={16} />,
      text: pending > 0 ? t("account.pendingChanges", { count: pending }) : t("account.allSynced"),
      color: pending > 0 ? "text-amber-400" : "text-emerald-400",
    };
  })();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="card p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-xl font-semibold text-accent">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold">{session.username}</h2>
            <p className="truncate text-sm text-muted">{session.email}</p>
          </div>
          <span
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              cloudConfigured
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-amber-500/15 text-amber-400"
            }`}
          >
            {cloudConfigured ? <Cloud size={12} /> : <HardDrive size={12} />}
            {cloudConfigured ? t("account.cloudBadge") : t("account.demoBadge")}
          </span>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-sm font-medium">{t("account.myData")}</p>
            <p className="flex items-center gap-2 text-sm">
              <span className={statusInfo.color}>{statusInfo.icon}</span>
              <span className={statusInfo.color}>{statusInfo.text}</span>
            </p>
            <p className="mt-2 text-xs text-muted">
              {t("account.lastSync")}:{" "}
              {lastSyncAt ? formatTimeAgo(new Date(lastSyncAt).toISOString(), lang) : t("account.never")}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t("account.itemsStored", { count: totalItems })}
            </p>
          </div>
          <Button
            variant="outline"
            icon={<RefreshCw size={14} />}
            onClick={() => void syncNow()}
            disabled={phase === "syncing"}
          >
            {t("account.syncNow")}
          </Button>
        </div>

        {!cloudConfigured && (
          <p className="mt-4 flex items-start gap-2 rounded-lg bg-amber-500/[0.07] px-3 py-2.5 text-xs leading-relaxed text-amber-300/90">
            <Info size={14} className="mt-0.5 shrink-0" />
            {t("account.cloudNotConfiguredHint")}
          </p>
        )}
      </div>

      <div className="card space-y-2.5 p-5">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Cloud size={14} className="mt-0.5 shrink-0 text-accent" />
          {t("account.tipOffline")}
        </p>
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-accent" />
          {t("account.tipFactoryReset")}
        </p>
      </div>

      <div className="flex justify-end">
        <Button variant="danger" icon={<LogOut size={15} />} onClick={() => setConfirmSignOut(true)}>
          {t("account.signOut")}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        title={t("account.signOutConfirmTitle")}
        text={t("account.signOutConfirmText")}
        confirmLabel={t("account.signOut")}
        cancelLabel={t("common.cancel")}
        onClose={() => setConfirmSignOut(false)}
        onConfirm={() => {
          void signOut().then(() => toast(t("account.signedOut"), "info"));
        }}
      />
    </div>
  );
}
