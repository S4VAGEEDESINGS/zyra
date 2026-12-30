import { LocalStubFriendsProvider, type FriendsProvider } from "./friends";
import { SupabaseFriendsProvider } from "./supabaseFriendsProvider";

function readEnv(): { url: string; key: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (url && key) return { url, key };
  return null;
}

let instance: FriendsProvider | null = null;

export function getFriendsProvider(): FriendsProvider {
  if (!instance) {
    const env = readEnv();
    instance = env
      ? new SupabaseFriendsProvider(env.url, env.key)
      : new LocalStubFriendsProvider();
  }
  return instance;
}
