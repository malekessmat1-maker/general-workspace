export const MAX_LOGO_BYTES: number;
export type LogoInfo = { type: "png" | "jpeg" | "webp"; width: number; height: number };
export function logoInfo(bytes: Uint8Array | ArrayBuffer): LogoInfo | null;
export function logoAspect(info: LogoInfo | null): number;
