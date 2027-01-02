// Stand-in for @supabase/ssr on Cloudflare: Era runs with ERA_BACKEND=convex there (src/lib/backend.ts).
import { unavailable } from "./unavailable";

export const createServerClient = (): never => unavailable("Supabase (Era runs on Convex here)");
export const createBrowserClient = (): never => unavailable("Supabase (Era runs on Convex here)");
