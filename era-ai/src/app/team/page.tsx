import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { TeamPanel } from "@/components/teams/TeamPanel";
import { getAccount } from "@/lib/account";

export const metadata: Metadata = { title: "Team", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/team");
  return (
    <div className="container-era pb-20 pt-10 md:pt-14">
      <Eyebrow>Team</Eyebrow>
      <h1 className="t-h1 mt-4">Your team</h1>
      <p className="t-lead mt-3 max-w-2xl">For brands and agencies: people and roles, one brand kit with rules every video is checked against, and clear choices about your data.</p>
      <TeamPanel />
    </div>
  );
}
