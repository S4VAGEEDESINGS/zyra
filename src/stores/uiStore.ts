import { create } from "zustand";
import type { SectionId } from "../types";
import { newId } from "../lib/ids";

export interface Toast {
  id: string;
  message: string;
  kind: "info" | "success" | "error";
  action?: { label: string; onClick: () => void };
}

export type QuickCaptureMode = "task" | "note";

interface UiState {
  view: SectionId;
  toasts: Toast[];
  searchOpen: boolean;
  taskProjectFilter: string | null;
  notificationsOpen: boolean;
  quickCapture: QuickCaptureMode | null;
  locked: boolean;
  zenMode: boolean;
  setLocked: (locked: boolean) => void;
  setZenMode: (zenMode: boolean) => void;
  setView: (view: SectionId) => void;
  toast: (message: string, kind?: Toast["kind"], action?: Toast["action"]) => void;
  dismissToast: (id: string) => void;
  setSearchOpen: (open: boolean) => void;
  setTaskProjectFilter: (projectId: string | null) => void;
  setNotificationsOpen: (open: boolean) => void;
  setQuickCapture: (mode: QuickCaptureMode | null) => void;
  closeOverlays: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  view: "dashboard",
  toasts: [],
  searchOpen: false,
  taskProjectFilter: null,
  notificationsOpen: false,
  quickCapture: null,
  locked: false,
  zenMode: false,

  setLocked: (locked) => set({ locked }),

  setZenMode: (zenMode) => set({ zenMode }),

  setView: (view) => set({ view }),

  setTaskProjectFilter: (taskProjectFilter) => set({ taskProjectFilter }),

  setNotificationsOpen: (open) =>
    set(
      open
        ? { notificationsOpen: true, searchOpen: false, quickCapture: null }
        : { notificationsOpen: false },
    ),

  setQuickCapture: (mode) =>
    set(
      mode !== null
        ? { quickCapture: mode, searchOpen: false, notificationsOpen: false }
        : { quickCapture: null },
    ),

  closeOverlays: () =>
    set({ searchOpen: false, quickCapture: null, notificationsOpen: false }),

  toast: (message, kind = "info", action) => {
    const id = newId("toast");
    set({ toasts: [...useUiStore.getState().toasts, { id, message, kind, action }] });
    window.setTimeout(
      () => {
        set({ toasts: useUiStore.getState().toasts.filter((t) => t.id !== id) });
      },
      action ? 6000 : 3200,
    );
  },

  dismissToast: (id) =>
    set({ toasts: useUiStore.getState().toasts.filter((t) => t.id !== id) }),

  setSearchOpen: (open) =>
    set(
      open
        ? { searchOpen: true, notificationsOpen: false, quickCapture: null }
        : { searchOpen: false },
    ),
}));
