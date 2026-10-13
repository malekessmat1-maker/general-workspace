import type { MotionTypeId } from "@/content/motion";

/**
 * Illustrative samples, 9:16, assembled by hand for this site to show each motion type. They are
 * not automatic outputs of a customer project. Footage is licensed from Mixkit; the "generated"
 * ones use no footage at all (motion graphics only). Files live
 * in /public/samples as {id}.mp4 with a {id}.jpg poster. Names, brands and
 * numbers shown in them are placeholders.
 */
export type SampleUse = "ads" | "creators";
export type Sample = { id: string; type: MotionTypeId; use: SampleUse; title: string; detail: string; generated?: boolean };

export const sampleUses: readonly { id: SampleUse | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ads", label: "For brands & ads" },
  { id: "creators", label: "For creators & YouTube" },
];

export const samples: readonly Sample[] = [
  // Type 1 · Pop-ups
  { id: "podc", type: "type1", use: "creators", title: "Podcast short", detail: "Word-by-word captions, punch-in on the key line, guest tag, waveform, full-episode button." },
  { id: "vlog", type: "type1", use: "creators", title: "Daily vlog", detail: "Hand-drawn day title, outlined captions with jump cuts, stickers, map pin, chapter bar." },
  { id: "teach", type: "type1", use: "creators", title: "Education explainer", detail: "“Why is the sky blue?” with captions, an animated scattering diagram and a key-term card." },
  { id: "pop", type: "type1", use: "creators", title: "Creator", detail: "Face-tracked emoji, name tag, “3 HABITS” sticker, like counter, follow tap." },
  { id: "pod", type: "type1", use: "creators", title: "Podcast clip", detail: "Episode badge, guest name tag, $1M stat card, “HOT TAKE” slam, live waveform." },
  { id: "stream", type: "type1", use: "creators", title: "Game streamer", detail: "Live viewer count, sub alert, stacking chat, “CLUTCH!” slam, goal bar with confetti." },
  { id: "skin", type: "type1", use: "ads", title: "Skincare routine", detail: "Step cards with product bottles, ingredient chips, emoji beside her face, shop card." },
  { id: "doc", type: "type1", use: "ads", title: "Clinic explainer", detail: "Caption-box title, verified name tag, numbered sign cards, sleep stat ring, booking tap." },
  { id: "roof", type: "type1", use: "ads", title: "Travel diary", detail: "Location pin, POV caption, weather, budget counting up, walking-route map, save tap." },
  { id: "shop", type: "type1", use: "ads", title: "Fashion ad", detail: "Price tag pinned to the dress, rating, −30% burst, price drop, shop-now tap." },
  // Type 2 · Full motion
  { id: "compound", type: "type2", use: "creators", generated: true, title: "Finance explainer", detail: "coins, a compound-interest chart with real maths, end slate." },
  { id: "silk", type: "type2", use: "creators", generated: true, title: "History map", detail: "the Silk Road drawing across a parchment map, city by city." },
  { id: "intro", type: "type2", use: "creators", generated: true, title: "Channel intro", detail: "pixel logo build, glitch title, new-episode card, subscribe tap." },
  { id: "parcel", type: "type2", use: "ads", title: "Delivery brand", detail: "Kinetic headline, warehouse footage with live tracking, van driving the route on a map." },
  { id: "food", type: "type2", use: "ads", title: "Food brand", detail: "Ingredient labels on real footage, running timer, calorie ring, recipe card, end card." },
  { id: "tokyo", type: "type2", use: "ads", title: "Travel app", detail: "“48h in Tokyo” over real night streets, phone itinerary with a route, app end card." },
  { id: "fm", type: "type2", use: "ads", title: "Brand film", detail: "Kinetic headline over footage, iris transition, animated results, logo reveal." },
  { id: "app", type: "type2", use: "ads", title: "App launch", detail: "Typed title, 3D phone with a live chart, feature chips, app-icon end card." },
  { id: "sport", type: "type2", use: "ads", title: "Fitness promo", detail: "“NO DAYS OFF.” slams, punch-in cuts, stat bars, 3-2-1-GO countdown." },
  { id: "pres", type: "type2", use: "ads", title: "Software launch", detail: "Kinetic intro, footage card, KPI tiles counting up, chart drawing on, logo end card." },
  // Type 3 · Hybrid
  { id: "essay", type: "type3", use: "creators", title: "Video essay", detail: "Green screen keyed onto a designed set, the title standing behind him, floating notifications." },
  { id: "study", type: "type3", use: "creators", title: "Study with me", detail: "Title behind her on every frame, focus timer, to-do list ticking off, soft rain." },
  { id: "react", type: "type3", use: "creators", title: "Reaction video", detail: "Cut-out face-cam overlapping the screen, the trailer pausing on cue, hype meter." },
  { id: "hyb", type: "type3", use: "creators", title: "Street creator", detail: "“LISBON” behind her on every frame, tracked name label, route map, flash-freeze." },
  { id: "split", type: "type3", use: "creators", title: "Podcast split-screen", detail: "“MONEY” behind the host, tracked labels, waveform divider, quote card." },
  { id: "dance", type: "type3", use: "creators", title: "Music video", detail: "Text wall behind the dancer, neon outline on the beat, RGB glitch, “NEW DROP” stamp." },
  { id: "viral", type: "type3", use: "ads", title: "Social agency", detail: "“GO VIRAL” behind her, restyling from Instagram to TikTok on the cut, floating hearts." },
  { id: "fur", type: "type3", use: "ads", title: "Fashion drop", detail: "Giant text behind her, price tags that move with her outfit, sticker freeze-frame." },
  { id: "walk", type: "type3", use: "ads", title: "Headphones ad", detail: "“LOUDER” behind him as he walks, sound rings from his headphones, spec chips that follow." },
  { id: "ugc", type: "type3", use: "ads", title: "Food creator ad", detail: "“CRUNCH” behind her, stickers orbiting her head, product card, sticker freeze-frame." },
] as const;

export const samplesFor = (type: MotionTypeId, use: SampleUse | "all" = "all") => samples.filter((s) => s.type === type && (use === "all" || s.use === use));
