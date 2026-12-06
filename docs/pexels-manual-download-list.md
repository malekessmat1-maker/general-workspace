# Pexels by hand: what to download for Era (only if the API key won't come)

Use this only if Pexels still refuses to issue a key. Without the API, Era can't search Pexels live, so you download a set of clips by hand and Era keeps them in its own b-roll library.

## Rules (read first, 1 minute)
- **Free Pexels videos only**: everything on pexels.com/videos is free. Skip anything marked as a sponsored or paid stock site (iStock, Getty, etc. show up as ads).
- **Videos, not photos**: Era cuts away to moving footage. Photos are optional, listed at the end.
- **Quality:** download **Full HD 1920×1080** (or 1080×1920 for vertical). Click **Free download**, pick **Full HD**, and skip 4K: it's huge and gets scaled down anyway.
- **No people talking to camera, no visible brand logos, no text or watermarks.**
- **3 clips per topic** (more is fine, 5 max). Pick different-looking shots, not three of the same.
- **License note:** Pexels allows these clips to be used inside videos. Era will only cut them into users' edits. It won't offer them as downloads or a browsable stock library, which Pexels doesn't allow.

## How to name files
`topic_number.mp4`, e.g. `money_1.mp4`, `money_2.mp4`, `gym_1.mp4`.
Keep the Pexels page link: copy it into a file called `links.txt` in the same folder, one line per clip (`money_1.mp4 https://www.pexels.com/video/...`). Era records where each clip came from.

## Where to put them
1. In your Google Drive, make a folder called **Era Pexels**.
2. Make one subfolder per section below (Business, Lifestyle, …) and put the clips inside.
3. Tell Claude **"pexels files ready"**. Claude reads the folder through your connected Google Drive, checks every clip (resolution, length, no watermark), tags it by topic, and adds it to Era's b-roll library.

## What to search for (copy each search term into pexels.com/videos)

### 1. Business and money
| Topic name | Search term on Pexels |
|---|---|
| money | money counting cash |
| stocks | stock market chart screen |
| laptop_work | typing laptop office |
| meeting | business meeting team |
| handshake | business handshake |
| startup | startup office team |
| ecommerce | online shopping package |
| phone_scroll | scrolling phone hand |
| city_business | business district skyscrapers |
| signing | signing contract |

### 2. Success and motivation
| Topic name | Search term |
|---|---|
| sunrise | sunrise timelapse |
| mountain_top | hiker mountain summit |
| running | running at sunrise |
| luxury_car | luxury car driving |
| private_jet | private jet |
| yacht | yacht ocean |
| celebration | celebration confetti |
| focus | person focused working night |
| stairs | climbing stairs |
| trophy | trophy winner |

### 3. Fitness and health
| Topic name | Search term |
|---|---|
| gym | gym workout weights |
| boxing | boxing training |
| yoga | yoga outdoors |
| healthy_food | healthy meal prep |
| water | drinking water bottle |
| sleep | person sleeping bed |
| doctor | doctor hospital |
| meditation | meditation calm |

### 4. Food and cooking
| Topic name | Search term |
|---|---|
| cooking | cooking pan kitchen |
| coffee | pouring coffee |
| restaurant | restaurant chef |
| baking | baking bread |
| street_food | street food |
| fruit | fresh fruit slow motion |

### 5. Tech and AI
| Topic name | Search term |
|---|---|
| coding | coding screen code |
| server | data center servers |
| ai_abstract | abstract digital network |
| robot | robot arm |
| smartphone | smartphone app |
| social_media | social media phone likes |
| gaming | gaming setup |
| vr | virtual reality headset |

### 6. Lifestyle and people
| Topic name | Search term |
|---|---|
| friends | friends laughing |
| family | family together home |
| couple | couple walking |
| travel | travel airport |
| beach | beach waves |
| city_night | city night traffic |
| walking_street | people walking street |
| shopping | shopping mall |
| party | party crowd |
| crowd | crowd concert |

### 7. Nature and places
| Topic name | Search term |
|---|---|
| ocean | ocean waves aerial |
| forest | forest drone |
| desert | desert dunes |
| rain | rain window |
| snow | snow falling |
| clouds | clouds timelapse |
| night_sky | stars night sky |
| fire | campfire |

### 8. Middle East and Arabic content
| Topic name | Search term |
|---|---|
| dubai | dubai skyline |
| cairo | cairo city |
| desert_camel | camel desert |
| mosque | mosque |
| arab_market | souk market |
| riyadh | riyadh |

### 9. Emotions and reactions (very useful for edits)
| Topic name | Search term |
|---|---|
| thinking | person thinking |
| stressed | stressed person work |
| happy | happy person smiling |
| shocked | surprised face |
| sad | sad person alone |
| clapping | people clapping |

### 10. Abstract and transitions
| Topic name | Search term |
|---|---|
| light_leak | light leaks |
| smoke | smoke black background |
| particles | particles abstract |
| ink | ink in water |
| bokeh | bokeh lights |
| neon | neon lights |

**Total: 77 topics × 3 clips ≈ 230 clips** (about 4–6 GB at Full HD).

## Photos (optional, if you have time)
Same Drive folder, a subfolder called **Photos**. Ten each of: office desk, food flat-lay, city skyline, nature landscape, gym, laptop and coffee, money, abstract background, Dubai, Cairo. Pick the "Large" size.

## After you're done
Tell Claude **"pexels files ready"**. Everything else is automatic: Claude checks the clips, tags them, uploads them to Era's library, and sends you a test edit that uses them.
