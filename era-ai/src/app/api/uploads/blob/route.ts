import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { ACCEPTED_VIDEO_TYPES, ASSET_TYPES, MAX_ASSET_BYTES, assetPrefix, MAX_REFERENCE_BYTES, MAX_UPLOAD_BYTES, REFERENCE_IMAGE_TYPES, referencePrefix } from "@/lib/storage/config";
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
        const reference = pathname.startsWith(referencePrefix(user.id));
        const asset = pathname.startsWith(assetPrefix(user.id));
        return {
          allowedContentTypes: Object.keys(asset ? ASSET_TYPES : reference ? REFERENCE_IMAGE_TYPES : ACCEPTED_VIDEO_TYPES),
          maximumSizeInBytes: asset ? MAX_ASSET_BYTES : reference ? MAX_REFERENCE_BYTES : MAX_UPLOAD_BYTES,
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
