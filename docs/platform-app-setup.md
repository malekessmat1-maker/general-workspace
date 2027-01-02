# Connecting YouTube, TikTok, Twitch and Instagram: developer app setup

Era's "Connected accounts" feature (Settings → Connected accounts) only appears for a platform once that platform's
developer app is registered and its ID and secret are set. Until then the platform is hidden: no broken buttons.

What each platform gives Era once connected (official APIs only, no scraping):

| | List your videos | Import a video into Era | Post a finished edit | Schedule | Chat replay |
|---|---|---|---|---|---|
| YouTube | Yes | No (the API has no download; download from YouTube Studio and drop the file in) | Yes (private / unlisted / public) | Yes (YouTube publishes at the time) | n/a |
| TikTok | Yes | No (no download in the API) | Yes ("Only me" until TikTok audits the app) | Era posts at the time (up to 20 h ahead) | n/a |
| Twitch | Yes (past broadcasts) | No (download from Video Producer) | No (Twitch has no upload API) | n/a | No official API: export chat to a file and add it in Clips |
| Instagram (professional accounts) | Yes | Yes (your own Reels) | Yes (Reels) | Era posts at the time (up to 20 h ahead) | n/a |

Finished renders are kept 24 hours, which is why Era-run scheduling is limited to 20 hours ahead. YouTube schedules on
its own side, so any time up to 6 months works there.

## Before you start (once)

1. **A domain you own** for the consent screens (Google, TikTok and Meta all want a real domain with a privacy policy
   and terms page). `era.eraai.workers.dev` works for testing, but app review goes much faster on your own domain.
   Everything below uses `https://era.eraai.workers.dev`; replace it with your domain once it's set up, and add the
   new redirect URIs too.
2. **The token key.** Era seals every platform token before saving it. Set a 32-byte random key, base64:
   ```
   openssl rand -base64 32
   ```
   Put it in the Era Worker as the secret **`SOCIAL_TOKEN_KEY`** (Cloudflare dashboard → Workers & Pages → era →
   Settings → Variables and Secrets → Add → type *Secret*). If it isn't set, Era falls back to `BYOK_ENCRYPTION_KEY`.
   Never change it later without reconnecting everyone: tokens sealed with the old key won't open.
3. **`SITE_URL`** must be set in the Era Worker (and in Convex, where it already is for the status probe) to the
   site's https address. It's used for the redirect URIs and for the 5-minute "post scheduled videos" job.

All IDs and secrets below go in the **Era Worker** as secrets (same place as above). None of them go in the repo, and
none go in Convex: Convex only ever stores sealed tokens.

## YouTube (Google Cloud)

1. <https://console.cloud.google.com> → create a project (e.g. "Era").
2. **APIs & Services → Library** → enable **YouTube Data API v3**.
3. **OAuth consent screen** → External → app name "Era", support email, your logo, homepage, privacy policy and terms
   links, authorised domain (your domain). Scopes: add
   - `https://www.googleapis.com/auth/youtube.readonly`
   - `https://www.googleapis.com/auth/youtube.upload`
4. **Credentials → Create credentials → OAuth client ID** → Web application.
   - Authorised redirect URI: `https://era.eraai.workers.dev/api/social/youtube/callback`
5. Copy the client ID and secret into the Era Worker as **`YOUTUBE_CLIENT_ID`** and **`YOUTUBE_CLIENT_SECRET`**.

**Review:** while the app is "Testing", only up to 100 test users you list can connect, and their sign-ins expire
after 7 days. To publish it, submit for **verification** (both scopes are *sensitive*, not restricted, so no paid
security assessment): a demo video of the consent flow and how Era uses each scope, plus your domain verified in
Google Search Console. Usually **3–6 weeks**.

