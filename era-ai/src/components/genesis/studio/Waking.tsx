"use client";

import { useSyncExternalStore } from "react";
import { awake } from "./engine";

/** Said on every page of the editor while its machine starts. Nothing is lost meanwhile: the calls wait. */
export function Waking() {
  const on = useSyncExternalStore(awake.listen, awake.isWaking, () => false);
  if (!on) return null;
  const arabic = navigator.language.toLowerCase().startsWith("ar");
  return (
    <p role="status" data-testid="waking" dir={arabic ? "rtl" : undefined} className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-[var(--radius-md)] border border-line-strong bg-raised px-4 py-3 text-sm shadow-lg">
      <strong className="font-medium">{arabic ? "المونتير بيصحى." : "The editor is waking up."}</strong>{" "}
      {arabic ? "ممكن ياخد لحد دقيقتين. سيب الصفحة مفتوحة وهتكمل لوحدها." : "This can take up to two minutes. Leave this page open and it goes on by itself."}
    </p>
  );
}
