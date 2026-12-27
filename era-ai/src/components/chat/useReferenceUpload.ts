"use client";

import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { uploadReferenceVideo } from "@/lib/upload-footage";
import type { ReferenceVideoAnalysis } from "@/lib/video-analysis";

/**
 * The style reference video uploads as soon as it's added (to uploads/<uid>/refs/videos/), so it goes with the job
 * as `reference` and Era's engine can learn its style from the file. Its chip shows the progress.
 */
export function useReferenceUpload(reference: ReferenceVideoAnalysis | null, setReference: Dispatch<SetStateAction<ReferenceVideoAnalysis | null>>) {
  const started = useRef<File | null>(null);
  useEffect(() => {
    const file = reference?.file;
    if (!file || reference.uploadedKey || reference.error || started.current === file) return;
    started.current = file;
    const same = (r: ReferenceVideoAnalysis | null) => r?.file === file;
    setReference((r) => (same(r) ? { ...r!, progress: 0 } : r));
    uploadReferenceVideo(file, (progress) => setReference((r) => (same(r) ? { ...r!, progress } : r)))
      .then((key) => setReference((r) => (same(r) ? { ...r!, uploadedKey: key, progress: 1 } : r)))
      .catch((err: Error) => setReference((r) => (same(r) ? { ...r!, error: err.message || "Upload failed" } : r)));
  }, [reference, setReference]);
}
