/**
 * Which film the page plays. A film that is finished comes first. While it is still being checked, the film that was drawn can be watched
 * already, and whoever watches it is not interrupted when the finished one arrives: that one takes its place at the next pause. While a
 * change is made, the film from before stays.
 */
export type Films = {
  version: number; // the version on the page
  finished: string | null; // its film
  first: string | null; // the same film as it was drawn, while it is being checked
  before: string | null; // the newest film before the one that is being made
  held: string | null; // a first look somebody is watching right now
};

export function playing({ version, finished, first, before, held }: Films): { uri: string | null; says: string | null } {
  if (held?.endsWith(`/early_v${version}.mp4`)) return { uri: held, says: finished ? "The finished film is ready. It takes the place of this first look when you pause." : FIRST };
  if (finished) return { uri: finished, says: null };
  if (first) return { uri: first, says: FIRST };
  if (before) return { uri: before, says: "This is the film as it was. The new version takes its place when it is ready." };
  return { uri: null, says: null };
}

const FIRST = "A first look. The editor is still checking this film frame by frame.";
