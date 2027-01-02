/**
 * Links people paste for their footage, turned into links that return the file itself: Google Drive share links,
 * Dropbox share links and plain https links. Only public http(s) URLs; the server fetches them with Cloudflare's
 * public-only fetch, so private addresses never resolve.
 */

export function directMediaUrl(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    /^(\d{1,3}\.){3}\d{1,3}$/.test(host) ||
    host.includes(":")
  )
    return null;

  // Google Drive: /file/d/<id>/view, /open?id=<id>, /uc?id=<id>
  if (host === "drive.google.com" || host === "docs.google.com") {
    const m = u.pathname.match(/\/file\/d\/([\w-]{10,})/);
    const id = m?.[1] ?? u.searchParams.get("id");
    return id && /^[\w-]{10,}$/.test(id)
      ? `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`
      : null;
  }
  // Dropbox: ?dl=0 previews; dl=1 / raw=1 returns the file.
  if (host === "www.dropbox.com" || host === "dropbox.com") {
    u.searchParams.delete("dl");
    u.searchParams.set("raw", "1");
    return u.toString();
  }
  return u.toString();
}

/** A file name for an imported link: the last path part, else "imported.mp4". */
export function fileNameFromUrl(
  url: string,
  fallback = "imported.mp4",
): string {
  try {
    const last = decodeURIComponent(
      new URL(url).pathname.split("/").filter(Boolean).pop() ?? "",
    );
    return /\.[a-z0-9]{2,4}$/i.test(last) ? last.slice(-120) : fallback;
  } catch {
    return fallback;
  }
}
