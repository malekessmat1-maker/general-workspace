/** The editor's pages in Egyptian Arabic. The English sentence is the key: what is not in the list stays as it is, so an English
 *  page never changes. `{0}` stands for a value. tests/genesis-say.test.ts looks for sentences of the pages that are missing here. */

export type Tongue = "en" | "ar";

/** The cookie: a language somebody pressed ("ar", "en"), or one the page took from what they wrote ("ar?"). */
export const KEPT_IN = "era_editor_language";

/** What they pressed counts first, then the language they write in, then the one their browser asks for. */
export function tongueOf(kept: string | null | undefined, accepts: string | null | undefined): Tongue {
  const k = kept?.replace("?", "");
  if (k === "ar" || k === "en") return k;
  return /^\s*ar\b/i.test(accepts ?? "") ? "ar" : "en";
}

const AR: Record<string, string> = {
  // every page
  "Editor home": "الرئيسية", "Era DNA": "Era DNA", "Loading": "بيحمّل", "Delete": "امسح", "Close": "اقفل", "Cancel": "إلغاء", "Remove": "شيل", "Try again": "جرب تاني", "Stop": "وقّف",
  "Listen": "اسمع", "New edit": "فيديو جديد", "Automatic edit": "مونتاج تلقائي", "Duplicate": "اعمل نسخة", "Yes, always": "أيوه، دايمًا", "No": "لأ", "Skip": "عدّي", "Back": "ارجع", "Name": "الاسم",
  "Could not reach Era. Check your connection and try again.": "مش قادرين نوصل لإيرا. بص على النت وجرب تاني.",
  "You were signed out. Log in again to continue.": "خرجت من حسابك. ادخل تاني عشان تكمل.",
  "That did not work. Try again.": "ماظبطتش. جرب تاني.",
  "The upload did not finish. Try again.": "الرفع ماكملش. جرب تاني.",
  "The upload was interrupted. Check your connection and try again.": "الرفع اتقطع. بص على النت وجرب تاني.",
  "The upload was interrupted. Check your connection and try again: it goes on where it stopped.": "الرفع اتقطع. بص على النت وجرب تاني: هيكمل من المكان اللي وقف عنده.",
  "The editor takes MP4, MOV and WebM videos.": "المونتير بياخد فيديوهات MP4 وMOV وWebM.",
  "This browser cannot read Apple's HEIC photos. Open the page in Safari, or save the photo as JPEG and add that.": "المتصفح ده مش بيفتح صور HEIC بتاعة أبل. افتح الصفحة من Safari، أو احفظ الصورة JPEG وضيفها.",
  "Add a photo (JPEG, PNG or WebP) or a clip (MP4, MOV or WebM).": "ضيف صورة (JPEG أو PNG أو WebP) أو لقطة (MP4 أو MOV أو WebM).",
  "This is bigger than 95 MB. Add only the part you want to show, or a smaller copy.": "ده أكبر من 95 ميجا. ضيف الجزء اللي عايز تظهره بس، أو نسخة أصغر.",

  // the editor's home
  "Era editor": "محرر إيرا", "What are we making?": "هنعمل إيه النهارده؟", "Ways to start": "طرق تبدأ بيها",
  "Drop your footage, say what you want, get a finished edit you can change by asking.": "ارفع الفيديو بتاعك، وقول عايز إيه، وهيجيلك مونتاج جاهز تعدل فيه بالكلام.",
  "Your style is on: {0}. See it, change it, or add another.": "الستايل بتاعك شغال: {0}. شوفه، أو غيره، أو ضيف واحد تاني.",
  "Pick between pairs of clips from your own video. Every edit then starts from your taste.": "اختار بين لقطتين لقطتين من الفيديو بتاعك. وبعدها كل مونتاج هيبدأ من ذوقك.",
  "Show a video you love and get your footage cut the way it is.": "ورّينا فيديو عاجبك، ونعمل مونتاج الفيديو بتاعك بنفس طريقته.",
  "Not finished yet": "لسه ماخلصش", "One moment": "لحظة واحدة", "Your edits": "فيديوهاتك", "Loading your edits": "بنحمّل فيديوهاتك",
  "Nothing here yet. Your edits appear here with every version you make.": "لسه مفيش حاجة هنا. فيديوهاتك هتظهر هنا بكل نسخة تعملها.",
  "Waiting to start": "مستني يبدأ", "Watching your footage": "بيتفرج على الفيديو", "Planning": "بيخطط", "Making extras": "بيعمل الإضافات", "Drawing": "بيرسم",
  "Ready to review": "جاهز تشوفه", "Exported": "اتصدّر", "Stopped with a problem": "وقف بسبب مشكلة", "Cancelled": "اتلغى",
  "version {0}": "نسخة {0}", "film {0}": "فيلم {0}", "Recently deleted ({0})": "اتمسح قريب ({0})", "Can be restored until {0}": "ممكن يرجع لحد {0}", "Restore": "رجّعه", "Restored.": "رجع.",
  "Delete for good": "امسحه نهائي", "Delete now": "امسح دلوقتي", "Deleted for good, with its videos.": "اتمسح نهائي هو والفيديوهات بتاعته.",
  "What works right now": "إيه اللي شغال دلوقتي", "Your photos and clips": "صورك ولقطاتك", "Your names and words": "الأسماء والكلمات بتاعتك", "Voices and permissions": "الأصوات والتصاريح",
  "Private comparisons: which edit is better?": "مقارنات خاصة: أنهي مونتاج أحسن؟",
  "Checking the editor": "بنطمن على المونتير", "The editor is not answering.": "المونتير مش بيرد.", "Your edits are safe. This page checks again every few seconds.": "فيديوهاتك في أمان. الصفحة دي بتجرب تاني كل كام ثانية.",
  "Director": "المخرج", "Transcription": "كتابة الكلام", "Rendering": "رسم الفيديو", "Voice": "الصوت", "Picture check": "مراجعة الصورة", "Music and footage": "المزيكا واللقطات", "Queue": "الدور", "Storage": "التخزين",
  "Automatic edits": "مونتاج تلقائي", "Changes in your own words": "تعديلات بكلامك", "A choice of different films": "اختيار بين أفلام مختلفة", "Style test": "اختبار الستايل",
  "Edit from a reference video": "مونتاج زي فيديو مثال", "Your own photos and clips": "صورك ولقطاتك", "Names spelled your way": "الأسماء مكتوبة بطريقتك", "A ready-made voice that reads your words": "صوت جاهز بيقرا كلامك",
  "Speaking in your own voice": "الكلام بصوتك إنت", "Stock footage": "لقطات جاهزة", "Dubbing and translation": "دبلجة وترجمة",
  "Working": "شغال", "Limited": "شغال جزئيًا", "Busy": "مشغول", "Not available": "مش متاح", "Available": "متاح", "Models": "الموديلات", "Last problem": "آخر مشكلة", "None": "مفيش",
  "Missing: {0}": "ناقص: {0}", "All {0} installed on this machine": "كل الـ{0} موجودين على الجهاز ده", "A step did not finish": "فيه خطوة ماكملتش",

  // a new edit
  "Footage in.": "ارفع الفيديو.", "Your own pictures (optional)": "صورك إنت (اختياري)", "Photos and clips Era can show at the moment you talk about them.": "صور ولقطات إيرا ممكن تظهرها وإنت بتتكلم عنها.",
  "What do you want?": "عايز إيه؟", "Make it fire": "خليها نار", "Ideas": "أفكار", "Shape": "الشكل", "Tall": "بالطول", "Square": "مربع", "Wide": "بالعرض",
  "Choose one, or leave it to Era: a short film is tall, a long one may be wide.": "اختار واحد، أو سيبها على إيرا: الفيديو القصير بيبقى بالطول، والطويل ممكن يبقى بالعرض.",
  "Your style": "الستايل بتاعك", "The one that fits (automatic)": "اللي يناسب (تلقائي)", "No style, surprise me": "من غير ستايل، فاجئني", "Starts from {0}: {1}": "هيبدأ من {0}: {1}", "In every edit: {0}": "في كل مونتاج: {0}",
  "Nothing you saved is used for this edit.": "مفيش حاجة من اللي حفظته هتتستخدم في الفيديو ده.", "What you write above always wins over your style.": "اللي بتكتبه فوق دايمًا أهم من الستايل.",
  "Make it yours first": "خليه بتاعك الأول", "Pick between short clips made from this video. About two minutes, and every edit after that starts from your taste.": "اختار بين لقطات قصيرة من الفيديو ده. حوالي دقيقتين، وبعدها كل مونتاج يبدأ من ذوقك.",
  "Take the style test": "ابدأ اختبار الستايل", "Add a video first: the examples are made from it.": "ضيف فيديو الأول: الأمثلة بتتعمل منه.",
  "Your example film {0} had not arrived when the page was closed.": "الفيديو المثال {0} ماكانش وصل لما الصفحة اتقفلت.", "Add it again": "ضيفه تاني", "Go on without it": "كمّل من غيره",
  "Starting": "بيبدأ", "Uploading your video first": "بنرفع الفيديو الأول", "Learning from your example first": "بنتعلم من المثال بتاعك الأول", "Make my edit": "اعمل المونتاج",
  "Your edit starts by itself as soon as your video has arrived. Keep this page open.": "المونتاج هيبدأ لوحده أول ما الفيديو يوصل. سيب الصفحة دي مفتوحة.",
  "Your edit starts by itself as soon as Era has learned the style. Keep this page open.": "المونتاج هيبدأ لوحده أول ما إيرا تتعلم الستايل. سيب الصفحة دي مفتوحة.",
  "Stop waiting": "مش هستنى", "Learning from an example usually takes one to two minutes.": "التعلم من المثال بياخد في العادة من دقيقة لدقيقتين.",
  "These uploads are no longer on the server (they are kept for a day). Add your videos again.": "الفيديوهات دي مابقتش على السيرفر (بتفضل يوم واحد). ضيف فيديوهاتك تاني.",
  "Your videos or your example film are no longer on the server. Add your videos again, or choose another example.": "فيديوهاتك أو الفيديو المثال مابقوش على السيرفر. ضيف فيديوهاتك تاني، أو اختار مثال تاني.",
  "{0} is not here yet. Remove it to go on.": "{0} لسه ماوصلش. شيله عشان تكمل.", "{0} is not here yet. Choose it again, or remove it to go on.": "{0} لسه ماوصلش. اختاره تاني، أو شيله عشان تكمل.",
  "{0} is not here yet. Try it again, or remove it to go on.": "{0} لسه ماوصلش. جربه تاني، أو شيله عشان تكمل.",
  "Add a video first. ضيف فيديو الأول.": "ضيف فيديو الأول.", "Add a video with sound first. ضيف فيديو فيه صوت الأول.": "ضيف فيديو فيه صوت الأول.",
  "Choose the example first, or go on without one.": "اختار المثال الأول، أو كمّل من غيره.",
  "Your example film had not arrived. Add it again, or go on without it.": "الفيديو المثال ماكانش وصل. ضيفه تاني، أو كمّل من غيره.",
  "Tick the box under your example film, or cancel the example.": "علّم على المربع اللي تحت الفيديو المثال، أو الغي المثال.",
  "Your example film could not be used. Remove it to go on without it, or add another one.": "الفيديو المثال ماينفعش يتستخدم. شيله وكمّل من غيره، أو ضيف واحد تاني.",
  "{0} did not arrive, so the edit has not started. Try it again, or remove it.": "{0} ماوصلش، فالمونتاج مابدأش. جربه تاني، أو شيله.",
  "The edit has not started: add a video with sound first.": "المونتاج مابدأش: ضيف فيديو فيه صوت الأول.",
  "Your example film could not be used, so the edit has not started. Remove it to go on without it, or add another one.": "الفيديو المثال ماينفعش يتستخدم، فالمونتاج مابدأش. شيله وكمّل من غيره، أو ضيف واحد تاني.",

  // uploads
  "Add another video": "ضيف فيديو كمان", "Drop your videos here, or choose them": "اسحب فيديوهاتك هنا، أو اختارها", "Drop a video here, or choose it": "اسحب فيديو هنا، أو اختاره",
  "MP4, MOV or WebM, with someone speaking, up to {0} minutes and 2 GB each": "MP4 أو MOV أو WebM، فيه حد بيتكلم، لحد {0} دقيقة و2 جيجا للفيديو",
  "{0} of {1}": "{0} من {1}", "Checking the file": "بنراجع الملف", "Next": "اللي بعده", "Remove {0}": "شيل {0}", "Uploading {0}": "بنرفع {0}",
  "This video had not arrived when the page was closed. Choose it again: what was already sent does not have to be sent twice.": "الفيديو ده ماكانش وصل لما الصفحة اتقفلت. اختاره تاني: اللي اترفع مش هيترفع مرتين.",
  "This file is {0}, and the editor takes files of up to 2 GB. Save it smaller, or upload the part you want to use.": "الملف ده {0}، والمونتير بياخد ملفات لحد 2 جيجا. صغّره، أو ارفع الجزء اللي عايز تستخدمه.",
  "This video is {0} long, and the editor takes videos of up to {1} minutes. Upload the part you want to use, or cut it into two videos.": "الفيديو ده مدته {0}، والمونتير بياخد فيديوهات لحد {1} دقيقة. ارفع الجزء اللي عايز تستخدمه، أو قسمه فيديوهين.",

  "No sound in this one, so the story comes from your other videos. To show it while you talk, add it under “Your own pictures”.": "من غير صوت، فالقصة هتيجي من الفيديوهات التانية. عشان يظهر وإنت بتتكلم، ضيفه تحت في «صورك إنت».",

  // an example film
  "Edit it like another film": "مونتاج زي فيديو تاني", "No example": "من غير مثال", "Studying how \"{0}\" is edited. You can keep writing.": "بندرس مونتاج \"{0}\". كمّل كتابة عادي.",
  "What it learned from this film": "اتعلم إيه من الفيديو ده", "Overall look": "الشكل العام", "Colours": "الألوان", "A colour for each speaker": "لون لكل متكلم", "Opening": "البداية", "Chapter cards": "كروت الفصول",
  "Boards": "اللوحات", "Pictures and cards": "الصور والكروت", "Camera and pace": "الكاميرا والسرعة",
  "personal letter, words beside the speaker": "رسالة شخصية، الكلام جنب المتكلم", "calm documentary": "وثائقي هادي", "clean and minimal": "نضيف وبسيط", "high energy": "طاقة عالية", "modern commercial": "إعلان حديث",
  "long, still shots": "لقطات طويلة وثابتة", "quick cuts": "قطعات سريعة", "about {0} every 10 seconds": "حوالي {0} كل 10 ثواني", "yes": "أيوه", "Measured: {0}.": "المقاس: {0}.",
  "It will not imitate {0}. No words, pictures, music or voices are copied.": "مش هيقلد {0}. مفيش كلام أو صور أو مزيكا أو أصوات بتتنسخ.", "Forget this example": "انسى المثال ده",
  "Tick the box and Era starts learning from it.": "علّم على المربع وإيرا هتبدأ تتعلم منه.", "Add an example film": "ضيف فيديو مثال", "Example film": "فيديو مثال",
  "I made this film or may use it as an example. Era learns how it is edited and copies nothing that is in it.": "الفيديو ده بتاعي أو مسموحلي أستخدمه كمثال. إيرا بتتعلم المونتاج بتاعه ومش بتنسخ أي حاجة جواه.",
  "The example film you had chosen is no longer here. Choose another one, or go on without it.": "الفيديو المثال اللي اخترته مابقاش موجود. اختار واحد تاني، أو كمّل من غيره.",

  // own pictures
  "Loading your pictures": "بنحمّل صورك", "Add photos or clips": "ضيف صور أو لقطات", "These pictures are mine, or I may use them. They are shown only in my own edits.": "الصور دي بتاعتي، أو مسموحلي أستخدمها. بتظهر في فيديوهاتي أنا بس.",
  "Add this file:": "ضيف الملف ده:", "Add these {0} files:": "ضيف الـ{0} ملفات دول:", " and {0} more": " و{0} كمان", "Add it": "ضيفه", "Add them": "ضيفهم", "Reading {0}": "بنقرا {0}", "Adding {0}": "بنضيف {0}", "{0} left": "فاضل {0}",
  "What is in it?": "فيها إيه؟", "Our first oven, 2019": "أول فرن لينا، 2019", "Saving.": "بيتحفظ.", "Shown when you say: {0}": "بتظهر لما تقول: {0}",
  "These words are too general. Name the thing, the place or the person.": "الكلام ده عام أوي. اكتب اسم الحاجة أو المكان أو الشخص.", "Without words it is never shown.": "من غير كلام مش هتظهر أبدًا.", "Open {0}": "افتح {0}", "this picture": "الصورة دي",
  "In {0} edits": "في {0} فيديوهات", "In 1 edit": "في فيديو واحد", "Not used yet": "لسه ما اتستخدمتش", "Remove for good": "شيلها نهائي",
  "Nothing here yet. Start with the things you talk about most: your place, your product, your people.": "لسه مفيش حاجة هنا. ابدأ بالحاجات اللي بتتكلم عنها أكتر: مكانك، منتجك، ناسك.",
  "And {0} more ready to be shown when you talk about them.": "و{0} كمان جاهزين يظهروا لما تتكلم عنهم.", "{0} pictures ready to be shown when you talk about them.": "{0} صور جاهزة تظهر لما تتكلم عنها.", "1 picture ready to be shown when you talk about it.": "صورة واحدة جاهزة تظهر لما تتكلم عنها.", "See all": "شوف الكل",
  "Show the real thing.": "ورّي الحاجة الحقيقية.", "When you talk about your shop, your edit can show your shop. Add a picture, say what is in it, and Era shows it at the moment you mention it.": "لما تتكلم عن محلك، الفيديو ممكن يظهر محلك. ضيف صورة، واكتب فيها إيه، وإيرا هتظهرها وإنت بتقولها.",
  "Adding your own pictures is not switched on.": "إضافة صورك مش شغالة.", "Only you can see these. Where and with what a picture was taken is removed when you add it. If you remove one, finished edits that show it keep their copy.": "محدش بيشوفهم غيرك. مكان التصوير ونوع الكاميرا بيتشالوا لما تضيف الصورة. لو شلت صورة، الفيديوهات الجاهزة اللي فيها هتفضل زي ما هي.",
  "Spelled the way you spell it.": "مكتوبة زي ما بتكتبها.", "Your name, your guests, your products. When your next recording says one of them, the captions write it like this.": "اسمك، ضيوفك، منتجاتك. لما التسجيل الجاي يقول واحد منهم، الكابشن هيكتبه كده.",
  "Your own words are not switched on.": "الكلمات بتاعتك مش شغالة.", "A name or a word": "اسم أو كلمة", "Loading your words": "بنحمّل كلماتك", "Remove it": "شيلها", "Said like this": "بتتنطق كده", "(only for ready-made voices)": "(للأصوات الجاهزة بس)", "Leave empty if it reads as written": "سيبها فاضية لو بتتقري زي ما هي مكتوبة",
  "Nothing here yet. Names you correct while an edit is made are added here if you leave “Remember them” ticked.": "لسه مفيش حاجة هنا. الأسماء اللي بتصححها وقت المونتاج بتضاف هنا لو سبت علامة «افتكرهم».",
  "Only your recordings use these. A word goes in only where the recording really sounds like it.": "تسجيلاتك إنت بس اللي بتستخدمهم. الكلمة بتتكتب بس لما التسجيل يبقى فعلًا بيقولها.", "Saved. ": "اتحفظت. ", "Once heard as {0}.": "اتسمعت مرة {0}.",

  // the style test and a style
  "First version": "النسخة الأولى", "Second version": "النسخة التانية", "Playing": "شغال", "This one": "دي", "Both": "الاتنين", "Neither": "ولا واحدة", "The example is loading": "المثال بيحمّل",
  "{0} of {1} to {2}": "{0} من {1} إلى {2}", "Question {0}, at most {1}": "سؤال {0}، بالكتير {1}",
  "Making your examples": "بنعمل الأمثلة بتاعتك", "Finding a good moment in your video.": "بندور على لحظة حلوة في الفيديو بتاعك.", "{0} of {1} pairs drawn. The next question opens as soon as its pair is ready.": "اترسم {0} من {1}. السؤال الجاي هيفتح أول ما اللقطتين بتوعه يجهزوا.",
  "The first pair usually takes one to two minutes.": "أول لقطتين بياخدوا في العادة من دقيقة لدقيقتين.",
  "The examples could not be made": "الأمثلة ماتعملتش", "This video did not work for the test. Delete this style and start again with a video in which someone speaks for at least a few seconds.": "الفيديو ده مانفعش للاختبار. امسح الستايل ده وابدأ تاني بفيديو فيه حد بيتكلم كام ثانية على الأقل.",
  "Start again": "ابدأ تاني", "Do not want this style any more?": "مش عايز الستايل ده خلاص؟", "Delete this style": "امسح الستايل ده", "This style was not found. It may have been deleted.": "الستايل ده مش موجود. ممكن يكون اتمسح.",
  "Which words would you post?": "أنهي كلام تنشره؟", "How should the camera feel?": "عايز الكاميرا تبقى عاملة إزاي؟", "Which colours feel like you?": "أنهي ألوان شبهك؟", "Graphics, or just the footage?": "رسومات، ولا الفيديو بس؟",
  "Turn the sound on. Music, or only the voice?": "شغل الصوت. مزيكا، ولا الصوت بس؟", "How often should the picture change?": "الصورة تتغير كل قد إيه؟", "Which letters are more you?": "أنهي حروف شبهك أكتر؟", "Which mood?": "أنهي جو؟", "How big should the words be?": "الكلام يبقى كبير قد إيه؟",
  "Which first second would stop you?": "أنهي أول ثانية توقفك؟", "Turn the sound on. With effects, or without?": "شغل الصوت. بمؤثرات، ولا من غير؟", "A strong look, or natural?": "ألوان قوية، ولا طبيعية؟", "A moving camera, or a still one?": "كاميرا بتتحرك، ولا ثابتة؟", "Where should the words sit?": "الكلام يبقى فين؟",
  "Loud, bold captions": "كابشن قوي وتقيل", "Quiet, small captions": "كابشن هادي وصغير", "Heavy modern letters": "حروف تقيلة وحديثة", "Elegant classic letters": "حروف كلاسيك شيك", "Large text": "كلام كبير", "Small text": "كلام صغير", "The picture changes often": "الصورة بتتغير كتير", "Shots stay longer": "اللقطات بتفضل أطول",
  "Quick punch-ins": "زوم سريع", "Slow, smooth moves": "حركة بطيئة وناعمة", "A moving camera": "كاميرا بتتحرك", "A still camera": "كاميرا ثابتة", "Warm colours": "ألوان دافية", "Cool, clean colours": "ألوان باردة ونضيفة", "A strong colour look": "ألوان قوية", "Natural colours": "ألوان طبيعية", "Dark and moody": "غامق وله جو", "Bright and light": "فاتح ومنور",
  "Music under the voice": "مزيكا تحت الصوت", "Only the voice": "الصوت بس", "Sound effects": "مؤثرات صوت", "No sound effects": "من غير مؤثرات", "Animated graphics": "رسومات متحركة", "Only the footage": "الفيديو بس", "Opens with a title": "بيبدأ بعنوان", "Opens on the person": "بيبدأ على الشخص", "Words in the middle": "الكلام في النص", "Words low on the picture": "الكلام تحت في الصورة",
  "No strong preference": "مفيش تفضيل واضح", "Not asked yet": "لسه ما اتسألش", "Clear from your answers": "واضح من إجاباتك", "A first idea, not sure yet": "فكرة أولى، لسه مش أكيد", "From your saved edit": "من الفيديو اللي حفظته", "Set by you": "إنت اللي حددته", "Era decides per video": "إيرا بتقرر لكل فيديو", "{0} or {1}": "{0} أو {1}", "Not set": "مش محدد",
  "In every edit": "في كل مونتاج", "Name of this style": "اسم الستايل ده", "What you asked for with words like “always” or “from now on”. It counts for new edits, whatever style they start from.": "اللي طلبته بكلام زي «دايمًا» أو «من دلوقتي». بيتحسب لكل مونتاج جديد، مهما كان الستايل اللي بيبدأ منه.",
  "From {0} answers": "من {0} إجابة", "Kept from {0}": "محفوظ من {0}", "this edit": "الفيديو ده", "Saved from an edit or set by hand": "محفوظ من فيديو أو متظبط بالإيد", ". Answered by an automated test, not by a person": ". اختبار آلي اللي جاوب، مش شخص", ". Switched off: edits do not use it": ". مقفول: المونتاج مش بيستخدمه",
  "Back to my edit": "ارجع للفيديو بتاعي", "Start an edit in this style": "ابدأ مونتاج بالستايل ده", "Start an edit": "ابدأ مونتاج", "Use it for new edits": "استخدمه في المونتاج الجديد", "Copied as {0}.": "اتنسخ باسم {0}.",
  "You asked for this in {0} edits. Always start that way?": "طلبت ده في {0} فيديوهات. نبدأ كده دايمًا؟", "What it does": "بيعمل إيه", "What this style does": "الستايل ده بيعمل إيه", "Nothing at the moment.": "مفيش حاجة دلوقتي.",
  "Nothing yet. Keep the look of a finished edit under this name, or set it below.": "لسه مفيش حاجة. احفظ شكل فيديو جاهز بالاسم ده، أو ظبطه من تحت.", "Nothing beyond your answers below.": "مفيش حاجة غير إجاباتك اللي تحت.", "Fine tuning": "ظبط دقيق", "Moving one of these replaces the exact look above for that part.": "لو حركت واحد من دول، هياخد مكان الشكل اللي فوق في الجزء ده.",
  "Use it for": "استخدمه لـ", "Switch off": "اقفله", "Switch on": "شغله", "Forget all answers": "انسى كل الإجابات", "Start over": "ابدأ من الأول", "Forget all of it": "انسى كله",
  "Everything": "كل حاجة", "My personal brand": "البراند الشخصي", "Business": "شغل", "A podcast": "بودكاست", "YouTube": "يوتيوب", "Social media": "سوشيال ميديا", "Ads": "إعلانات", "A client": "عميل", "Something else": "حاجة تانية",
  "Switched off: edits do not use it": "مقفول: المونتاج مش بيستخدمه", "Counts in every edit": "محسوب في كل مونتاج", "New edits start from this style": "المونتاج الجديد بيبدأ من الستايل ده", "Used when you choose it or name it in your request": "بيتستخدم لما تختاره أو تقول اسمه في طلبك",
  "Used when your words are about personal videos, or when you choose it": "بيتستخدم لما كلامك يبقى عن فيديوهات شخصية، أو لما تختاره", "Used when your words are about business, or when you choose it": "بيتستخدم لما كلامك يبقى عن الشغل، أو لما تختاره", "Used when your words are about ads, or when you choose it": "بيتستخدم لما كلامك يبقى عن الإعلانات، أو لما تختاره",
  "Take out: {0}": "شيل: {0}", "Take this out": "شيل دي", "{0}: taken out. Era decides that per video again.": "{0}: اتشالت. إيرا هترجع تقررها لكل فيديو.", "Take back the last change": "رجّع آخر تغيير",
  "From an edit you like": "من فيديو عاجبك", "Its captions, colours, music, graphics and camera are kept as they are. In an edit you can also just write “Keep this version as my style”.": "الكابشن والألوان والمزيكا والرسومات والكاميرا بيتحفظوا زي ما هم. وممكن كمان تكتب جوه الفيديو «احفظ النسخة دي كستايل بتاعي».",
  "The edit you like": "الفيديو اللي عاجبك", "Keep its look": "احفظ شكله", "Your taste, kept.": "ذوقك، محفوظ.", "Your edits can start from a look you like: one you keep from a finished edit, or one you find in a short test. What you write for an edit always comes first.": "المونتاج ممكن يبدأ من شكل عاجبك: واحد تحفظه من فيديو جاهز، أو واحد تلاقيه في اختبار قصير. واللي بتكتبه للفيديو دايمًا بييجي الأول.",
  "You asked for this with words like “always” or “from now on”. It counts for new edits, whatever style they start from.": "طلبت ده بكلام زي «دايمًا» أو «من دلوقتي». بيتحسب لكل مونتاج جديد، مهما كان الستايل اللي بيبدأ منه.", "Nothing at the moment. Write “always” or “from now on” in an edit to add something.": "مفيش حاجة دلوقتي. اكتب «دايمًا» أو «من دلوقتي» جوه فيديو عشان تضيف حاجة.", " It is switched off.": " هو مقفول.",
  "Your styles": "الستايلات بتاعتك", "Says nothing yet": "لسه مابيقولش حاجة", "Test not finished": "الاختبار ماخلصش", "Has a question for you": "عنده سؤال ليك",
  "Find your style in a short test": "لاقي الستايل بتاعك في اختبار قصير", "You see two versions of the same moment from your own video and pick the one you would post. It takes 8 to 12 pairs, about two minutes.": "هتشوف نسختين من نفس اللحظة من الفيديو بتاعك، وتختار اللي كنت هتنشرها. من 8 لـ 12 سؤال، حوالي دقيقتين.",
  "The examples will be made from {0}.": "الأمثلة هتتعمل من {0}.", "your video": "الفيديو بتاعك", "Or use the footage of an edit": "أو استخدم لقطات فيديو عملته", "Choose an edit": "اختار فيديو", "My style": "الستايل بتاعي",
  "Use my answers to shape my own edits. They are not shared and not used to train anything else.": "استخدموا إجاباتي في المونتاج بتاعي أنا. مش بتتشارك ومش بتتستخدم في تدريب أي حاجة تانية.", "Start the test": "ابدأ الاختبار",
  "Tick the box so your answers may be used.": "علّم على المربع عشان نقدر نستخدم إجاباتك.", "Choose a video for the examples.": "اختار فيديو للأمثلة.", "That video is no longer on the server. Add it again.": "الفيديو ده مابقاش على السيرفر. ضيفه تاني.",

  // one edit
  "Listening to what is said": "بيسمع الكلام", "Finding faces and cuts in your footage": "بيدور على الوشوش والقطعات في الفيديو", "Choosing the story and the look": "بيختار القصة والشكل", "Drawing the video": "بيرسم الفيديو", "Mixing the sound": "بيظبط الصوت", "Checking the result frame by frame": "بيراجع النتيجة كادر كادر",
  "Finding the faces and the cuts in your footage": "بيدور على الوشوش والقطعات في الفيديو", "Working out what your request changes": "بيشوف طلبك هيغير إيه", "Fixing what the check found": "بيصلح اللي المراجعة لقته",
  "Making your edit": "بيعمل المونتاج", "Changing your edit": "بيعدل الفيديو", "Exporting in full quality": "بيصدّر بأعلى جودة", "Making this film": "بيعمل الفيلم ده", "Waiting: {0} jobs before yours": "مستني: فيه {0} قبلك", "Waiting: 1 job before yours": "مستني: فيه واحد قبلك", "Stopping": "بيوقف", " (done)": " (خلص)", "{0} of {1} frames": "{0} من {1} كادر", "Frames drawn": "الكادرات اللي اترسمت",
  "About {0} left for drawing, at the speed measured now": "فاضل حوالي {0} رسم، بالسرعة اللي ماشي بيها دلوقتي", "{0} s": "{0} ث",
  "It starts by itself when that job is done. One film can take 20 minutes or more. You can close this page: the work goes on, and you find it under Your edits.": "هيبدأ لوحده لما اللي قبلك يخلص. الفيلم الواحد ممكن ياخد 20 دقيقة أو أكتر. تقدر تقفل الصفحة: الشغل هيكمل، وهتلاقيه في فيديوهاتك.",
  "It starts by itself when those jobs are done. One film can take 20 minutes or more. You can close this page: the work goes on, and you find it under Your edits.": "هيبدأ لوحده لما اللي قبلك يخلصوا. الفيلم الواحد ممكن ياخد 20 دقيقة أو أكتر. تقدر تقفل الصفحة: الشغل هيكمل، وهتلاقيه في فيديوهاتك.",
  "This is the longest step. It usually takes some minutes, and can take 20 or more. You can close this page: the work goes on, and you find it under Your edits.": "دي أطول خطوة. في العادة بتاخد كام دقيقة، وممكن تاخد 20 أو أكتر. تقدر تقفل الصفحة: الشغل هيكمل، وهتلاقيه في فيديوهاتك.",
  "See the style": "شوف الستايل", "Have a look at": "بص عند", "Tell me if you want it changed.": "لو عايزها تتغير قولي.", "What changed exactly": "اتغير إيه بالظبط", "Same as before: {0}.": "زي ما هو: {0}.", "Checked: everything else is unchanged": "اتراجع: كل حاجة تانية زي ما هي",
  "What you asked for in every film was done here too": "اللي طلبته في كل فيلم اتعمل هنا كمان", "Edited in your style: {0}": "المونتاج بالستايل بتاعك: {0}", "Your words decided everything this time.": "كلامك هو اللي قرر كل حاجة المرة دي.", " What you wrote came first.": " واللي كتبته جه الأول.",
  "You stopped this edit": "إنت وقفت الفيديو ده", "This edit did not finish": "الفيديو ده ماكملش", "Finished steps are saved. Continue whenever you like.": "الخطوات اللي خلصت محفوظة. كمّل وقت ما تحب.", "Finished steps are saved.": "الخطوات اللي خلصت محفوظة.", "Choose another video": "اختار فيديو تاني", "Continue": "كمّل", "Keep it whole, add captions": "سيبه كله وحط كابشن",
  "This edit was not found. If you deleted it, it is under Recently deleted on the {0}.": "الفيديو ده مش موجود. لو مسحته، هتلاقيه في «اتمسح قريب» في {0}.", "editor's home": "الصفحة الرئيسية", "The editor is not answering. Trying again.": "المونتير مش بيرد. بنجرب تاني.", "Loading your edit": "بنحمّل الفيديو بتاعك",
  "Undo": "تراجع", "Redo": "إعادة", "Download": "نزّل", "Export": "صدّر", "The editor is not answering. Your work is saved; this page keeps trying.": "المونتير مش بيرد. شغلك محفوظ، والصفحة بتجرب تاني.",
  "Your edit plays here when it is ready.": "الفيديو هيشتغل هنا لما يجهز.", "No preview yet.": "لسه مفيش فيديو يتعرض.", "Loading the film": "بنحمّل الفيديو", "You are watching version {0}.": "إنت بتتفرج على نسخة {0}.", "Go back to this one": "ارجع لدي", "Show the newest": "وريني الأحدث",
  "The finished film is ready. It takes the place of this first look when you pause.": "الفيديو الجاهز خلص. هياخد مكان النسخة الأولى دي لما توقف.", "This is the film as it was. The new version takes its place when it is ready.": "ده الفيديو زي ما كان. النسخة الجديدة هتاخد مكانه لما تجهز.", "A first look. The editor is still checking this film frame by frame.": "نظرة أولى. المونتير لسه بيراجع الفيديو كادر كادر.",
  "Your edit is as it was.": "الفيديو زي ما كان.", "Your changes": "تعديلاتك", "Ask anything about this edit while you wait. Changes can be made when the film is here.": "اسأل أي حاجة عن الفيديو وإنت مستني. التعديلات لما الفيديو يجهز.", "Say what to change, in any words. Only that changes.": "قول عايز تغير إيه، بأي كلام. ده بس اللي هيتغير.",
  "Ask about this edit": "اسأل عن الفيديو", "What should change?": "إيه اللي يتغير؟", "Did you use my reference?": "استخدمت المثال بتاعي؟", "Ask": "اسأل", "Change it": "غيّره",
  "All {0} versions": "كل النسخ ({0})", "Current": "الحالية", "Watch": "اتفرج", "Save this look as a style": "احفظ الشكل ده كستايل", "Yes, delete it": "أيوه، امسحه", "Saved. New edits can start from it.": "اتحفظ. المونتاج الجديد ممكن يبدأ منه.",
  "Exported. Changing the edit again makes a new version to export.": "اتصدّر. لو عدلت فيه تاني هتبقى نسخة جديدة تتصدّر.", "Films from this recording": "أفلام من نفس التسجيل", "Film {0}": "فيلم {0}", ", not made": "، ماتعملش", ", being made": "، بيتعمل",
  "Save to phone": "احفظه على الموبايل", "Getting the film": "بنجيب الفيديو", "Tap to save it": "دوس عشان تحفظه",

  // the finished film was looked at
  "Checked automatically after it was made, and nothing was found. That check does not see everything: watch it once before you post it.": "اتراجع تلقائي بعد ما اتعمل، ومالقيناش حاجة. المراجعة دي مش بتشوف كل حاجة: اتفرج عليه مرة قبل ما تنشره.",
  "Being watched through right now. If something looks wrong, it will say so here.": "بيتراجع دلوقتي. لو فيه حاجة شكلها غلط، هتتكتب هنا.", "This version was not watched through automatically. Watch it once yourself before you post it.": "النسخة دي ماتراجعتش تلقائي. اتفرج عليها بنفسك مرة قبل ما تنشرها.",
  "Watched through after it was made, and something stays to look at:": "اتراجع بعد ما اتعمل، وفيه حاجة محتاجة تبص عليها:", " at ": " عند ", " and ": " و", ", ": "، ", "; ": "؛ ", ". Tell me if you want it changed.": ". لو عايزها تتغير قولي.",
  "The finished file did not pass its last test. Make it again before you post it.": "الملف النهائي ماعداش آخر اختبار. اعمله تاني قبل ما تنشره.", "Please listen to this sentence before you post it:": "من فضلك اسمع الجملة دي قبل ما تنشره:", "Please listen to these sentences before you post it:": "من فضلك اسمع الجمل دي قبل ما تنشره:",
  "the film says something that was not said": "الفيديو بيقول حاجة ماتقالتش", "words that belong there cannot be heard": "فيه كلام مهم مش مسموع", "a word is cut in half": "فيه كلمة مقطوعة من النص", "the voice is hard to understand": "الصوت صعب يتفهم", "large words in the picture say something that was not said": "الكلام الكبير على الصورة بيقول حاجة ماتقالتش",
  "large words in the picture show a word that nobody could hear for certain": "الكلام الكبير على الصورة فيه كلمة محدش متأكد منها", "part of a screen, a page or a text of the recording is outside the picture": "فيه جزء من شاشة أو صفحة أو كلام في التسجيل طالع بره الصورة", "something lies over a screen, a page or a text of the recording": "فيه حاجة مغطية شاشة أو صفحة أو كلام في التسجيل",
  "a line is missing what it speaks of": "فيه جملة ناقصها الحاجة اللي بتتكلم عنها", "somebody says something that does not belong there": "فيه حد بيقول حاجة مش مكانها", "the captions do not say what the voice says": "الكابشن مش زي اللي الصوت بيقوله", "a word that changes the sense is said and not written": "فيه كلمة بتغير المعنى اتقالت وماتكتبتش",
  "a picture shows an amount in another currency than the one that was said": "فيه رسمة فيها مبلغ بعملة غير اللي اتقالت", "a picture shows a number that nobody says": "فيه رسمة فيها رقم محدش قاله", "a picture of the film was not drawn": "فيه رسمة في الفيديو ماترسمتش",

  // names
  "Did we spell these right?": "الأسماء دي مكتوبة صح؟", "Names are easy to mishear. Correct the wrong ones and leave the rest.": "الأسماء سهل تتسمع غلط. صحح الغلط وسيب الباقي.", " Your edit goes on in the meantime.": " والمونتاج مكمل في نفس الوقت.", "Name {0}, heard as {1}": "اسم {0}، اتسمع {1}", "Or is it": "ولا هو", "Remember them for my next recordings": "افتكرهم في تسجيلاتي الجاية",
  "Save the names": "احفظ الأسماء", "They are all right": "كلهم صح", "Thank you. The spelling is put right as soon as this edit is finished.": "شكرًا. الكتابة هتتصلح أول ما الفيديو يخلص.", "Thank you. The spelling is being put right.": "شكرًا. الكتابة بتتصلح دلوقتي.", "Thank you. Your edit writes them this way.": "شكرًا. الفيديو بيكتبهم كده.",

  // a voice-over
  "Voice-over": "تعليق صوتي", "A woman": "ست", "A man": "راجل", "Natural": "طبيعي", "Calm": "هادي", "Friendly": "ودود", "Energetic": "حماسي", "Emotional": "عاطفي", "Documentary": "وثائقي", "Premium": "فخم", "Educational": "تعليمي", "Serious": "جاد", "At the start of this edit": "في أول الفيديو",
  "A ready-made voice reads your words before the edit begins, over pictures from your video.": "صوت جاهز بيقرا كلامك قبل ما الفيديو يبدأ، فوق صور من الفيديو بتاعك.", "What should it say?": "يقول إيه؟", "The ready-made voices read only English for now.": "الأصوات الجاهزة بتقرا إنجليزي بس دلوقتي.", "In English for now. ": "بالإنجليزي بس دلوقتي. ", "{0} letters left.": "فاضل {0} حرف.", "One or two sentences work best.": "جملة أو جملتين أحسن حاجة.",
  "Who reads it": "مين يقراه", "How it is read": "يقراه إزاي", "Listen to this voice": "اسمع الصوت ده", "Change the voice-over": "غيّر التعليق الصوتي", "Add the voice-over": "ضيف التعليق الصوتي", "Take it out": "شيله", "The sample could not be played. Try again.": "العينة ما اشتغلتش. جرب تاني.",

  // other films of the recording
  "Stop the opening of “{0}”": "وقّف بداية «{0}»", "Play the opening of “{0}”": "شغل بداية «{0}»", "Try another angle": "جرب زاوية تانية", "See what else this recording could be, before anything is made.": "شوف التسجيل ده ممكن يبقى إيه كمان، قبل ما أي حاجة تتعمل.", "Another angle": "زاوية تانية",
  "Different films from the same recording. Watch how each one opens, then take one. What you have now is one undo away.": "أفلام مختلفة من نفس التسجيل. اتفرج على بداية كل واحد، وبعدين خد واحد. واللي معاك دلوقتي بيرجع بضغطة تراجع.", "Drawing how they open.": "بنرسم بداياتهم.", "Drawing how they open. About {0} seconds left.": "بنرسم بداياتهم. فاضل حوالي {0} ثانية.", "Drawing how they open. About {0} minutes left.": "بنرسم بداياتهم. فاضل حوالي {0} دقايق.",
  "The openings could not be drawn.": "البدايات ماترسمتش.", "Looking for other films in your recording": "بندور على أفلام تانية في التسجيل", "Its opening is being drawn": "بدايته بتترسم", " · the editor's first choice": " · اختيار المونتير الأول", "The edit you have": "الفيديو اللي معاك", "Use this one": "خد ده", "Put two of them together": "ركب اتنين منهم على بعض", "Open like": "يبدأ زي", "Go on like": "ويكمل زي", "Make it": "اعمله",

  // the timeline
  "Shots": "اللقطات", "Camera": "الكاميرا", "Captions": "الكابشن", "Title": "العنوان", "Graphics": "الرسومات", "Music": "المزيكا", "Sounds": "المؤثرات", "Sound": "الصوت", "Timeline": "التايم لاين", "Timeline size": "حجم التايم لاين",
  "Pick a part to ask about it or change it. Pull the edges of a picked shot to make it shorter.": "اختار جزء عشان تسأل عنه أو تغيره. واسحب طرف اللقطة عشان تقصرها.", "Show more of the film": "وريني أكتر من الفيديو", "Look closer": "قرّب", "Position in the film": "المكان في الفيديو", "{0}: {1}, at {2}": "{0}: {1}، عند {2}", "Part": "جزء", "{0} to {1}": "{0} إلى {1}",
  "Shot {0}": "لقطة {0}", "Zoom": "زوم", "Your voice": "صوتك", "Play from here": "شغل من هنا", "Said in this shot. Pick a line to hear it or cut it out.": "الكلام اللي في اللقطة دي. اختار جملة عشان تسمعها أو تقصها.", "Trim. Cuts land between words, never inside one.": "قص. القص بييجي بين الكلمات، مش جوه كلمة.", "Start": "البداية", "End": "النهاية", "Trim to {0} s": "قصها لـ {0} ث",
  "Word to correct": "الكلمة اللي تتصحح", "Correct a word": "صحح كلمة", "Written like this": "بتتكتب كده", "Correct it": "صححها", "Ask or say what to change here": "اسأل أو قول يتغير إيه هنا", "Ask about this part": "اسأل عن الجزء ده", "Ask, or say what to change here": "اسأل، أو قول يتغير إيه هنا", "Send": "ابعت",
  "Why is this here?": "ده هنا ليه؟", "Make it stronger": "خليها أقوى", "Cut it out": "قصها", "Higher": "أعلى", "Lower": "أوطى", "No zoom here": "من غير زوم هنا", "Quieter": "أوطى", "Louder": "أعلى", "Cut these words out": "قص الكلام ده",
};

export const known = (key: string) => Object.hasOwn(AR, key);

/** A sentence of the page in that language, with its values in it. */
export function say(tongue: Tongue, key: string, ...values: (string | number)[]): string {
  const text = tongue === "ar" && known(key) ? AR[key] : key;
  return values.length ? text.replace(/\{(\d)\}/g, (_, n) => String(values[Number(n)] ?? "")) : text;
}
