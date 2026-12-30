import { useEffect, useRef, useState } from "react";
import { TitleBar } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { Toasts } from "./components/Toasts";
import { SearchModal } from "./components/SearchModal";
import { QuickCaptureModal } from "./components/QuickCaptureModal";
import { NotificationsPanel } from "./components/NotificationsPanel";
import { LockScreen } from "./components/LockScreen";
import { UpdateBanner } from "./components/UpdateBanner";
import { useUpdateStore } from "./stores/updateStore";
import { Dashboard } from "./views/Dashboard";
import { ProjectsView } from "./views/ProjectsView";
import { CalendarView } from "./views/CalendarView";
import { NotesView } from "./views/NotesView";
import { FriendsView } from "./views/FriendsView";
import { ChangelogView } from "./views/ChangelogView";
import { WhatsNewModal } from "./components/WhatsNewModal";
import { GoalsView } from "./views/GoalsView";
import { FocusView } from "./views/FocusView";
import { StatisticsView } from "./views/StatisticsView";
import { ToolsView } from "./views/ToolsView";
import { SettingsView } from "./views/SettingsView";
import { AccountView } from "./views/AccountView";
import { PersonalizeView } from "./views/PersonalizeView";
import { initRepository, onRepoEvent, repo } from "./lib/repo";
import { isTauri } from "./lib/env";
import { matchesShortcut } from "./lib/shortcuts";
import { hydrateAll } from "./stores/hydrate";
import { useAuthStore } from "./stores/authStore";
import { useStatsStore } from "./stores/statsStore";
import { useSettingsStore } from "./stores/settingsStore";
import { useUiStore } from "./stores/uiStore";
import { useFocusStore } from "./stores/focusStore";
import { startSyncEngine } from "./sync/syncEngine";
import { checkDueReminders } from "./stores/reminderStore";
import { checkDueEvents } from "./stores/calendarStore";
import { useCollabStore } from "./stores/collabStore";
import { useFriendsStore } from "./stores/friendsStore";
import { cleanupExpiredQuickNotes } from "./stores/noteStore";
import { sendNotification } from "./lib/notify";
import { translate } from "./lib/i18n";
import type { SectionId } from "./types";

let trayNoticeShown = false;

function ViewSwitch({ view }: { view: SectionId }) {
  switch (view) {
    case "dashboard":
      return <Dashboard />;
    case "personalize":
      return <PersonalizeView />;
    case "projects":
      return <ProjectsView />;
    case "calendar":
      return <CalendarView />;
    case "notes":
      return <NotesView />;
    case "friends":
      return <FriendsView />;
    case "changelog":
      return <ChangelogView />;
    case "goals":
      return <GoalsView />;
    case "focus":
      return <FocusView />;
    case "statistics":
      return <StatisticsView />;
    case "tools":
      return <ToolsView />;
    case "settings":
      return <SettingsView />;
    case "account":
      return <AccountView />;
    default:
      return <Dashboard />;
  }
}

