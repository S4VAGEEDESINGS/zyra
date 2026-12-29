import { LocalStubCollabProvider, type CollabProvider } from "./collab";
import { SupabaseCollabProvider } from "./supabaseCollabProvider";

function readEnv(): { url: string; key: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (url && key) return { url, key };
  return null;
}

let instance: CollabProvider | null = null;

export function getCollabProvider(): CollabProvider {
  if (!instance) {
    const env = readEnv();
    instance = env
      ? new SupabaseCollabProvider(env.url, env.key)
      : new LocalStubCollabProvider();
  }
  return instance;
}
