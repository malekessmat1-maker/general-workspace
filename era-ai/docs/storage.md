# Storage and retention

## Where files go

| Order | Backend | Settings |
|---|---|---|
| 1 | **Cloudflare R2** | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (optional `R2_ENDPOINT`) |
| 2 | Vercel Blob (today's store) | `BLOB_READ_WRITE_TOKEN` |
| 3 | any S3-compatible bucket | `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (`S3_REGION`, `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE`) |
| 4 | local disk | development, or `ALLOW_LOCAL_STORAGE=true` on a single server |

New uploads, preview stills and exports go to the first backend that is configured. Reads and
deletes also look in Vercel Blob, so files uploaded before R2 was switched on keep working until they
are deleted. Nothing is copied between backends.

**R2 setup**

1. Cloudflare → R2 → create a bucket (private; no public access).
2. R2 → Manage API tokens → an **Object Read & Write** token for that bucket. Put the access key id,
   secret and your account id in Vercel as secrets, and the bucket name as `R2_BUCKET`.
3. Bucket → Settings → CORS policy, so browsers can upload straight to the bucket:

   ```json
   [{ "AllowedOrigins": ["https://eraaistudio.vercel.app"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
   ```
4. Redeploy. Uploads now use presigned PUT URLs to R2 (6 hours), and the server reads files with the same keys.

## Keys

| Key | What |
|---|---|
| `uploads/<user>/<date>/<id>-<name>` | source footage and reference images |
| `results/<user>/claude/<job>/still-<n>.jpg` | preview stills for the storyboard (12, from the transcription sandbox) |
| `results/<user>/…` | rendered exports (the renderer stores them here) |

## Retention

- **Source footage** is deleted right after its export renders successfully (`finishRender` in
  `src/lib/claude/render.ts`), and when a studio project is marked delivered in /admin. A later
  revision of the same edit can be planned (the transcript is kept) but not rendered from the footage.
- **Exports** are deleted 24 hours after their first download, or 7 days after rendering, whichever is
  first. The daily sweep (`/api/cron/sweep`) deletes them; the download link answers 410 afterwards.
- Deleting a project deletes its files, as before.
