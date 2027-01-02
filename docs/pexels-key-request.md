# What Era needs from Pexels

## The one thing needed
A **Pexels API key**: one long string of letters and numbers.

Only the key itself is needed. The attribution snippet (the "Photos provided by Pexels" HTML) is not the key; we already handle that.

## How to get it
1. Log in at https://www.pexels.com with your verified account.
2. Go to https://www.pexels.com/api/ and click **"Your API Key"** or **"Request API Key"**.
3. If it asks for details, use:
   - **Website / app URL:** https://era.eraai.workers.dev
   - **Name:** Era AI
   - **Description:** "AI video editor. When a user asks for b-roll, Era searches the Pexels API for videos that match what they are talking about and places them in their edit. We show 'Photos and videos provided by Pexels' with a link wherever Pexels results appear. No bulk downloading or mirroring; live per-edit searches only, a few hundred requests a day at first."
4. Copy the key that appears.

### If it says the key "cannot be issued"
- Try another browser or a private window, with VPN and ad-blockers off.
- Check that your account has a name and profile filled in.
- Send the email already saved in your Gmail Drafts (to api@pexels.com). It asks them to issue the key or say what's blocking it.

## Where to put the key (don't paste it in chat)
1. Open https://github.com/malekessmat1-maker/epoch/settings/secrets/actions
2. Click **EPOCH_PEXELS_API_KEY**, then **Update secret** (or **New repository secret** with that exact name if it's missing).
3. Paste the key and click **Save**.
4. Tell Claude **"pexels done"**. Claude will redeploy Epoch, test a live edit with Pexels clips, and send you the sample.

## Quick check that the key works (optional)
On a computer, run:
```
curl -H "Authorization: YOUR_KEY" "https://api.pexels.com/videos/search?query=ocean&per_page=1"
```
If it prints JSON with `"videos"`, the key works. If it says `Unauthorized`, the key is wrong or not active yet.
