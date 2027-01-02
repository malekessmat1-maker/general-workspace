import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { ReviewLinks } from "@/components/review/ReviewLinks";
import { getAccount } from "@/lib/account";

export const metadata: Metadata = { title: "Reviews", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/reviews");
  return (
    <div className="container-era pb-20 pt-10 md:pt-14">
      <Eyebrow>Reviews</Eyebrow>
      <h1 className="t-h1 mt-4">Review links</h1>
      <p className="t-lead mt-3 max-w-2xl">Share a video with a client or your team. They comment on exact frames, draw on the picture and approve, without an account.</p>
      <ReviewLinks />
    </div>
  );
}
