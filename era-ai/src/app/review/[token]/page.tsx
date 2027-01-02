import type { Metadata } from "next";
import { ReviewRoom } from "@/components/review/ReviewRoom";

export const metadata: Metadata = { title: "Review", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** A shared review link: no login needed (the link, and its password if it has one, is the access). */
export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ReviewRoom token={/^[A-Za-z0-9_-]{32}$/.test(token) ? token : "invalid-token-xxxxxxxxxxxxxxxxxx"} />;
}
