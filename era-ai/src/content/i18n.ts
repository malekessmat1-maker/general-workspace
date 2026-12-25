/**
 * Landing pages in other languages (/ar, /tr, /fr, /es, /pt, /id). The rest of the site, and Era's app, stay in
 * English; each page says so.
 *
 * Which languages, and why (checked 2026-11-20):
 *   - Era transcribes uploaded footage with faster-whisper and automatic language detection (docs/claude/transcription.md),
 *     and its renderer sets Arabic captions in Noto Sans Arabic, right to left (sandbox/render/src/Captions.tsx). Latin-
 *     script languages render with the existing caption fonts.
 *   - Era's editor (Epoch) transcribes Whisper's 100 languages and sets captions in any script (src/epoch/gen/languages.py
 *     in the Epoch repo).
 *   - Hindi and Urdu were left out on purpose: Era's own renderer has no Devanagari font and no Nastaliq face, so their
 *     captions wouldn't look right today.
 *
 * Every claim here must stay true for all of these languages: no language-specific graphic detection is promised
 * (Era's editorial rules read English, and some Arabic, only).
 */
export const LANGS = ["en", "ar", "tr", "fr", "es", "pt", "id"] as const;
export type Lang = (typeof LANGS)[number];

export const langInfo: Record<Lang, { path: string; hreflang: string; native: string; dir: "ltr" | "rtl" }> = {
  en: { path: "/", hreflang: "en", native: "English", dir: "ltr" },
  ar: { path: "/ar", hreflang: "ar", native: "العربية", dir: "rtl" },
  tr: { path: "/tr", hreflang: "tr", native: "Türkçe", dir: "ltr" },
  fr: { path: "/fr", hreflang: "fr", native: "Français", dir: "ltr" },
  es: { path: "/es", hreflang: "es", native: "Español", dir: "ltr" },
  pt: { path: "/pt", hreflang: "pt-BR", native: "Português", dir: "ltr" },
  id: { path: "/id", hreflang: "id", native: "Bahasa Indonesia", dir: "ltr" },
};

/** `alternates.languages` for every page in the set (hreflang), with English as x-default. */
export function languageAlternates(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of LANGS) out[langInfo[l].hreflang] = langInfo[l].path;
  out["x-default"] = "/";
  return out;
}

export type LandingCopy = {
  title: string;
  description: string;
  eyebrow: string;
  /** Headline: before, accent (set in the serif italic), after. */
  h1: readonly [string, string, string];
  lead: string;
  ctaPrimary: string;
  ctaSecondary: string;
  compare: readonly [string, string];
  dragHint: string;
  play: readonly [string, string];
  levels: readonly [string, string, string];
  heroLabel: string;
  editedBy: string;
  pointsTitle: string;
  points: readonly { t: string; d: string }[];
  uiNote: string;
  trustTitle: string;
  trustBody: string;
  trustLink: string;
  samplesLink: string;
  switcher: string;
};

