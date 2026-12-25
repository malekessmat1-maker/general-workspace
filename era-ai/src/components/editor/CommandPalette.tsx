"use client";

import { Command } from "cmdk";
import { useEffect, useRef, useState } from "react";

/** One thing the palette can do. `keywords` widen the search; `hint` is the shortcut or a short note. */
export type PaletteAction = { id: string; label: string; group: string; hint?: string; keywords?: string[]; disabled?: boolean; run: () => void };

/**
 * Ctrl+K (⌘K): every editor action in one searchable list, the same actions as the buttons, keys and right-click.
 * Typing something no action matches offers to ask Era for it (`onAsk`). Logical properties only, so it reads
 * right to left in Arabic.
 */
export function CommandPalette({ open, onOpenChange, actions, onAsk }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: PaletteAction[];
  onAsk?: (text: string) => void;
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);
  if (!open) return null;
  const close = () => { onOpenChange(false); setQuery(""); };
  const groups = [...new Set(actions.map((a) => a.group))];
  const ask = query.trim();
  return (
    <div className="fixed inset-0 z-[400] flex items-start justify-center bg-black/50 px-3 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <Command
        label="Editor commands"
        className="w-full max-w-lg overflow-hidden rounded-xl border border-stage-line-strong bg-stage-raised text-sm text-stage-ink shadow-[0_24px_80px_-20px_rgba(0,0,0,0.9)]"
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}
      >
        <Command.Input ref={input} value={query} onValueChange={setQuery} placeholder="Type a command or ask Era…"
          className="w-full border-b border-stage-line bg-transparent px-4 py-3 text-white outline-none placeholder:text-stage-muted" />
        <Command.List className="max-h-[50vh] overflow-y-auto p-1">
          <Command.Empty className="px-3 py-2 text-stage-muted">{onAsk && ask ? null : "Nothing matches."}</Command.Empty>
          {groups.map((g) => (
            <Command.Group key={g} heading={g} className="px-1 py-1 text-[11px] text-stage-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1">
              {actions.filter((a) => a.group === g).map((a) => (
                <Command.Item key={a.id} value={`${a.group} ${a.label}`} keywords={a.keywords} disabled={a.disabled}
                  onSelect={() => { close(); a.run(); }}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm text-stage-ink data-[disabled=true]:cursor-default data-[disabled=true]:opacity-40 data-[selected=true]:bg-stage-overlay">
                  <span>{a.label}</span>
                  {a.hint && <span className="font-mono text-[11px] text-stage-muted">{a.hint}</span>}
                </Command.Item>
              ))}
            </Command.Group>
          ))}
          {onAsk && ask && (
            <Command.Group heading="Ask Era" forceMount className="px-1 py-1 text-[11px] text-stage-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1">
              <Command.Item value={`ask ${ask}`} forceMount onSelect={() => { close(); onAsk(ask); }}
                className="cursor-pointer rounded-lg px-2 py-1.5 text-sm text-stage-ink data-[selected=true]:bg-stage-overlay">
                Ask Era: “{ask}”
              </Command.Item>
            </Command.Group>
          )}
        </Command.List>
      </Command>
    </div>
  );
}