**Also required for public uploads:** YouTube makes videos uploaded by *unaudited* API projects private, whatever
privacy you choose. To allow unlisted/public uploads, complete the **YouTube API Services audit** (the "API
compliance audit" form in the YouTube API Services docs). Usually **2–4 weeks**. Until then, posts land as private
and the creator flips them public in YouTube Studio. Quota: 10,000 units/day free; one upload costs ~1,600 units, so
about 6 uploads/day across all customers until you request more quota in the same form.

## TikTok (TikTok for Developers)

1. <https://developers.tiktok.com> → Manage apps → Connect an app. Fill in name, icon, category, description, terms and
   privacy URLs.
2. Add products **Login Kit** and **Content Posting API** (turn on **Direct Post**).
3. Scopes: `user.info.basic`, `video.list`, `video.publish`.
4. Login Kit → Redirect URI: `https://era.eraai.workers.dev/api/social/tiktok/callback` (web).
5. Copy the **Client key** and **Client secret** into the Era Worker as **`TIKTOK_CLIENT_KEY`** and
   **`TIKTOK_CLIENT_SECRET`**.

**Review:** submit the app for review with a demo video of connecting and posting. Usually **1–4 weeks**. Before the app
passes, only the sandbox/test accounts you add can connect. Separately, Content Posting API posts are limited to
**"Only me" (private)** until TikTok's **direct-post audit** passes; Era already defaults TikTok posts to "Only me" and
says so in the Post panel.

## Twitch (Twitch Developer Console)

1. <https://dev.twitch.tv/console> → Register your application. Category: "Application Integration".
2. OAuth Redirect URL: `https://era.eraai.workers.dev/api/social/twitch/callback`
3. Client type: **Confidential**. Create, then **New Secret**.
4. Put the **Client ID** and **Client Secret** in the Era Worker as **`TWITCH_CLIENT_ID`** and **`TWITCH_CLIENT_SECRET`**.

**Review:** none. It works as soon as it's set. Era asks for no extra scopes: it only lists the account's past
broadcasts. Twitch has no official API for downloading a VOD or for chat replay, so Era links each VOD to Twitch's
Video Producer for download, and Clips accepts an exported chat file.

## Instagram (Meta for Developers, "Instagram API with Instagram Login")

1. <https://developers.facebook.com> → My Apps → Create app → use case **"Manage messaging & content on Instagram"**
   (Business type).
2. Add the **Instagram** product → **API setup with Instagram login**.
3. Permissions: `instagram_business_basic`, `instagram_business_content_publish`.
4. **Business login settings** → OAuth redirect URI: `https://era.eraai.workers.dev/api/social/instagram/callback`
5. Copy the **Instagram app ID** and **Instagram app secret** (shown on the API setup page, not the Facebook app ID)
   into the Era Worker as **`INSTAGRAM_CLIENT_ID`** and **`INSTAGRAM_CLIENT_SECRET`**.

**Review:** in Development mode only accounts with a role on the app can connect. For everyone: **Business
Verification** of your company (legal documents) plus **App Review** of both permissions (a screencast of connecting,
importing and publishing, and how the data is used). Usually **2–6 weeks**, then a yearly Data Use Checkup. Only
**professional (business or creator) Instagram accounts** can connect; personal accounts can't, by Meta's rules.
Publishing needs Era's storage to give Instagram a temporary link to the video (R2 does this already).

## After setting the secrets

1. Redeploy isn't needed for Worker secrets; they apply on the next request. Open Settings → **Connected accounts**:
   each platform with its ID and secret set now shows **Connect**.
2. Connect your own account first and check: the account name appears; My style → "Or pick from your channel" lists
   your videos; a finished render shows **Post to…**.
3. Disconnecting revokes Era's access at YouTube, TikTok and Twitch automatically. Instagram has no revoke API; Era
   deletes its token and tells the customer to remove Era under Instagram → Settings → Apps and websites as well.

## Privacy policy lines to add

- Which platforms can be connected, and that Era only reads the customer's own videos and only posts when they press
  Post (or schedule it).
- What's stored: the account name and picture, and the sign-in tokens, encrypted. Deleted on disconnect or account
  deletion.
- That imported videos are treated like any other upload.
