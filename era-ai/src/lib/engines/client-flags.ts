/**
 * The editor's engine controls (edit style, colour look, checks with Fix all, the Ctrl+K palette, right-click Ask
 * Era) show only when NEXT_PUBLIC_ERA_ENGINES names "editor" (or "all"). Read at build time (Next inlines it).
 */
export const editorEnginesOn = (raw: string | undefined = process.env.NEXT_PUBLIC_ERA_ENGINES): boolean =>
  (raw ?? "").toLowerCase().split(/[\s,]+/).some((f) => f === "editor" || f === "all");

/** The animated scene maker in AI Video (made in the browser, free; its edit's export takes the export credit): "anim" or "all". */
export const animEnginesOn = (raw: string | undefined = process.env.NEXT_PUBLIC_ERA_ENGINES): boolean =>
  (raw ?? "").toLowerCase().split(/[\s,]+/).some((f) => f === "anim" || f === "all");

/** My DNA's Style Cloner (references measured in the browser, free): "dna" or "all". */
export const dnaEnginesOn = (raw: string | undefined = process.env.NEXT_PUBLIC_ERA_ENGINES): boolean =>
  (raw ?? "").toLowerCase().split(/[\s,]+/).some((f) => f === "dna" || f === "all");

/** The 3D scenes drawn with WebGPU (three's WebGPURenderer + MToon node material; WebGL 2 where there's no WebGPU): "webgpu" or "all". */
export const webgpuEnginesOn = (raw: string | undefined = process.env.NEXT_PUBLIC_ERA_ENGINES): boolean =>
  (raw ?? "").toLowerCase().split(/[\s,]+/).some((f) => f === "webgpu" || f === "all");
