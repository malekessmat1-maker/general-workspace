"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Sections that moved off the homepage: keep old /#looks-style links working. */
const moved: Record<string, string> = {
  "#looks": "/looks",
  "#captions": "/captions",
  "#motion": "/motion",
  "#library": "/motion",
  "#create": "/create",
  "#process": "/#how",
};

export function HashCompat() {
  const router = useRouter();
  useEffect(() => {
    const to = moved[window.location.hash];
    if (to) router.replace(to);
  }, [router]);
  return null;
}
