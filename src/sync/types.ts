import type { StoredItem } from "../types";

export interface Session {
  userId: string;
  email: string;
  username: string;
  provider: "local" | "supabase";
}

export type AuthErrorCode =
  | "invalid_credentials"
  | "email_in_use"
  | "invalid_email"
  | "weak_password"
  | "network"
  | "unknown";

export class AuthError extends Error {
  constructor(public code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = "AuthError";
  }
}

export interface SyncProvider {
  kind: "local" | "supabase";
  configured: boolean;
  signUp: (email: string, password: string, username: string) => Promise<Session>;
  signIn: (email: string, password: string) => Promise<Session>;
  signOut: () => Promise<void>;
  restoreSession: () => Promise<Session | null>;
  pull: (since: number) => Promise<StoredItem[]>;
  push: (items: StoredItem[]) => Promise<void>;
}
