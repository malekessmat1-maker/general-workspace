import type { GenesisConfig } from "../config.ts";
import { forward, type Allowed } from "../gateway.ts";
import { askClaude, chatConfig, LONGEST, type Asked, type ChatConfig } from "./ask.ts";
import { MARK } from "./contract.ts";

/**
 * A message from the chat box. The engine has the first and the last word: it answers questions from its own records, looks whether this
 * customer agreed, keeps private details here, sets the most a call can cost aside in its book, and only then gives a permission for one
 * call. What goes to Claude is the customer's own text out of this request, never anything the engine sent. The answer goes back to the
 * engine, which checks it against the message. Without a permission, a key or the switch, the engine reads the message by itself.
 */
type Doc = Record<string, unknown>;
type Asker = (message: string, model: string, cfg: ChatConfig) => Promise<Asked>;

const REVISE = /^projects\/[^/]+\/revise$/;
const PASS = /^[A-Za-z0-9_-]{20,64}$/;
const MAX_JSON = 32_000;
const refuse = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const BROKEN = "The editor is not reachable right now. Try again in a minute.";

/** Is this one of the two calls that have to do with Claude? */
export const chatCall = (ok: Allowed) => (ok.rule.method === "POST" && REVISE.test(ok.path)) || (ok.rule.method === "GET" && ok.path === "chat/consent");

export async function relay(
  req: Request, ok: Allowed, cfg: GenesisConfig, accountId: string,
  chat: ChatConfig | null = chatConfig(), ask: Asker = askClaude, fetcher: typeof fetch = fetch,
): Promise<Response> {
  const carry = (r: Request, to: Allowed) => forward(r, to, cfg, accountId, fetcher);
  if (ok.rule.method === "GET") {
    const r = await carry(req, ok);
    const said = r.ok ? ((await r.json().catch(() => null)) as Doc | null) : null;
    return said ? Response.json({ ...said, available: said.available === true && chat !== null }, { headers: { "Cache-Control": "no-store" } }) : r;
  }
  const raw = await req.text();
  if (raw.length > MAX_JSON) return refuse(413, "That is too long.");
  let body: Doc;
  try {
    const x: unknown = JSON.parse(raw || "{}");
    if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error("no object");
    body = { ...(x as Doc) };
  } catch {
    return refuse(400, "Invalid request body.");
  }
  const message = typeof body.request === "string" ? body.request : "";
  // only this server may say that a reader stands by, and only for words that were typed and are about the whole film
  const may = chat !== null && body.typed === true && body.selection == null && message.length > 0 && message.length <= LONGEST;
  delete body.typed;
  delete body.reader;
  const again = (path: string, b: Doc, signal?: AbortSignal) =>
    carry(new Request(req.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b), signal }), { ...ok, path });
  const first = await again(ok.path, may ? { ...body, typed: true, reader: MARK } : body, req.signal);
  if (!first.ok) return first;
  const said = (await first.clone().json().catch(() => null)) as Doc | null;
  if (said?.status !== "read") return first;
  if (!may || !chat || typeof said.pass !== "string" || !PASS.test(said.pass)) return refuse(502, BROKEN); // nobody offered to read
  const got = await ask(message, String(said.model ?? ""), chat).catch((): Asked => ({ outcome: "failed", why: "failed", unpaid: false }));
  console.info(JSON.stringify({ evt: "genesis_chat", why: got.outcome === "answered" ? got.stop : got.why, ...(got.outcome === "answered" ? { in: got.tokens_in, out: got.tokens_out } : {}) }));
  // whoever left the page meanwhile has still been served: the engine is told what the call cost
  const last = await again(ok.path.replace(/revise$/, "reading"), { pass: said.pass, ...got });
  const end = last.ok ? ((await last.clone().json().catch(() => null)) as Doc | null) : null;
  return end?.status === "read" ? refuse(502, BROKEN) : last; // one message, one call
}
