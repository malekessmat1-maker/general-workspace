"use client";
import { useApi } from "@/components/portal/useApi";

/** Admin → Orders: after refunding in the Kashier dashboard, mark the order refunded so it leaves revenue. */
export function RefundButton({ orderId }: { orderId: string }) {
  const { call, busy, error } = useApi();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          if (!confirm("Mark this order as refunded? Do the actual refund in your Kashier dashboard — this only updates POWER's records and removes it from revenue.")) return;
          await call(`/api/admin/orders/${orderId}`, "PATCH", { refunded: true });
        }}
        className="whitespace-nowrap rounded-full px-3 py-1.5 text-[11.5px] font-medium hairline hover:bg-paper disabled:opacity-50"
      >
        Mark refunded
      </button>
      {error && <span className="text-[11px] text-crimson">{error}</span>}
    </span>
  );
}
