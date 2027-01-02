# Your checklist: things only you can do

Work through these in order. Each step says where to click, what to do, and what to send back to Claude.
Never paste passwords, keys or secrets into chat. Put them in the place each step names.

---

## Step 1: Start the pro-editor pilot (10 jobs)

Why: real pro edits are what make Era's editing brain better than any competitor's.

1. Open `docs/pro-editor-brief.md` and read it once (about 10 minutes).
2. Have a lawyer look at the release form in that brief before any editor signs it.
3. Create a Google Drive folder called **Era Pro Edits** and give it the subfolder layout described in the brief.
4. Hire 2–3 editors for the 10-job pilot:
   - Where to find them: Upwork, Fiverr Pro, Contra, or editor communities on X or Discord.
   - Pay: about $25 per job.
   - Ask for a short-form portfolio first.
5. Send each editor:
   - the brief;
   - the release form;
   - footage you own (your own recordings, or a client's footage with their signed permission).
   - Do NOT use the "RAW FOOTAGES" folder or famous creators' clips for paid training jobs.
6. When the first jobs land in the Drive folder, tell Claude: **"pro edits are in"**, plus the folder link.
   Claude imports them, checks them, and tells you which editors to keep.
7. After the pilot, scale up to 150–300 jobs at 10–20 a week. Training starts automatically at 150.

---

## Step 2: Register Era's apps on social platforms

Why: this lets users connect their channels, pick past videos for "My style", import streams, and post finished edits.
Full technical details: `docs/platform-app-setup.md`.

Do them in this order: the fastest one is first.

### 2a. Twitch (works the same day, no review)
1. Go to https://dev.twitch.tv/console and log in.
2. Click **Register Your Application**.
3. Fill it in:
   - Name: `Era AI`
   - OAuth Redirect URL: `https://era.eraai.workers.dev/api/social/callback/twitch`
   - Category: `Application Integration`
4. Click **Create**, then **Manage**.
5. Copy the **Client ID**, click **New Secret**, and copy the **Client Secret**.
6. Tell Claude: **"twitch app ready"**. Claude shows you a secure place to paste the two values. Don't paste them in chat.

### 2b. YouTube (sign-in check 3–6 weeks; uploads private until audited)
1. Go to https://console.cloud.google.com and create a project called `Era AI`.
2. Go to **APIs & Services → Library** and enable **YouTube Data API v3**.
3. Go to **OAuth consent screen**:
   - Choose **External**.
   - App name: `Era AI`.
   - Support email: your support inbox.
   - Add your privacy-policy and terms links.
   - Add the scopes `youtube.readonly` and `youtube.upload`.
   - Add yourself as a test user.
4. Go to **Credentials → Create credentials → OAuth client ID**:
   - Type: **Web application**.
   - Authorized redirect URI: `https://era.eraai.workers.dev/api/social/callback/youtube`
5. Copy the Client ID and secret, then tell Claude **"youtube app ready"**.
6. Click **Publish app** and submit it for verification.
7. Separately, fill in the **YouTube API Services audit form** so uploads can be public.

### 2c. TikTok (review 1–4 weeks)
1. Go to https://developers.tiktok.com, log in, and choose **Manage apps → Connect an app**.
2. Add the products **Login Kit** and **Content Posting API**.
3. Fill in the app details:
   - Redirect URI: `https://era.eraai.workers.dev/api/social/callback/tiktok`
   - Your website URL.
   - Privacy and terms links.
   - A short demo video of Era (any screen recording of the editor).
4. Submit for review.
5. When it's approved, copy the Client Key and secret, then tell Claude **"tiktok app ready"**.
6. Later, apply for the **Direct Post** audit, so posts aren't "Only me".

### 2d. Instagram (review 2–6 weeks, plus business verification)
1. Go to https://developers.facebook.com and choose **My Apps → Create app → Business**.
2. Add the product **Instagram** (Instagram API with Instagram Login).
3. Set:
   - Redirect URI: `https://era.eraai.workers.dev/api/social/callback/instagram`
   - Privacy policy and terms links.
   - Data-deletion URL: your privacy page.
4. Complete **Business Verification** in Meta Business Settings (it needs your business documents).
5. Request **Advanced Access** for `instagram_business_content_publish` and `instagram_business_basic`, with a screen recording of the flow.
6. When it's approved, tell Claude **"instagram app ready"**.

Tip: a custom domain (for example `eraai.com`) instead of `workers.dev` makes all four reviews much faster.
If you buy one, tell Claude **"domain is <name>"** and Claude switches every redirect URL over.

---

## Step 3: Supabase safety switch (1 minute)
1. Go to https://supabase.com/dashboard and open your project.
2. Go to **Authentication → Settings** (or **Policies / Password security**).
3. Turn on **Leaked password protection**, then click Save.
4. Tell Claude: **"supabase done"**.

---

## Step 4: Decisions for your pricing pass (whenever you're ready)
Tell Claude your choice for each:
1. **Team seats:** how many seats each plan includes, and the price per extra seat. They're enforced as soon as you decide.
2. **Ultra plan line:** "Ultra AI video shots: 1080p" or "…1080p, with sound".
3. Anything else on the pricing page you want changed.

---

## Step 5: Optional extras
- **Legal notice:** send Claude the legal name and business address to show on the legal notice page. Era currently shows "Cairo, Egypt, address on request".
- **Pexels topics:** add 1 more clip to each of these topics in your Pexels Drive folder, so each has 3:
  - light_leak, signing, stocks, fruit
  - street_food, night_sky, snow, sunrise
  - coding, beach, private_jet, meditation
- **Pexels API key:** if Pexels issues one, put it in GitHub → epoch → Settings → Secrets → `EPOCH_PEXELS_API_KEY`, then tell Claude **"pexels done"**.
- **GitHub Actions budget:** keep an eye on it in GitHub → Settings → Billing. Deploys now only rebuild what changed, so it should last much longer.
