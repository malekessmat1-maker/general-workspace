import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { ACCEPTED_VIDEO_TYPES, MAX_REFERENCE_BYTES, MAX_REFERENCE_VIDEO_BYTES, MAX_UPLOAD_BYTES, REFERENCE_IMAGE_TYPES, referencePrefix, referenceVideoPrefix } from "@/lib/storage/config";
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
        const refVideo = pathname.startsWith(referenceVideoPrefix(user.id));
        const reference = !refVideo && pathname.startsWith(referencePrefix(user.id));
        return {
          allowedContentTypes: Object.keys(reference ? REFERENCE_IMAGE_TYPES : ACCEPTED_VIDEO_TYPES),
          maximumSizeInBytes: reference ? MAX_REFERENCE_BYTES : refVideo ? MAX_REFERENCE_VIDEO_BYTES : MAX_UPLOAD_BYTES,
          addRandomSuffix: false,
          validUntil: Date.now() + 60 * 60 * 1000,
          tokenPayload: user.id,
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[uploads/blob]", (err as Error).message);
    return NextResponse.json({ error: "The upload couldn't start. Please try again." }, { status: 400 });
  }
}
