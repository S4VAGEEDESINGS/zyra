import { create } from "zustand";
import { repo } from "../lib/repo";
import type { TKey } from "../lib/i18n";
import {
  getProvider,
  isCloudConfigured,
  setActiveSession,
  syncNow,
} from "../sync/syncEngine";
import { AuthError, type Session } from "../sync/types";
import { useSyncStore } from "./syncStore";

function mapError(err: unknown): TKey {
  if (err instanceof AuthError) {
    switch (err.code) {
      case "invalid_credentials":
        return "account.invalidCredentials";
      case "email_in_use":
        return "account.emailInUse";
      case "invalid_email":
        return "account.invalidEmail";
      case "weak_password":
        return "account.passwordMin";
      default:
        return "toast.errorGeneric";
    }
  }
  return "toast.errorGeneric";
}

interface AuthState {
  session: Session | null;
  ready: boolean;
  loading: boolean;
  error: TKey | null;
  cloudConfigured: boolean;
  init: () => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  ready: false,
  loading: false,
  error: null,
  cloudConfigured: isCloudConfigured(),

  async init() {
    const provider = getProvider();
    let session: Session | null = null;
    try {
      session = await provider.restoreSession();
    } catch {
      session = null;
    }
    setActiveSession(session);
    const last = await repo.getMeta("sync:lastSyncAt");
    if (session && last) {
      useSyncStore.setState({ lastSyncAt: Number(last) });
    }
    set({ session, ready: true });
    if (session) void syncNow();
  },

  async signUp(email, password, username) {
    set({ loading: true, error: null });
    try {
      const provider = getProvider();
      const session = await provider.signUp(email.trim(), password, username);
      setActiveSession(session);
      set({ session });
      // Local data already on this device is uploaded to the new account.
      await syncNow();
      set({ loading: false });
      return true;
    } catch (err) {
      set({ loading: false, error: mapError(err) });
      return false;
    }
  },

  async signIn(email, password) {
    set({ loading: true, error: null });
    try {
      const provider = getProvider();
      const session = await provider.signIn(email.trim(), password);
      setActiveSession(session);
      set({ session });

      const remote = await provider.pull(0);
      if (remote.length > 0) {
        // Existing account data replaces guest data on this device.
        await repo.replaceWithRemote(remote);
        const maxTs = remote.reduce((m, r) => Math.max(m, r.updatedAt), 0);
        const now = Date.now();
        await repo.setMeta(`sync:last:${session.userId}`, String(maxTs));
        await repo.setMeta("sync:lastSyncAt", String(now));
        useSyncStore.setState({ phase: "synced", pending: 0, lastSyncAt: now, error: null });
      } else {
        await syncNow();
      }
      set({ loading: false });
      return true;
    } catch (err) {
      setActiveSession(null);
      set({ loading: false, error: mapError(err) });
      return false;
    }
  },

  async signOut() {
    try {
      await getProvider().signOut();
    } catch {
      /* ignore network errors on logout */
    }
    setActiveSession(null);
    await repo.clearItems();
    useSyncStore.setState({ lastSyncAt: null, error: null });
    set({ session: null, error: null });
  },

  clearError() {
    set({ error: null });
  },
}));
