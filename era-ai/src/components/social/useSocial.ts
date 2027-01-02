"use client";

import { useCallback, useEffect, useState } from "react";

export type SocialPlatform = {
  id: "youtube" | "tiktok" | "twitch" | "instagram";
  name: string;
  can: { list: boolean; import: boolean; post: boolean; schedule: boolean; chatReplay: boolean };
  purpose: string;
  privacy: { id: string; label: string }[];
  manualDownload: string | null;
};
export type SocialAccountView = { platform: SocialPlatform["id"]; account_name: string; avatar_url: string | null; connected_at: string };
export type SocialPostView = { id: string; platform: SocialPlatform["id"]; title: string; status: string; url: string | null; error: string | null; publish_at: string | null; created_at: string };
export type SocialState = { platforms: SocialPlatform[]; accounts: SocialAccountView[]; posts: SocialPostView[] };

/** The platforms on offer and this customer's connections. Empty (and hidden by callers) when none are set up. */
export function useSocial() {
  const [state, setState] = useState<SocialState | null>(null);
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/social", { cache: "no-store" });
      setState(res.ok ? ((await res.json()) as SocialState) : { platforms: [], accounts: [], posts: [] });
    } catch {
      setState({ platforms: [], accounts: [], posts: [] });
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the connections once, from the server
    void load();
  }, [load]);
  return { state, reload: load };
}

export const connectHref = (p: string, ret: string) => `/api/social/${p}/connect?return=${encodeURIComponent(ret)}`;
