import { NextResponse } from "next/server";
import { handle, HttpError } from "@/lib/server/http";
import { boosterProject } from "@/lib/server/booster-access";
import { touchProject, deleteStyleImage, getStyleImage, listStyleImages } from "@/lib/server/booster";

type Ctx = { params: Promise<{ id: string; imageId: string }> };

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { id, imageId } = await ctx.params;
  const { project } = await boosterProject(id);
  const img = await getStyleImage(project.id, imageId);
  if (!img) throw new HttpError(404, "Image not found");
  const download = new URL(req.url).searchParams.has("download");
  return new Response(new Uint8Array(img.data), {
    headers: {
      "content-type": img.mime,
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${img.filename.replace(/"/g, "")}"`,
      "cache-control": "private, max-age=3600",
      // SVG logos are shown as images only; never let one run script on the site.
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "x-content-type-options": "nosniff",
    },
  });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { id, imageId } = await ctx.params;
  const { project } = await boosterProject(id);
  await deleteStyleImage(project.id, imageId);
  await touchProject(project.id);
  return NextResponse.json({ ok: true, images: await listStyleImages(project.id) });
});
