# Serving site media from Cloudflare R2

The homepage reels, samples, looks and stock clips (`public/{hero,looks,reel,samples,stock}`, ~110 MB) are the bulk of
the site's bandwidth. Cloudflare R2 has free egress, so serving them from a public R2 bucket keeps the Vercel plan's
bandwidth for pages only.

1. Cloudflare → R2 → create bucket `era-media` → Settings → Public access: enable the `r2.dev` URL (or connect a custom
   domain such as `media.<your-domain>`).
2. Bucket → Settings → CORS policy (the homepage tunnel draws reels in WebGL, which needs CORS):
   ```json
   [{ "AllowedOrigins": ["https://eraaistudio.vercel.app", "https://*.vercel.app"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 86400 }]
   ```
3. R2 → Manage API tokens → create a token with Object Read & Write on `era-media`, then from `era-ai/`:
   `R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com R2_BUCKET=era-media R2_ACCESS_KEY_ID=… R2_SECRET_ACCESS_KEY=… node scripts/upload-media-r2.mjs`
4. In Vercel set `NEXT_PUBLIC_MEDIA_BASE` to the bucket's public URL (no trailing slash) and redeploy. Those folders then
   answer with a temporary redirect to R2. Unset it to serve everything from the deployment again.

## Current setup

The folders are copied to the public R2 bucket `era-media` (`https://pub-a3748c425c0f4a93b94162cd59957b38.r2.dev`), and
`next.config.ts` uses that address by default on Vercel builds, so no Vercel variable is needed. When you add or change a
file in those folders, upload it to the bucket too (`node scripts/upload-media-r2.mjs`), or the redirect points at a
missing file. Set `NEXT_PUBLIC_MEDIA_BASE=off` in Vercel to serve the folders from the deployment again.
