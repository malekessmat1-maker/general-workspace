/** A plan as the chat shows it (the same fields as the render plan, all optional). */
export type PreviewOverlay = {
  start: number;
  end: number;
  type?: string;
  detail?: string;
  transition?: string;
  primitive?: string;
  cameraMove?: string;
  vfx?: string;
  sfx?: string;
  media?: { kind: string; query: string; url?: string };
};

export type PreviewCaption = {
  start: number;
  end: number;
  text: string;
  template?: string;
};

export type PreviewPlan = {
  title?: string;
  duration?: number;
  clips?: { in: number; out: number }[];
  captions?: PreviewCaption[];
  overlays?: PreviewOverlay[];
  music?: string;
  voiceover?: { text: string; voice?: string; url?: string };
  notes?: string;
  /** What Era made of the customer's words before its engine got them (lib/rewrite/rewrite.ts). */
  brief?: { original?: string; rewritten?: string };
};
