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
      .catch(() => !cancelled && setEntries(device))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [ready, account]);

  const setActive = useCallback((id: string | null) => {
    setActiveIdState(id);
    try {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {}
  }, []);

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
      setActive(dna.id);
      return entry;
    },
    [account, setActive],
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
      if (activeId === id) setActive(null);
    },
    [entries, activeId, setActive],
  );

  const active = entries.find((e) => e.dna.id === activeId)?.dna ?? null;
  return { ready: ready && !loading, signedIn: Boolean(account), entries, active, activeId, setActive, save, remove };
}