export const landing: Record<Exclude<Lang, "en">, LandingCopy> = {
  ar: {
    title: "Era AI — محرّر فيديو بالذكاء الاصطناعي يفهم العربية",
    description: "ارفع مقاطعك واكتب ما تريده بالعربية، ويقصّ Era اللقطات ويضيف الكابشن والرسوم المتحركة حتى يصبح الفيديو جاهزًا للنشر.",
    eyebrow: "محرّر فيديو بالذكاء الاصطناعي",
    h1: ["عدّل فيديوهاتك ", "بالعربية", "."],
    lead: "ارفع مقاطعك واكتب الفيديو الذي تريده بالعربية. يقصّ Era اللقطات ويضيف الكابشن والرسوم المتحركة، ويسلّمك فيديو جاهزًا للنشر.",
    ctaPrimary: "ابدأ الآن",
    ctaSecondary: "الخطط والأسعار",
    compare: ["التسجيل الخام", "المونتاج النهائي"],
    dragHint: "هكذا يبدو المونتاج النهائي — اسحب الفاصل للمقارنة.",
    play: ["تشغيل", "إيقاف مؤقت"],
    levels: ["متقدّم", "متوسط", "بسيط"],
    heroLabel: "مونتاج تجريبي لمقابلة منشورة للعامة · حقوق اللقطات لأصحابها · لا تربطنا بهم أي علاقة",
    editedBy: "مونتاج يدوي من استوديو POWER.",
    pointsTitle: "مصمَّم للمحتوى العربي",
    points: [
      { t: "كابشن بالعربية، من اليمين إلى اليسار", d: "يحوّل Era كلامك إلى نص، ويكتب الكابشن باللغة التي تتحدث بها، بخط عربي واضح ومن اليمين إلى اليسار." },
      { t: "لا يغطي الوجه أبدًا", d: "يضع Era الكابشن في المساحة الفارغة حول المتحدث — بجانب الرأس أو فوقه أو أسفل الذقن — بدلًا من أن يغطي وجهه." },
      { t: "هويتك في كل فيديو", d: "ارفع شعارك وألوانك مرة واحدة، وينتهي كل فيديو بظهور شعارك." },
      { t: "كل لقطاتك بالترتيب الصحيح", d: "ارفع حتى 20 مقطعًا، ويرتّبها Era بتسلسل يروي القصة، أو يحافظ على ترتيبك أنت." },
    ],
    uiNote: "واجهة Era باللغة الإنجليزية حاليًا، لكن يمكنك كتابة طلبك بالعربية.",
    trustTitle: "لا نستخدم فيديوهاتك أبدًا لتدريب الذكاء الاصطناعي.",
    trustBody: "تبقى لقطاتك خاصة بحسابك، ونحتفظ بها حتى تحذفها أو تغلق حسابك.",
    trustLink: "سياسة الخصوصية (بالإنجليزية)",
    samplesLink: "شاهد أمثلة أخرى (بالإنجليزية)",
    switcher: "اللغة",
  },
  tr: {
    title: "Era AI — Türkçe anlayan yapay zekâ video editörü",
    description: "Kliplerini yükle, istediğin videoyu Türkçe anlat. Era keser, altyazı ve hareketli grafik ekler; videon paylaşmaya hazır olur.",
    eyebrow: "Yapay zekâ video editörü",
    h1: ["Videolarını ", "Türkçe", " düzenle."],
    lead: "Kliplerini yükle ve istediğin videoyu Türkçe anlat. Era kurgular, altyazı ve hareketli grafikler ekler; paylaşmaya hazır bir video teslim eder.",
    ctaPrimary: "Hemen başla",
    ctaSecondary: "Planlar ve fiyatlar",
    compare: ["Ham kayıt", "Bitmiş kurgu"],
    dragHint: "Bitmiş bir kurgu böyle görünür — karşılaştırmak için ayırıcıyı sürükle.",
    play: ["Oynat", "Duraklat"],
    levels: ["Kapsamlı", "Orta", "Hafif"],
    heroLabel: "Herkese açık bir röportajın örnek kurgusu · görüntülerin hakları sahibine aittir · bağlantımız yoktur",
    editedBy: "POWER stüdyosu tarafından elle kurgulandı.",
    pointsTitle: "Türkçe içerik için",
    points: [
      { t: "Türkçe altyazı", d: "Era konuşmanı yazıya döker ve altyazıyı konuştuğun dilde yazar." },
      { t: "Yüzü asla kapatmaz", d: "Altyazı, konuşan kişinin yüzünün üstüne değil; başının yanındaki, üstündeki ya da çenesinin altındaki boş alana yerleşir." },
      { t: "Her videoda kendi markan", d: "Logonu ve renklerini bir kez yükle; her video logonla biter." },
      { t: "Tüm çekimlerin doğru sırada", d: "20 klibe kadar yükle; Era onları hikâyeyi anlatan sıraya koyar ya da senin sıranı korur." },
    ],
    uiNote: "Era’nın arayüzü şimdilik İngilizce, ama isteğini Türkçe yazabilirsin.",
    trustTitle: "Videoların asla yapay zekâ eğitmek için kullanılmaz.",
    trustBody: "Görüntülerin hesabına özel kalır; sen silene ya da hesabını kapatana kadar saklanır.",
    trustLink: "Gizlilik politikası (İngilizce)",
    samplesLink: "Daha fazla bitmiş kurgu gör (İngilizce)",
    switcher: "Dil",
  },
  fr: {
    title: "Era AI — l’éditeur vidéo IA qui comprend le français",
    description: "Importez vos clips et décrivez la vidéo voulue en français. Era monte, sous-titre et anime vos images pour une vidéo prête à publier.",
    eyebrow: "Éditeur vidéo IA",
    h1: ["Montez vos vidéos ", "en français", "."],
    lead: "Importez vos clips et décrivez la vidéo que vous voulez, en français. Era coupe, sous-titre et ajoute les animations, puis vous livre une vidéo prête à publier.",
    ctaPrimary: "Commencer",
    ctaSecondary: "Formules et tarifs",
    compare: ["Enregistrement brut", "Montage final"],
    dragHint: "Voici à quoi ressemble un montage fini — faites glisser le séparateur.",
    play: ["Lecture", "Pause"],
    levels: ["Complet", "Intermédiaire", "Léger"],
    heroLabel: "Montage d’essai d’une interview publique · images © leur auteur · aucune affiliation",
    editedBy: "Monté à la main par le studio POWER.",
    pointsTitle: "Pensé pour vos vidéos en français",
    points: [
      { t: "Des sous-titres en français", d: "Era transcrit ce que vous dites et écrit les sous-titres dans la langue que vous parlez." },
      { t: "Jamais sur le visage", d: "Les sous-titres se placent dans l’espace libre autour de la personne — à côté de la tête, au-dessus ou sous le menton — plutôt que sur son visage." },
      { t: "Votre marque dans chaque vidéo", d: "Importez votre logo et vos couleurs une seule fois : chaque vidéo se termine sur votre logo." },
      { t: "Toutes vos prises, dans le bon ordre", d: "Importez jusqu’à 20 clips : Era les remet dans l’ordre qui raconte l’histoire, ou garde le vôtre." },
    ],
    uiNote: "L’interface d’Era est en anglais pour le moment, mais vous pouvez écrire votre demande en français.",
    trustTitle: "Vos vidéos ne servent jamais à entraîner une IA.",
    trustBody: "Vos images restent privées, liées à votre compte, et sont conservées jusqu’à ce que vous les supprimiez ou fermiez votre compte.",
    trustLink: "Politique de confidentialité (en anglais)",
    samplesLink: "Voir d’autres montages finis (en anglais)",
    switcher: "Langue",
  },
  es: {
    title: "Era AI — el editor de video con IA que entiende español",
    description: "Sube tus clips y describe el video que quieres en español. Era corta, subtitula y anima tus clips para que el video quede listo para publicar.",
    eyebrow: "Editor de video con IA",
    h1: ["Edita tus videos ", "en español", "."],
    lead: "Sube tus clips y describe el video que quieres, en español. Era corta, agrega subtítulos y animaciones, y te entrega un video listo para publicar.",
    ctaPrimary: "Empezar ahora",
    ctaSecondary: "Planes y precios",
    compare: ["Grabación original", "Edición final"],
    dragHint: "Así se ve una edición terminada: arrastra el divisor para comparar.",
    play: ["Reproducir", "Pausar"],
    levels: ["Completa", "Media", "Ligera"],
    heroLabel: "Edición de muestra de una entrevista pública · imágenes © de su autor · sin afiliación",
    editedBy: "Editado a mano por el estudio POWER.",
    pointsTitle: "Hecho para tus videos en español",
    points: [
      { t: "Subtítulos en español", d: "Era transcribe lo que dices y escribe los subtítulos en el idioma en el que hablas." },
      { t: "Nunca sobre la cara", d: "Los subtítulos buscan el espacio libre alrededor de quien habla —junto a la cabeza, encima o debajo de la barbilla— en lugar de taparle la cara." },
      { t: "Tu marca en cada video", d: "Sube tu logo y tus colores una sola vez: cada video termina con tu logo." },
      { t: "Todas tus tomas, en orden", d: "Sube hasta 20 clips: Era los ordena para contar la historia, o respeta tu orden." },
    ],
    uiNote: "Por ahora, la app de Era está en inglés, pero puedes escribir tu pedido en español.",
    trustTitle: "Tus videos nunca se usan para entrenar IA.",
    trustBody: "Tus grabaciones son privadas de tu cuenta y se guardan hasta que las borres o cierres tu cuenta.",
    trustLink: "Política de privacidad (en inglés)",
    samplesLink: "Ver más ediciones terminadas (en inglés)",
    switcher: "Idioma",
  },
  pt: {
    title: "Era AI — o editor de vídeo com IA que entende português",
    description: "Envie seus clipes e descreva o vídeo que você quer em português. O Era corta, legenda e anima tudo para o vídeo ficar pronto para postar.",
    eyebrow: "Editor de vídeo com IA",
    h1: ["Edite seus vídeos ", "em português", "."],
    lead: "Envie seus clipes e descreva o vídeo que você quer, em português. O Era corta, coloca legendas e animações e entrega um vídeo pronto para postar.",
    ctaPrimary: "Começar agora",
    ctaSecondary: "Planos e preços",
    compare: ["Gravação bruta", "Edição final"],
    dragHint: "É assim que fica uma edição finalizada — arraste o divisor para comparar.",
    play: ["Reproduzir", "Pausar"],
    levels: ["Completa", "Média", "Leve"],
    heroLabel: "Edição de demonstração de uma entrevista pública · imagens © do autor · sem afiliação",
    editedBy: "Editado à mão pelo estúdio POWER.",
    pointsTitle: "Feito para seus vídeos em português",
    points: [
      { t: "Legendas em português", d: "O Era transcreve o que você fala e escreve as legendas no idioma em que você está falando." },
      { t: "Nunca em cima do rosto", d: "As legendas procuram o espaço livre ao redor de quem fala — ao lado da cabeça, acima dela ou abaixo do queixo — em vez de cobrir o rosto." },
      { t: "Sua marca em todo vídeo", d: "Envie seu logo e suas cores uma vez: todo vídeo termina com o seu logo." },
      { t: "Todas as suas tomadas, na ordem certa", d: "Envie até 20 clipes: o Era coloca tudo na ordem que conta a história, ou mantém a sua." },
    ],
    uiNote: "Por enquanto, o app do Era está em inglês, mas você pode escrever seu pedido em português.",
    trustTitle: "Seus vídeos nunca são usados para treinar IA.",
    trustBody: "Suas gravações ficam privadas na sua conta e são guardadas até você apagá-las ou encerrar sua conta.",
    trustLink: "Política de privacidade (em inglês)",
    samplesLink: "Ver mais edições finalizadas (em inglês)",
    switcher: "Idioma",
  },
  id: {
    title: "Era AI — editor video AI yang mengerti bahasa Indonesia",
    description: "Unggah klipmu dan jelaskan video yang kamu mau dalam bahasa Indonesia. Era memotong, menambahkan caption dan animasi hingga video siap diposting.",
    eyebrow: "Editor video AI",
    h1: ["Edit videomu dalam ", "bahasa Indonesia", "."],
    lead: "Unggah klipmu dan jelaskan video yang kamu mau, dalam bahasa Indonesia. Era memotong, menambahkan caption dan animasi, lalu memberimu video yang siap diposting.",
    ctaPrimary: "Mulai sekarang",
    ctaSecondary: "Paket dan harga",
    compare: ["Rekaman mentah", "Hasil edit"],
    dragHint: "Seperti inilah hasil edit yang sudah jadi — geser pembatas untuk membandingkan.",
    play: ["Putar", "Jeda"],
    levels: ["Lengkap", "Sedang", "Ringan"],
    heroLabel: "Contoh edit dari wawancara publik · rekaman © pemiliknya · tidak berafiliasi",
    editedBy: "Diedit secara manual oleh studio POWER.",
    pointsTitle: "Dibuat untuk video berbahasa Indonesia",
    points: [
      { t: "Caption dalam bahasa Indonesia", d: "Era mentranskripsikan ucapanmu dan menulis caption dalam bahasa yang kamu gunakan." },
      { t: "Tidak pernah menutupi wajah", d: "Caption ditempatkan di ruang kosong di sekitar pembicara — di samping kepala, di atasnya, atau di bawah dagu — bukan di atas wajah." },
      { t: "Brand-mu di setiap video", d: "Unggah logo dan warnamu sekali saja: setiap video ditutup dengan logomu." },
      { t: "Semua take-mu, dalam urutan yang tepat", d: "Unggah hingga 20 klip: Era menyusunnya menjadi alur cerita, atau mengikuti urutanmu." },
    ],
    uiNote: "Untuk saat ini aplikasi Era masih berbahasa Inggris, tetapi kamu bisa menulis permintaanmu dalam bahasa Indonesia.",
    trustTitle: "Videomu tidak pernah dipakai untuk melatih AI.",
    trustBody: "Rekamanmu tetap privat di akunmu dan disimpan sampai kamu menghapusnya atau menutup akunmu.",
    trustLink: "Kebijakan privasi (bahasa Inggris)",
    samplesLink: "Lihat hasil edit lainnya (bahasa Inggris)",
    switcher: "Bahasa",
  },
};
