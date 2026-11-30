# Higgsfield generations (2026-11-30)
1. gpt_image_2_6, 9:16, quality low, batch 4 (job fe5cb807…; variants a8da2910…, 6b23d5df…, 06567303…):
   "Cinematic vertical film still: a colossal glowing ember-orange jellyfish drifting slowly above a rain-soaked night city street, its long tentacles trailing light through low fog, tiny anonymous silhouettes with umbrellas below looking up, reflections on wet asphalt, deep teal shadows and warm orange glow, anamorphic 35mm look, shallow depth of field, ultra detailed, no text, no logos, no signage"
2. gpt_image_2_6, 16:9, quality low, batch 4 (job 3f8e1c95…; variants 28265fda…, db0c948f…, eae7fd7b…): same prompt with "Cinematic widescreen film still".
3. grok_video_v15_lite 720p 4 s 9:16, start image = job fe5cb807 (job 314a72ca…):
   "The giant glowing jellyfish pulses and drifts slowly forward, tentacles swaying and trailing light, rain falling, fog rolling along the street, umbrellas sway gently, slow cinematic push-in, no text"
4. grok_video_v15_lite 720p 4 s 16:9, start image = db0c948f cropped to 16:9 and uploaded (media 6f4e5666…) (job 08754168…): same prompt, "drifts slowly across the sky".
5. gpt_image_2_6, 9:16, quality low (job 7a444ed5…): "Cinematic vertical film still: a lone surfer silhouette carving inside a towering glass-like wave that glows molten orange in the last light of sunset, spray hanging in the air like sparks, dramatic backlight, deep teal water, 35mm film grain, no text, no logos"
6. grok_video_v15_lite 720p 3 s 9:16, start image = job 7a444ed5 (job 0273b878…): "The surfer carves fast through the glowing barrel wave, spray bursting into sparks of light, water rushing, fast dynamic tracking camera, no text"
Note: the batch-4 image calls report only one result URL in jobs_wait; the other three are listed by show_generations.
