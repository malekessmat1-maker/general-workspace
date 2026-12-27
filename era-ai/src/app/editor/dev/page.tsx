import { notFound } from "next/navigation";
import { DevEditor } from "./DevEditor";

export const metadata = { title: "Editor (development)", robots: { index: false } };

/** DEVELOPMENT ONLY: the manual editor on a sample edit (`?footage=<url>` plays that video as its source). */
export default async function EditorDevPage({ searchParams }: { searchParams: Promise<{ footage?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { footage } = await searchParams;
  return <DevEditor footage={footage && footage.startsWith("/") ? footage : null} />;
}
