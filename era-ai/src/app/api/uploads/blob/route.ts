import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { ACCEPTED_VIDEO_TYPES, MAX_UPLOAD_BYTES } from "@/lib/storage/config";
import { currentUser } from "@/lib/supabase/server";

/** Issues short-lived client tokens so browsers upload straight to the private Blob store. */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const user = await currentUser();
        if (!user) throw new Error("Log in to upload footage.");
        if (!pathname.startsWith(`uploads/${user.id}/`)) throw new Error("Invalid upload path.");
        return {
          allowedContentTypes: Object.keys(ACCEPTED_VIDEO_TYPES),
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: false,
          validUntil: Date.now() + 60 * 60 * 1000,
          tokenPayload: user.id,
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
