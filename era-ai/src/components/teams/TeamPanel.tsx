"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, Loader2, Plus, ShieldCheck, Trash2, Users, X } from "lucide-react";

type Member = { id: string; role: "owner" | "editor" | "reviewer"; status: "invited" | "active"; name: string | null; email: string | null; joined_at: string | null; is_owner: boolean; is_me: boolean };
type Rules = {
  fonts: string[]; colors: string[]; colorTolerance: number; logo: { required: boolean; position: string }; bannedWords: string[]; disclaimers: string[]; enforce: "warn" | "block";
};
type Kit = { primary: string; secondary: string; accent: string; text: string; fontFamily: string; bodyFont: string; logoKey: string | null } | null;
type Team = { id: string; name: string; role: Member["role"]; no_training: boolean; brand_kit: Kit; brand_rules: Rules | null; created_at: string; members: Member[] };
type State = { current: Team | null; teams: { id: string; name: string; role: string }[]; invites: { id: string; team: string; role: string }[]; owns_team: boolean };

const FONTS: Record<string, string> = { inter: "Inter", anton: "Anton", montserrat: "Montserrat", archivo: "Archivo", serif: "Serif" };
const POSITIONS: Record<string, string> = { any: "Anywhere", "top-left": "Top left", "top-right": "Top right", "bottom-left": "Bottom left", "bottom-right": "Bottom right" };
const EMPTY_RULES: Rules = { fonts: [], colors: [], colorTolerance: 12, logo: { required: false, position: "any" }, bannedWords: [], disclaimers: [], enforce: "warn" };

async function send(url: string, method: string, body?: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
  const data = ((await res?.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  return { ok: Boolean(res?.ok), data };
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 rounded-2xl border border-line p-5 md:p-6">
      <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Teams for brands and agencies: members and roles, the team's brand kit and rules, data choices, activity. */
export function TeamPanel() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await send("/api/teams", "GET");
    if (!r.ok) return setError((r.data.error as string) ?? "Your team can’t be loaded right now.");
    setState(r.data as unknown as State);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the team once, from the server
  useEffect(() => void load(), [load]);

  if (error) return <p className="mt-8 text-sm text-danger">{error}</p>;
  if (!state) return <Loader2 className="mt-10 size-5 animate-spin text-muted" aria-label="Loading" />;

  return (
    <>
      {state.invites.length > 0 && <Invites invites={state.invites} onDone={load} />}
      {state.current ? <TeamView team={state.current} others={state.teams.filter((t) => t.id !== state.current!.id)} onChanged={load} /> : <CreateTeam onDone={load} />}
    </>
  );
}

function Invites({ invites, onDone }: { invites: State["invites"]; onDone: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Section title="Invitations">
      <ul className="space-y-2">
        {invites.map((i) => (
          <li key={i.id} className="flex items-center gap-3">
            <span className="flex-1 text-sm">Join <b>{i.team}</b> as {i.role === "editor" ? "an editor" : "a reviewer"}</span>
            <button type="button" onClick={async () => { const r = await send("/api/teams/accept", "POST", { inviteId: i.id }); setMsg(r.ok ? null : (r.data.error as string)); onDone(); }}
              className="h-9 rounded-full bg-ink px-4 text-sm text-bg">Accept</button>
          </li>
        ))}
      </ul>
      {msg && <p className="mt-2 text-sm text-danger">{msg}</p>}
    </Section>
  );
}

function CreateTeam({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Section title="Create a team" note="Invite editors and reviewers, share videos for review, and keep one brand kit with rules every video is checked against.">
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await send("/api/teams", "POST", { name });
        setBusy(false);
        if (!r.ok) return setMsg(r.data.error as string);
        onDone();
      }}>
        <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required placeholder="Team or brand name" className="h-11 flex-1 rounded-full border border-line-strong bg-bg px-4" />
        <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 font-medium text-on-accent disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Users className="size-4" aria-hidden />} Create team
        </button>
      </form>
      {msg && <p className="mt-2 text-sm text-danger">{msg}</p>}
    </Section>
  );
}

