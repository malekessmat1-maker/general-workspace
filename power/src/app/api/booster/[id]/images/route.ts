import { NextResponse } from "next/server";
import { handle, HttpError } from "@/lib/server/http";
import { boosterProject } from "@/lib/server/booster-access";
import { addStyleImage, touchProject, listStyleImages, type StyleImageKind } from "@/lib/server/booster";

type Ctx = { params: Promise<{ id: string }> };

/** Style test images (brand visuals / references) for this BOOSTER. */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { project } = await boosterProject((await ctx.params).id);
  return NextResponse.json({ images: await listStyleImages(project.id) });
});

/** Upload one image: multipart form with `file` and `kind` (brand | reference). */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { project } = await boosterProject((await ctx.params).id);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const kind = String(form?.get("kind") ?? "brand") as StyleImageKind;
  if (!(file instanceof File)) throw new HttpError(400, "Choose an image to upload");
  if (kind !== "brand" && kind !== "reference") throw new HttpError(400, "Unknown image type");
  const imageId = await addStyleImage(project.id, kind, { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) });
  await touchProject(project.id);
  return NextResponse.json({ ok: true, id: imageId, images: await listStyleImages(project.id) });
});
