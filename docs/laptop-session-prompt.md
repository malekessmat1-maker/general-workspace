Paste everything below into a Claude session that can use Malek's laptop and browser.

---

Set up Era's social-platform apps and one security switch, using my own logged-in browser.

Era's site is https://era.eraai.workers.dev.

Rules:
- If a site asks for a password, 2FA, a payment, or identity or business documents, stop and ask me to do that part.
- Never put secrets in chat. Type them only into the Cloudflare dashboard as described.

A. Supabase
1. Open https://supabase.com/dashboard and pick the Era project.
2. Go to Authentication → Settings (or Password security).
3. Turn on "Leaked password protection" and Save.

B. Era Worker settings. Open Cloudflare dashboard → Workers & Pages → era → Settings → Variables and Secrets.
1. Make sure SITE_URL = https://era.eraai.workers.dev exists. If it's missing, add it as plain text.
2. Add a Secret named SOCIAL_TOKEN_KEY. Generate the value in a terminal with `openssl rand -base64 32` and paste it straight into the dashboard.

C. Twitch (works the same day)
1. Go to https://dev.twitch.tv/console → Register Your Application.
2. Fill it in:
   - Name: Era AI
   - Redirect URL: https://era.eraai.workers.dev/api/social/callback/twitch
   - Category: Application Integration
   - Client type: Confidential
3. Create it → Manage → New Secret.
4. Add the values to the era worker as Secrets TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET.

D. YouTube
1. Go to https://console.cloud.google.com and create a project called "Era AI".
2. Enable "YouTube Data API v3".
3. Set up the OAuth consent screen:
   - User type: External
   - App name: Era AI
   - Support email: my support inbox
   - Home page: https://era.eraai.workers.dev
   - Privacy and terms links: take them from the site footer
   - Scopes: youtube.readonly and youtube.upload
   - Add me as a test user
4. Create credentials → OAuth client ID → Web application.
   - Redirect URI: https://era.eraai.workers.dev/api/social/callback/youtube
5. Add the values to the era worker as Secrets YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET.
6. Start "Publish app", but ask me before submitting anything that needs documents or a video.

E. TikTok
1. Go to https://developers.tiktok.com → Manage apps → Connect an app.
2. Add these products: Login Kit and Content Posting API.
3. Redirect URI: https://era.eraai.workers.dev/api/social/callback/tiktok
4. Fill in the website, privacy and terms links.
5. Save as a draft. Tell me what the review needs; I'll submit it myself.
6. If a key and secret are shown, add them to the era worker as Secrets TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET.

F. Instagram
1. Go to https://developers.facebook.com → My Apps → Create app → Business, and name it "Era AI".
2. Add the product Instagram → "Instagram API with Instagram Login".
3. Set:
   - Redirect URI: https://era.eraai.workers.dev/api/social/callback/instagram
   - Privacy and terms links
   - Data-deletion URL: the privacy page
4. Take the Instagram app ID and Instagram app secret from the API setup page (not the Facebook app ID). Add them to the era worker as Secrets INSTAGRAM_CLIENT_ID and INSTAGRAM_CLIENT_SECRET.
5. Leave Business Verification and the Advanced Access request to me. Tell me exactly where they are.

G. Check it
1. Open https://era.eraai.workers.dev/settings → Connected accounts, logged in as me.
2. Confirm that each platform whose secrets you set now shows a Connect button.
3. Try connecting Twitch.

At the end, tell me:
- which steps are done;
- which are waiting on me, and why;
- any errors.

Don't include any secret values in that summary.