function TeamView({ team, others, onChanged }: { team: Team; others: State["teams"]; onChanged: () => void }) {
  const owner = team.role === "owner";
  const canEdit = team.role !== "reviewer";
  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{team.name}</h2>
        <span className="rounded-full bg-raised px-2.5 py-1 text-xs text-ink-2">You’re {team.role === "owner" ? "the owner" : team.role === "editor" ? "an editor" : "a reviewer"}</span>
        {team.no_training && <span className="inline-flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-xs text-ink-2"><ShieldCheck className="size-3.5" aria-hidden /> Footage never used for training</span>}
        {others.length > 0 && <span className="text-sm text-muted">Also on: {others.map((o) => o.name).join(", ")}</span>}
      </div>
      <MembersSection team={team} owner={owner} canInvite={canEdit} onChanged={onChanged} />
      <BrandSection team={team} canEdit={canEdit} onChanged={onChanged} />
      <DataSection team={team} owner={owner} onChanged={onChanged} />
      <ActivitySection teamId={team.id} />
    </>
  );
}

function MembersSection({ team, owner, canInvite, onChanged }: { team: Team; owner: boolean; canInvite: boolean; onChanged: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "reviewer">("reviewer");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setLink(null);
    const r = await send("/api/teams/invite", "POST", { workspaceId: team.id, email, role });
    setBusy(false);
    if (!r.ok) return setMsg(r.data.error as string);
    setEmail("");
    if (r.data.url) setLink(r.data.url as string);
    else setMsg("Invite sent.");
    onChanged();
  }

  return (
    <Section title="People" note="Owner: everything. Editors: share videos, edit the brand kit and rules, invite reviewers. Reviewers: watch and comment on the team’s videos.">
      <ul className="divide-y divide-line rounded-xl border border-line">
        {team.members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{m.name ?? m.email ?? "Invited"}</p>
              <p className="truncate text-xs text-muted">{m.status === "invited" ? `Invited${m.email ? ` · ${m.email}` : ""}` : m.email ?? ""}</p>
            </div>
            {owner && !m.is_owner && m.status === "active" ? (
              <select aria-label="Role" value={m.role} onChange={async (e) => { await send("/api/teams/members", "PATCH", { workspaceId: team.id, memberId: m.id, role: e.target.value }); onChanged(); }}
                className="h-9 rounded-full border border-line-strong bg-bg px-3 text-sm">
                <option value="editor">Editor</option>
                <option value="reviewer">Reviewer</option>
              </select>
            ) : (
              <span className="text-sm capitalize text-muted">{m.role}</span>
            )}
            {owner && !m.is_owner && (
              <button type="button" aria-label={m.status === "invited" ? "Cancel invite" : "Remove"} title={m.status === "invited" ? "Cancel invite" : "Remove"}
                onClick={async () => { if (!confirm(m.status === "invited" ? "Cancel this invite?" : `Remove ${m.name ?? m.email} from the team?`)) return; await send("/api/teams/members", "DELETE", { workspaceId: team.id, memberId: m.id }); onChanged(); }}
                className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-danger"><X className="size-4" /></button>
            )}
          </li>
        ))}
      </ul>
      {canInvite && (
        <form onSubmit={invite} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="name@company.com" className="h-11 flex-1 rounded-full border border-line-strong bg-bg px-4" />
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as "editor" | "reviewer")} className="h-11 rounded-full border border-line-strong bg-bg px-4">
            {owner && <option value="editor">Editor</option>}
            <option value="reviewer">Reviewer</option>
          </select>
          <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-bg disabled:opacity-50">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />} Invite
          </button>
        </form>
      )}
      {link && (
        <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
          <p>Email isn’t set up, so send them this invite link yourself (it works once, for 14 days):</p>
          <div className="mt-2 flex gap-2">
            <input readOnly value={link} className="h-9 min-w-0 flex-1 rounded-full border border-line-strong bg-bg px-3 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-3 text-bg">{copied ? <Check className="size-4" /> : <Copy className="size-4" />}</button>
          </div>
        </div>
      )}
      {msg && <p className="mt-2 text-sm text-ink-2" role="status">{msg}</p>}
      {!owner && (
        <button type="button" onClick={async () => { const me = team.members.find((m) => m.is_me); if (!me || !confirm(`Leave ${team.name}?`)) return; await send("/api/teams/members", "DELETE", { workspaceId: team.id, memberId: me.id }); onChanged(); }}
          className="mt-4 text-sm text-muted underline underline-offset-2 hover:text-danger">Leave this team</button>
      )}
    </Section>
  );
}

const lines = (s: string) => s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);

