"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicCameraPreset, PublicVfxPreset } from "@/lib/epoch/motion";
import { MotionError, motionApi } from "./api";

export type Choice = { id: string; label: string; about: string };
export type MotionCatalogue = {
  explainer: { templates: Choice[]; styles: (Choice & { light: boolean })[]; languages: { id: string; label: string }[] } | null;
  camera: PublicCameraPreset[] | null;
  vfx: PublicVfxPreset[] | null;
};

/** The structures, styles, camera moves and effects Era's engine offers (one request, cached by the browser). */
export function useCatalogue() {
  const [data, setData] = useState<MotionCatalogue | null>(null);
  const [error, setError] = useState<MotionError | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    motionApi<MotionCatalogue>("/catalogue")
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e: unknown) => alive && setError(e instanceof MotionError ? e : new MotionError(0, null, "Something went wrong.")));
    return () => {
      alive = false;
    };
  }, [n]);
  const retry = useCallback(() => {
    setError(null);
    setN((x) => x + 1);
  }, []);
  return { data, error, retry };
}
