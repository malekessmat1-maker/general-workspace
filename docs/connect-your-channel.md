# Connect your channel (design, not built)

**Goal:** customers can opt in to let Era learn from how their *own* published videos perform. Era already knows the
edit, so performance data turns each export into a labelled example: this edit got 40% retention, that one 70%. Only
the customer's own channel is read, through each platform's official API, with their OAuth consent. Nothing is scraped,
and nothing is downloaded that the customer didn't make with Era.

## What it gives the editing brain

| Signal | Why it matters |
|---|---|
| Views, watch time, average view duration | Did the edit hold attention? |
| Audience retention curve (per second) | *Where* viewers dropped: the hook, a slow middle, a long b-roll |
| Likes, comments, shares, saves | Quality beyond raw reach |
| Traffic source (Shorts feed, search, suggested) | Normalises reach across distribution |

Matching a published video to an Era export: the customer picks the video in Era ("this is my Era edit"), or Era
matches automatically by duration and the first seconds of audio fingerprint against renders from the last 30 days.

## Platforms

### YouTube (YouTube Data API v3 + YouTube Analytics API)

* **Scopes:** `https://www.googleapis.com/auth/youtube.readonly` (list the channel's videos) and
  `https://www.googleapis.com/auth/yt-analytics.readonly` (views, watch time, `audienceWatchRatio` retention).
* **Reviews:**
  * Google OAuth app verification for sensitive scopes: a privacy policy, a homepage, a demo video of the consent flow,
    and a domain the account owns. This takes 3–6 weeks.
  * An audit under the YouTube API Services Terms (developer policies compliance audit), needed before going above
    the default quota.
* **Quota:** 10,000 units/day free. Analytics reports cost 1 unit; `videos.list` 1 unit per call. About 2,000+
  customers a day can sync for free.
* **Cost:** $0 in API fees. Google's verification is free. A security assessment (CASA) is only needed for
  *restricted* scopes, and these two scopes aren't restricted.

### TikTok (Login Kit + Display API; Research API is not available to commercial apps)

* **Scopes:** `user.info.basic` and `video.list`, for each video's view, like, comment and share counts.
  Retention curves are not available to third-party apps.
* **Reviews:** TikTok for Developers app review (app details, a demo video, a privacy policy, and how each scope is
  used). This takes 1–4 weeks, and a production review is needed before the app is public.
* **Cost:** $0 in API fees.
* **Limits:** per-app rate limits; data only for the customer's own public videos.

### Instagram (Instagram API with Instagram Login, professional accounts only)

* **Scopes:** `instagram_business_basic` and `instagram_business_manage_insights`, for reach, plays, average
  watch time (`ig_reels_avg_watch_time`), saves and shares on Reels.
* **Reviews:**
  * Meta App Review for each permission: a screencast and a data-use explanation, plus Business Verification of
    Era's company (legal documents).
  * Data Use Checkup every year.
  * This takes 2–6 weeks.
* **Cost:** $0 in API fees.
* **Limits:** creator or business accounts only (personal accounts can't be connected); 200 calls/hour per account.

## Design

1. **Settings → Connected channels:** "Connect YouTube / TikTok / Instagram". Each runs the platform's OAuth with the
   scopes above, and Era stores the encrypted refresh token per user (the same encryption as the BYOK keys).
   - The consent screen text says: "Era reads your videos' performance to improve its editor. It never posts or changes anything."
   - Disconnecting revokes the token at the platform and deletes the synced numbers.
2. **Matching:** a published video is linked to an Era export, either automatically (duration within 0.5 s plus an
   audio fingerprint of the first 10 s against the customer's renders) or by the customer picking it.
3. **Sync:** a daily job pulls metrics for linked videos at 1, 7 and 28 days after publishing, then stops. The numbers
   are stored on the export's training record in Epoch (`epoch.era_edit_events`, a new `performance` kind). Training
   uses them only while "Help improve Era's editor" is on.
4. **Training use:** the dataset builder (`epoch brain era-dataset`) adds the outcome numbers to each row, so the
   planner can be trained with retention-weighted preferences: edits like the ones that held attention are ranked above
   the ones that didn't. Hosted-model plans stay excluded.
5. **Privacy:**
   - It's opt-in per platform; the EU/UK rules are the same as the editor setting.
   - Only aggregate numbers are kept: no comments' text and no follower lists.
   - Disconnecting or deleting the account deletes all synced data.
   - The Privacy Policy needs a new row for this, with consent as the legal basis everywhere.

## Cost and effort

| Item | Cost |
|---|---|
| Platform API fees | $0 (all three) |
| Google OAuth verification | $0; 3–6 weeks of review |
| Meta Business Verification + App Review | $0; 2–6 weeks; company documents needed |
| TikTok app review | $0; 1–4 weeks |
| Engineering | about 2–3 weeks: OAuth flows, token store, matching, daily sync job, settings UI, privacy text |
| Running cost | under $5/month: a small daily cron on Cloudflare Workers plus a few hundred API calls |

**Owner actions needed before building:**
- A verified domain for the OAuth consent screens (the custom domain, not `*.workers.dev`).
- Company documents for Meta Business Verification.
- A Google Cloud project with the two APIs enabled.
- Developer accounts on TikTok and Meta.

## Not planned

* Reading other creators' videos or analytics. The platforms don't allow it and their terms forbid it.
* Downloading published videos to re-analyse them. Era already has the edit it rendered.