function BrandSection({ team, canEdit, onChanged }: { team: Team; canEdit: boolean; onChanged: () => void }) {
  const [rules, setRules] = useState<Rules>(team.brand_rules ?? EMPTY_RULES);
  const [banned, setBanned] = useState((team.brand_rules?.bannedWords ?? []).join("\n"));
  const [disc, setDisc] = useState((team.brand_rules?.disclaimers ?? []).join("\n"));
  const [newColor, setNewColor] = useState("#FF5A1F");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const kit = team.brand_kit;

  async function save(useMyKit = false) {
    setBusy(true);
    setMsg(null);
    const body = { workspaceId: team.id, useMyKit, rules: { ...rules, bannedWords: lines(banned), disclaimers: disc.split("\n").map((x) => x.trim()).filter(Boolean) } };
    const r = await send("/api/teams/brand", "PUT", body);
    setBusy(false);
    setMsg(r.ok ? (useMyKit ? "Your brand kit is now the team’s." : "Saved. Every render is checked against these rules.") : (r.data.error as string));
    if (r.ok) onChanged();
  }

  return (
    <Section title="Brand kit and rules" note="Every video the team renders is checked against these rules first. “Ask first” warns and lets you render anyway; “Must follow” won’t render until the edit is fixed.">
      <div className="flex flex-wrap items-center gap-3">
        {kit ? (
          <>
            <div className="flex gap-1.5">{[kit.primary, kit.secondary, kit.accent, kit.text].map((c, i) => <span key={i} title={c} className="size-7 rounded-full border border-line" style={{ background: c }} />)}</div>
            <span className="text-sm text-muted">{kit.fontFamily} / {kit.bodyFont}{kit.logoKey ? " · logo" : " · no logo"}</span>
          </>
        ) : (
          <span className="text-sm text-muted">No team brand kit yet.</span>
        )}
        {canEdit && (
          <button type="button" onClick={() => void save(true)} disabled={busy} className="ms-auto h-9 rounded-full border border-line-strong px-4 text-sm hover:border-ink">Use my brand kit for the team</button>
        )}
      </div>

      <fieldset disabled={!canEdit} className="mt-6 grid gap-5 md:grid-cols-2">
        <div>
          <p className="text-sm font-medium">Allowed fonts <span className="font-normal text-muted">(none ticked: any)</span></p>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(FONTS).map(([id, label]) => {
              const on = rules.fonts.includes(id);
              return (
                <button key={id} type="button" aria-pressed={on} onClick={() => setRules({ ...rules, fonts: on ? rules.fonts.filter((f) => f !== id) : [...rules.fonts, id] })}
                  className={`h-9 rounded-full border px-3 text-sm ${on ? "border-ink bg-ink text-bg" : "border-line-strong"}`}>{label}</button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="text-sm font-medium">Brand palette <span className="font-normal text-muted">(empty: any colour)</span></p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {rules.colors.map((c) => (
              <button key={c} type="button" title={`Remove ${c}`} onClick={() => setRules({ ...rules, colors: rules.colors.filter((x) => x !== c) })}
                className="group relative size-8 rounded-full border border-line" style={{ background: c }}>
                <X className="absolute inset-0 m-auto size-3.5 text-white opacity-0 drop-shadow group-hover:opacity-100" aria-hidden />
              </button>
            ))}
            <input type="color" aria-label="Colour" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="size-8 cursor-pointer rounded-full border border-line bg-transparent" />
            <button type="button" onClick={() => !rules.colors.includes(newColor.toUpperCase()) && rules.colors.length < 24 && setRules({ ...rules, colors: [...rules.colors, newColor.toUpperCase()] })}
              className="h-8 rounded-full border border-line-strong px-3 text-sm">Add</button>
          </div>
          {rules.colors.length > 0 && (
            <label className="mt-3 block text-sm text-muted">How close a colour must be: {rules.colorTolerance}
              <input type="range" min={2} max={40} value={rules.colorTolerance} onChange={(e) => setRules({ ...rules, colorTolerance: Number(e.target.value) })} className="mt-1 w-full accent-[var(--accent)]" />
            </label>
          )}
        </div>
        <div>
          <p className="text-sm font-medium">Logo</p>
          <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={rules.logo.required} onChange={(e) => setRules({ ...rules, logo: { ...rules.logo, required: e.target.checked } })} className="size-4 accent-[var(--accent)]" /> Every video must show the logo</label>
          <label className="mt-2 block text-sm text-muted">Preferred placement
            <select value={rules.logo.position} onChange={(e) => setRules({ ...rules, logo: { ...rules.logo, position: e.target.value } })} className="mt-1 h-9 w-full rounded-full border border-line-strong bg-bg px-3 text-ink">
              {Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        <div>
          <p className="text-sm font-medium">When a video breaks a rule</p>
          <div className="mt-2 flex gap-2">
            {(["warn", "block"] as const).map((e) => (
              <button key={e} type="button" aria-pressed={rules.enforce === e} onClick={() => setRules({ ...rules, enforce: e })}
                className={`h-9 rounded-full border px-4 text-sm ${rules.enforce === e ? "border-ink bg-ink text-bg" : "border-line-strong"}`}>{e === "warn" ? "Ask first" : "Must follow"}</button>
            ))}
          </div>
        </div>
        <label className="text-sm font-medium">Banned words and phrases
          <textarea value={banned} onChange={(e) => setBanned(e.target.value)} rows={3} placeholder={"One per line, e.g.\ncheap\nguaranteed"} className="mt-1 w-full rounded-xl border border-line-strong bg-bg p-3 font-normal" />
        </label>
        <label className="text-sm font-medium">Lines that must be on screen
          <textarea value={disc} onChange={(e) => setDisc(e.target.value)} rows={3} placeholder={"One per line, e.g.\n#ad\nResults may vary."} className="mt-1 w-full rounded-xl border border-line-strong bg-bg p-3 font-normal" />
        </label>
      </fieldset>
      {canEdit && (
        <div className="mt-5 flex items-center gap-3">
          <button type="button" onClick={() => void save()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent disabled:opacity-50">
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Save rules
          </button>
          {msg && <p className="text-sm text-ink-2" role="status">{msg}</p>}
        </div>
      )}
    </Section>
  );
}

function DataSection({ team, owner, onChanged }: { team: Team; owner: boolean; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmName, setConfirmName] = useState("");
  return (
    <Section title="Your data" note="What Era keeps for this team, and your choices about it.">
      <div className="flex flex-col gap-3 rounded-xl border border-line p-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="font-medium">Your footage is never used to train models</p>
          <p className="mt-0.5 text-sm text-muted">
            When on, every member’s “Help improve Era’s editor” choice is switched off and locked, and anything already kept from their edits is deleted.
            New members get the same when they join.
          </p>
        </div>
        <button type="button" role="switch" aria-checked={team.no_training} aria-label="Never use the team's footage for training" disabled={!owner || busy}
          onClick={async () => { setBusy(true); const r = await send("/api/teams", "PATCH", { workspaceId: team.id, noTraining: !team.no_training }); setBusy(false); setMsg(r.ok ? null : (r.data.error as string)); onChanged(); }}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-line transition ${team.no_training ? "bg-ink" : "bg-raised"} disabled:opacity-60`}>
          <span className={`inline-block size-5 rounded-full bg-bg shadow transition ${team.no_training ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>
      {owner && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a href={`/api/teams/export?workspaceId=${team.id}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm hover:border-ink">
            <Download className="size-4" aria-hidden /> Download the team’s data
          </a>
          <details className="w-full">
            <summary className="cursor-pointer text-sm text-danger">Delete the team and everything it stored</summary>
            <p className="mt-2 text-sm text-muted">Deletes the team, its members, activity, review links, comments and review videos. Each person’s own projects and videos stay theirs. Type <b>{team.name}</b> to confirm.</p>
            <div className="mt-2 flex gap-2">
              <input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} className="h-10 flex-1 rounded-full border border-line-strong bg-bg px-4" aria-label="Team name" />
              <button type="button" disabled={confirmName !== team.name || busy}
                onClick={async () => { setBusy(true); const r = await send("/api/teams", "DELETE", { workspaceId: team.id, confirm: confirmName }); setBusy(false); if (!r.ok) return setMsg(r.data.error as string); onChanged(); }}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-danger px-4 text-sm text-white disabled:opacity-40"><Trash2 className="size-4" aria-hidden /> Delete</button>
            </div>
          </details>
        </div>
      )}
      {msg && <p className="mt-2 text-sm text-danger">{msg}</p>}
    </Section>
  );
}

function ActivitySection({ teamId }: { teamId: string }) {
  const [rows, setRows] = useState<{ id: string; actor: string; action: string; target: string | null; created_at: string }[] | null>(null);
  useEffect(() => {
    fetch(`/api/teams/activity?workspaceId=${teamId}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : { activity: [] })).then((d) => setRows(d.activity)).catch(() => setRows([]));
  }, [teamId]);
  return (
    <Section title="Activity">
      {!rows ? <Loader2 className="size-4 animate-spin text-muted" /> : rows.length === 0 ? <p className="text-sm text-muted">Nothing yet.</p> : (
        <ul className="space-y-2 text-sm">
          {rows.slice(0, 30).map((r) => (
            <li key={r.id} className="flex gap-3">
              <span className="w-32 shrink-0 text-muted">{new Date(r.created_at).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</span>
              <span><b className="font-medium">{r.actor}</b> {r.action}{r.target ? <> · <span className="text-muted">{r.target}</span></> : null}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
