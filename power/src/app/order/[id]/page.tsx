import { redirect } from "next/navigation";

export default async function OrderStatusRedirect({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  redirect(`/welcome/${encodeURIComponent(id)}?t=${encodeURIComponent(t ?? "")}`);
}
