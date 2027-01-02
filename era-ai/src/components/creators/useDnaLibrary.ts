"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount } from "@/components/layout/AccountMenu";
import { parseDna, type Dna } from "@/lib/dna";

export type DnaEntry = { dna: Dna; savedAt: string; where: "account" | "device" };

const DEVICE_KEY = "era.dna.device";
const ACTIVE_KEY = "era.dna.active";

function readDevice(): DnaEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? "[]") as { dna: unknown; savedAt: string }[];
    return raw.flatMap((r) => {
      const dna = parseDna(r.dna);
      return dna ? [{ dna, savedAt: String(r.savedAt), where: "device" as const }] : [];
    });
  } catch {
    return [];
  }
}

function writeDevice(list: DnaEntry[]) {
  try {
    localStorage.setItem(DEVICE_KEY, JSON.stringify(list.filter((e) => e.where === "device").map(({ dna, savedAt }) => ({ dna, savedAt }))));
  } catch {
    // storage full or blocked — the PDF is still the creator's copy
  }
}

const merge = (a: DnaEntry[], b: DnaEntry[]) => {
  const byId = new Map<string, DnaEntry>();
  for (const e of [...b, ...a]) byId.set(e.dna.id, e); // `a` wins
  return [...byId.values()].sort((x, y) => y.savedAt.localeCompare(x.savedAt));
};

/**
 * The creator's DNA profiles: saved to their account when signed in, otherwise kept on this
 * device. Also tracks which profile is active.
 */
export function useDnaLibrary() {
  const { ready, account } = useAccount();
  const [entries, setEntries] = useState<DnaEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveIdState] = useState<string | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser storage after mount
      setActiveIdState(localStorage.getItem(ACTIVE_KEY));
    } catch {}
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const device = readDevice();
    if (!account) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- signed out: device profiles only
      setEntries(device);
      setLoading(false);
      return;
    }
    fetch("/api/dna", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { profiles: [] }))
      .then((d: { profiles: { dna: Dna; savedAt: string }[] }) => {
        if (cancelled) return;
        const fromAccount = d.profiles.map((p) => ({ ...p, where: "account" as const }));
        setEntries(merge(fromAccount, device));
      })
      // The account's active DNA is the truth (the server applies it to every edit); this browser's copy is a cache.
      .then(() => fetch("/api/dna/active", { cache: "no-store" }))
      .then(async (r) => {
        if (cancelled || !r?.ok) return;
        const { id } = (await r.json()) as { id: string | null };
        setActiveIdState(id);
        try {
          if (id) localStorage.setItem(ACTIVE_KEY, id);
          else localStorage.removeItem(ACTIVE_KEY);
        } catch {}
      })
      .catch(() => !cancelled && setEntries(device))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [ready, account]);

  /** Cache only: this browser's copy of the active DNA. */
  const setActiveLocal = useCallback((id: string | null) => {
    setActiveIdState(id);
    try {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {}
  }, []);

  /**
   * Makes `id` the style Era uses for every edit (null: none). Signed in, it's saved to the account (PUT/DELETE
   * /api/dna/active), first saving a profile kept only on this device to the account so the server can read it.
   */
  const setActive = useCallback(
    async (id: string | null): Promise<void> => {
      setActiveLocal(id);
      if (!account) return;
      if (!id) {
        await fetch("/api/dna/active", { method: "DELETE" }).catch(() => undefined);
        return;
      }
      const entry = entries.find((e) => e.dna.id === id);
      if (entry?.where === "device") {
        const res = await fetch("/api/dna", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dna: entry.dna }) }).catch(() => null);
        if (res?.ok) setEntries((list) => list.map((e) => (e.dna.id === id ? { ...e, where: "account" as const } : e)));
      }
      await fetch("/api/dna/active", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => undefined);
    },
    [account, entries, setActiveLocal],
  );

  /** Saves to the account when possible, otherwise to this device. */
  const save = useCallback(
    async (dna: Dna): Promise<DnaEntry> => {
      let entry: DnaEntry = { dna, savedAt: new Date().toISOString(), where: "device" };
      if (account) {
        const res = await fetch("/api/dna", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dna }) }).catch(() => null);
        const data = res ? ((await res.json().catch(() => ({}))) as { savedAt?: string; error?: string }) : {};
        if (res?.ok && data.savedAt) entry = { dna, savedAt: data.savedAt, where: "account" };
        // A real refusal (limit reached, invalid) is shown; an outage falls back to this device.
        else if (res && (res.status === 400 || res.status === 409)) throw new Error(data.error ?? "That DNA couldn’t be saved.");
      }
      setEntries((list) => {
        const next = merge([entry], list.filter((e) => e.dna.id !== dna.id));
        writeDevice(next);
        return next;
      });
      setActiveLocal(dna.id);
      if (entry.where === "account") {
        await fetch("/api/dna/active", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: dna.id }) }).catch(() => undefined);
      }
      return entry;
    },
    [account, setActiveLocal],
  );

  const remove = useCallback(
    async (id: string) => {
      const target = entries.find((e) => e.dna.id === id);
      if (target?.where === "account") await fetch(`/api/dna?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined);
      setEntries((list) => {
        const next = list.filter((e) => e.dna.id !== id);
        writeDevice(next);
        return next;
      });
      // The server turns it off with the profile; this browser's copy follows.
      if (activeId === id) setActiveLocal(null);
    },
    [entries, activeId, setActiveLocal],
  );

  const active = entries.find((e) => e.dna.id === activeId)?.dna ?? null;
  return { ready: ready && !loading, signedIn: Boolean(account), entries, active, activeId, setActive, save, remove };
}
