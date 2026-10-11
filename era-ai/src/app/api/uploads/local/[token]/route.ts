import { createWriteStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { NextResponse } from "next/server";
import { getStorage } from "@/lib/storage";
import { resolveKey, verifyUploadToken } from "@/lib/storage/local";

/** Receives file bytes for the local storage driver, streaming them to disk. */
export async function PUT(req: Request, ctx: RouteContext<"/api/uploads/local/[token]">) {
  if (getStorage()?.name !== "local") return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { token } = await ctx.params;
  const claim = verifyUploadToken(token);
  if (!claim) return NextResponse.json({ error: "Upload link expired or invalid." }, { status: 403 });
  if (!req.body) return NextResponse.json({ error: "Empty upload." }, { status: 400 });

  const declared = Number(req.headers.get("content-length") ?? claim.size);
  if (declared !== claim.size) return NextResponse.json({ error: "File size mismatch." }, { status: 400 });

  const file = resolveKey(claim.key);
  await mkdir(path.dirname(file), { recursive: true });

  let received = 0;
  const guard = new Transform({
    transform(chunk: Buffer, _enc, done) {
      received += chunk.length;
      if (received > claim.size) return done(new Error("File larger than declared"));
      done(null, chunk);
    },
  });

  try {
    await pipeline(Readable.fromWeb(req.body as unknown as WebReadableStream), guard, createWriteStream(file, { flags: "wx" }));
  } catch (err) {
    // EEXIST means this link was already used: leave the stored file untouched.
    if ((err as NodeJS.ErrnoException).code === "EEXIST") {
      return NextResponse.json({ error: "This upload link was already used." }, { status: 409 });
    }
    await rm(file, { force: true });
    return NextResponse.json({ error: "Upload interrupted." }, { status: 400 });
  }
  if (received !== claim.size) {
    await rm(file, { force: true });
    return NextResponse.json({ error: "Upload incomplete." }, { status: 400 });
  }
  return new NextResponse(null, { status: 200 });
}
