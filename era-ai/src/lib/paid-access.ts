/**
 * Who may start work that costs Era money (plans, transcripts, renders, voices, clips) while Era is open to invited partners only.
 * One answer for every way in: the chat, the editor, the old pages, the API, connected assistants and work started ahead of a request.
 *   ERA_PAID_ACCESS  "everyone" opens it to all customers (the owner's decision, for the public launch). Anything else, also nothing or a
 *                    spelling mistake: administrators, the accounts with unlimited use, and the people in GENESIS_INVITED.
 * Whoever cannot be looked up is not let in.
 */
import { invitedPeople } from "./genesis/config.ts";

export const INVITED_ONLY = "Editing is open to invited partners only right now. Nothing was started and you haven't been charged.";
export type PaidPerson = { email: string | null; is_admin: boolean; unlimited: boolean };
type Env = Record<string, string | undefined>;

export const openToEveryone = (env: Env = process.env) => env.ERA_PAID_ACCESS?.trim() === "everyone";

export function mayStart(p: PaidPerson | null, env: Env = process.env): boolean {
  if (!p) return false;
  if (openToEveryone(env) || p.is_admin === true || p.unlimited === true) return true;
  const email = p.email?.trim().toLowerCase() ?? "";
  return email !== "" && invitedPeople(env.GENESIS_INVITED, env.GENESIS_INVITED_MOST).has(email);
}
