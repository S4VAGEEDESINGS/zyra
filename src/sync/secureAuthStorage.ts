import { repo } from "../lib/repo";

const PREFIX = "supabase:auth:";

/**
 * Storage adapter for supabase-js auth sessions. Values end up in the
 * encrypted local repository (AES-GCM + OS-protected key) instead of raw
 * localStorage, so refresh tokens are never written in plaintext.
 */
export const secureAuthStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const value = await repo.getMeta(`${PREFIX}${key}`);
      return value && value.length > 0 ? value : null;
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    await repo.setMeta(`${PREFIX}${key}`, value);
  },
  async removeItem(key: string): Promise<void> {
    await repo.setMeta(`${PREFIX}${key}`, "");
  },
};
