// Server-side stand-in for @remotion/player in the Cloudflare build: the player only ever runs in the browser, so the
// server renders nothing in its place (the real component hydrates on the client).
export const Player = () => null;
export const Thumbnail = () => null;
export type PlayerRef = Record<string, never>;
