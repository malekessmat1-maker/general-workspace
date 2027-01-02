import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JoinTeam } from "@/components/teams/JoinTeam";
import { getAccount } from "@/lib/account";

export const metadata: Metadata = { title: "Join a team", robots: { index: false } };
export const dynamic = "force-dynamic";

/** An invite link from email: log in (or sign up) with the invited address, then accept. */
export default async function JoinTeamPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const safe = typeof token === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(token) ? token : null;
  const account = await getAccount();
  if (!account) redirect(`/login?next=${encodeURIComponent(`/team/join${safe ? `?token=${safe}` : ""}`)}`);
  return (
    <div className="container-era flex min-h-[60vh] items-center justify-center py-16">
      <JoinTeam token={safe} email={account.email} />
    </div>
  );
}
