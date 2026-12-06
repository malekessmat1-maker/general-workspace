// Stand-in for @supabase/supabase-js on Cloudflare: Era runs with ERA_BACKEND=convex there (src/lib/backend.ts).
import { unavailable } from "./unavailable";

export const createClient = (): never => unavailable("Supabase (Era runs on Convex here)");
