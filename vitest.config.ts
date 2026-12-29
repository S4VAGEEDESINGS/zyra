import { defineConfig } from "vitest/config";

// Tests must always use the local/demo providers, never the real Supabase project
// configured in .env.local for the app build.
export default defineConfig({
  define: {
    "import.meta.env.VITE_SUPABASE_URL": '""',
    "import.meta.env.VITE_SUPABASE_ANON_KEY": '""',
  },
  test: {
    environment: "node",
  },
});