export default function App() {
  const [booted, setBooted] = useState(false);
  const view = useUiStore((s) => s.view);
  const locked = useUiStore((s) => s.locked);
  const zenMode = useUiStore((s) => s.zenMode);
  const session = useAuthStore((s) => s.session);
  const hydrateTimer = useRef<number | null>(null);
  const bootedRef = useRef(false);

  useEffect(() => {
    if (booted) {
      void useCollabStore.getState().load();
      void useFriendsStore.getState().load();
    }
  }, [session?.userId, booted]);

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;

    let disposed = false;
    const cleanups: (() => void)[] = [];

    const scheduleHydrate = () => {
      if (hydrateTimer.current !== null) window.clearTimeout(hydrateTimer.current);
      hydrateTimer.current = window.setTimeout(() => {
        hydrateTimer.current = null;
        void hydrateAll();
      }, 250);
    };

    const boot = async () => {
      await initRepository();
      if (disposed) return;
      await hydrateAll();
      if (disposed) return;

      const offRepo = onRepoEvent((event) => {
        if (event === "remote" || event === "cleared") scheduleHydrate();
      });
      cleanups.push(offRepo);

      cleanups.push(startSyncEngine());

      await useAuthStore.getState().init();
      if (disposed) return;
      await useStatsStore.getState().touchDay();
      await checkDueReminders();
      await checkDueEvents();
      await cleanupExpiredQuickNotes();
      void useCollabStore.getState().load();
      void useFriendsStore.getState().load();

      const settingsNow = useSettingsStore.getState().settings;
      if (settingsNow.pinEnabled && settingsNow.pinHash) {
        useUiStore.getState().setLocked(true);
      }

      const firstRun = await repo.getMeta("welcomeShown");
      const sessionNow = useAuthStore.getState().session;
      if (!firstRun) {
        await repo.setMeta("welcomeShown", "1");
        if (!sessionNow) useUiStore.getState().setView("account");
      }

      if (isTauri()) {
        import("@tauri-apps/api/event")
          .then(({ listen }) =>
            listen("zyra://quick-capture", () => {
              const ui = useUiStore.getState();
              if (ui.locked) return;
              ui.setQuickCapture("task");
            }),
          )
          .then((unlisten) => {
            if (disposed) unlisten();
            else cleanups.push(unlisten);
          })
          .catch((err) => console.warn("quick-capture listener failed", err));

        import("@tauri-apps/api/window")
          .then(({ getCurrentWindow }) => {
            const win = getCurrentWindow();
            return win.onCloseRequested(async (event) => {
              const st = useSettingsStore.getState().settings;
              if (st.closeToTray) {
                event.preventDefault();
                await win.hide();
                if (!trayNoticeShown) {
                  trayNoticeShown = true;
                  if (st.notifications) {
                    void sendNotification(
                      translate(st.language, "tray.backgroundTitle"),
                      translate(st.language, "tray.backgroundBody"),
                    );
                  }
                }
              }
            });
          })
          .then((unlisten) => {
            if (disposed) unlisten();
            else cleanups.push(unlisten);
          })
          .catch((err) => console.warn("close-to-tray listener failed", err));
      }

      // Automatic update checks: on start, periodically, and whenever the
      // window becomes visible/focused again (e.g. after tray or tray icon).
      const triggerAutoUpdateCheck = () => {
        if (!disposed) void useUpdateStore.getState().checkAuto(60000);
      };
      window.setTimeout(() => {
        if (!disposed) void useUpdateStore.getState().checkAuto(0);
      }, 3500);
      const updateInterval = window.setInterval(triggerAutoUpdateCheck, 5 * 60 * 1000);
      cleanups.push(() => window.clearInterval(updateInterval));
      const onWindowFocus = () => triggerAutoUpdateCheck();
      const onVisibility = () => {
        if (document.visibilityState === "visible") triggerAutoUpdateCheck();
      };
      window.addEventListener("focus", onWindowFocus);
      document.addEventListener("visibilitychange", onVisibility);
      cleanups.push(() => window.removeEventListener("focus", onWindowFocus));
      cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));
      if (isTauri()) {
        import("@tauri-apps/api/window")
          .then(({ getCurrentWindow }) =>
            getCurrentWindow().onFocusChanged(({ payload }) => {
              if (payload) triggerAutoUpdateCheck();
            }),
          )
          .then((unlisten) => {
            if (disposed) unlisten();
            else cleanups.push(unlisten);
          })
          .catch((err) => console.warn("update focus listener failed", err));
      }

      if (!disposed) {
        setBooted(true);
      }
    };
    void boot();

    const reminderInterval = window.setInterval(() => {
      void checkDueReminders();
      void checkDueEvents();
    }, 20000);
    cleanups.push(() => window.clearInterval(reminderInterval));

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("[data-shortcut-recorder]")) return;
      const ui = useUiStore.getState();
      if (ui.locked) return;
      if (e.key === "Escape") {
        if (ui.searchOpen || ui.quickCapture !== null || ui.notificationsOpen) {
          ui.closeOverlays();
          return;
        }
        if (ui.zenMode) {
          ui.setZenMode(false);
          return;
        }
      }
      const shortcuts = useSettingsStore.getState().settings.shortcuts;
      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (matchesShortcut(e, shortcuts.search)) {
        e.preventDefault();
        ui.setSearchOpen(!ui.searchOpen);
        return;
      }
      if (matchesShortcut(e, shortcuts.newTask)) {
        e.preventDefault();
        ui.setQuickCapture("task");
        return;
      }
      const overlayOpen = ui.searchOpen || ui.quickCapture !== null || ui.notificationsOpen;
      if (overlayOpen || typing) return;

      if (matchesShortcut(e, shortcuts.toggleSidebar)) {
        e.preventDefault();
        const store = useSettingsStore.getState();
        void store.update({ sidebarCollapsed: !store.settings.sidebarCollapsed });
      } else if (matchesShortcut(e, shortcuts.dashboard)) {
        e.preventDefault();
        ui.setView("dashboard");
      } else if (matchesShortcut(e, shortcuts.calendar)) {
        e.preventDefault();
        ui.setView("calendar");
      } else if (matchesShortcut(e, shortcuts.notes)) {
        e.preventDefault();
        ui.setView("notes");
      } else if (matchesShortcut(e, shortcuts.focusMode)) {
        e.preventDefault();
        ui.setView("focus");
        useFocusStore.getState().start();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    cleanups.push(() => window.removeEventListener("keydown", onKeyDown));

    return () => {
      disposed = true;
      if (hydrateTimer.current !== null) window.clearTimeout(hydrateTimer.current);
      cleanups.forEach((fn) => fn());
    };
  }, []);

  if (!booted) {
    return (
      <div className="app-bg-glow flex h-full flex-col items-center justify-center gap-5 overflow-hidden">
        <div className="relative">
          <div className="absolute inset-0 rounded-3xl bg-accent/35 blur-2xl" />
          <img
            src="/icon.png"
            alt="ZYRA"
            className="splash-icon relative h-20 w-20 rounded-[22px]"
          />
        </div>
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.44em] text-content">ZYRA</p>
          <p className="mt-1.5 text-[11px] tracking-wide text-muted/70">Productivity Suite</p>
        </div>
        <div className="h-1 w-44 overflow-hidden rounded-full bg-white/[0.08]">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-accent" />
        </div>
      </div>
    );
  }

  if (zenMode) {
    return (
      <div className="app-bg-glow flex h-full flex-col overflow-hidden">
        <div className="relative z-[1] min-h-0 flex-1 overflow-y-auto p-6">
          <div className="mx-auto h-full max-w-3xl">
            <FocusView />
          </div>
        </div>
        <Toasts />
        <SearchModal />
        <QuickCaptureModal />
        <NotificationsPanel />
        <UpdateBanner />
        <WhatsNewModal />
        {locked && <LockScreen />}
      </div>
    );
  }

  return (
    <div className="app-bg-glow flex h-full flex-col overflow-hidden">
      <TitleBar />
      <div className="relative z-[1] flex min-h-0 flex-1 gap-3 p-3 pt-0">
        <Sidebar />
        <main className="relative min-w-0 flex-1 overflow-hidden rounded-[24px] border border-white/[0.055] bg-white/[0.012]">
          <div key={view} className="animate-view-in h-full overflow-y-auto px-7 py-5">
            <ViewSwitch view={view} />
          </div>
        </main>
      </div>
      <Toasts />
      <SearchModal />
      <QuickCaptureModal />
      <NotificationsPanel />
      <UpdateBanner />
      <WhatsNewModal />
      {locked && <LockScreen />}
    </div>
  );
}
