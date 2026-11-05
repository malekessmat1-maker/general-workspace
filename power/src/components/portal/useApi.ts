"use client";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

/** Small mutation helper: JSON request, visible error, refresh server data on success. */
export function useApi() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const call = useCallback(
    async (url: string, method: string, body?: unknown) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(url, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = data.issues?.[0]?.message ? `${data.error}: ${data.issues[0].message}` : data.error;
          throw new Error(msg || `Request failed (${res.status})`);
        }
        router.refresh();
        return data;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Request failed");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [router],
  );
  return { call, busy, error, setError };
}
