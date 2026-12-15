import { redirect } from "next/navigation";
import { getPackage } from "@/lib/catalog";

// The old multi-step order form was replaced by one-click checkout. Keep old links working.
export default async function OrderRedirect({ searchParams }: { searchParams: Promise<{ package?: string }> }) {
  const { package: pkg } = await searchParams;
  redirect(getPackage(pkg) ? `/checkout/${pkg}` : "/#pricing");
}
