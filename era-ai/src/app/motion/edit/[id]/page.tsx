import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MotionEditor } from "@/components/motion/MotionEditor";
import { MOTION_FEATURES } from "@/lib/epoch/features";
import { TIMELINE_ID } from "@/lib/epoch/motion";
import { motionPage } from "@/lib/epoch/motion-page";

export const metadata: Metadata = { title: "Motion editor", robots: { index: false } };

export default async function MotionEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!TIMELINE_ID.test(id)) notFound();
  const { enabled, healthy } = await motionPage(`/motion/edit/${id}`, MOTION_FEATURES);
  return <MotionEditor id={id} enabled={enabled} healthy={healthy} />;
}
