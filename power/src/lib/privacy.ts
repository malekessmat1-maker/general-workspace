// POWER Studios — Privacy Policy. Shown on /privacy; linked from the footer, checkout and sign-up.
// Written to match what the site actually does — update it whenever data handling changes.

export const PRIVACY = {
  title: "POWER — Privacy Policy",
  effective: "Effective Date: December 1, 2026",
  intro: [
    "This Privacy Policy explains what personal information POWER Studios (“POWER”, “we”, “us”) collects when you use powerstudios.online, create an account, buy our services or use your BOOSTER client portal — and how we use, share and protect it.",
    "We collect only what we need to run our services. We do not sell your personal information.",
  ],
  sections: [
    {
      h: "1. Information We Collect",
      p: ["Information you give us:"],
      list: [
        "Account details — your name, email address and password (stored only as a secure, salted hash) when you sign up, or your name and email from Google if you choose “Continue with Google”.",
        "Checkout details — the email address you enter at checkout (where we send your client portal code and invoice), what you bought and when, and your agreement to our Terms.",
        "Project content — footage, files, links, brand images, style-test choices, revision notes and messages you send through BOOSTER.",
        "Business enquiries — your name, business name, email, optional phone number and project details when you contact us.",
        "Support messages and emails you send to contact@powerstudios.online.",
      ],
      p2: ["Information collected automatically:"],
      list2: [
        "Basic, privacy-friendly site statistics: the pages you view, the buttons you click, the website that referred you (domain only), and whether you use a phone or a computer. A random identifier stored in your browser lets us count unique visitors. We do not store your IP address in these statistics.",
        "Advertising measurement: we use the TikTok Pixel, which sets cookies and sends TikTok information about visits and actions on our site (for example viewing a page, starting checkout, completing a purchase or submitting a form) so we can measure and improve our TikTok ads. When you buy, we may also send TikTok a confirmation of the purchase with a one-way scrambled (hashed) version of your email address. TikTok handles this data under its own privacy policy. You can limit ad tracking in your browser and in your TikTok settings.",
        "A secure sign-in cookie that keeps you logged in, and a short-lived cookie used only during “Continue with Google”.",
      ],
    },
    {
      h: "2. Payments",
      p: [
        "Payments are processed by our payment provider, Kashier, including card payments and Apple Pay. Your card details are entered on Kashier’s secure payment form and are never sent to or stored by POWER. We receive only the payment result, an order reference and the amount paid.",
      ],
    },
    {
      h: "3. How We Use Your Information",
      list: [
        "To provide the services you purchased — editing, production, delivery and revisions — and to run your BOOSTER portal.",
        "To send service emails: your welcome email, your client portal code and invoice after payment, and updates about your project.",
        "To answer your questions, quotes and support requests.",
        "To keep accounts, payments and portals secure — including checking that every client code opens only its owner’s portal — and to prevent fraud and misuse.",
        "To understand, in aggregate, how the website is used so we can improve it.",
        "To meet our legal, tax and accounting obligations.",
      ],
    },
    {
      h: "4. Who We Share It With",
      p: ["We share information only with service providers who help us run POWER, and only as needed for that purpose:"],
      list: [
        "Kashier — payment processing.",
        "Cloudflare — website hosting and secure storage of the files you upload.",
        "Google (Google Workspace) — sending and receiving our emails, and “Continue with Google” sign-in if you use it.",
        "Our database hosting provider — storing account, order and project records.",
        "Telegram — private notifications to the POWER team about new orders, uploads and messages.",
        "TikTok — advertising measurement through the TikTok Pixel and Events API (see Section 1).",
      ],
      p2: [
        "We may also disclose information if required by law, or to protect our rights, our clients or the public. If POWER is ever involved in a merger or sale, your information may transfer as part of it, under this policy.",
      ],
    },
    {
      h: "5. Your Footage, Content and Our Social Media",
      p: [
        "Files you upload are stored privately and are visible only to you (through your client code) and to the POWER team working on your project. We use them only to deliver your services. We do not publish your raw footage or private files.",
        "Finished work: as set out in our Terms & Conditions, POWER has the right to publish the videos and other work we create for you — in full or in part — on POWER’s social media pages (such as Instagram, TikTok, YouTube, Facebook, X and LinkedIn), on our website and in our portfolio, and to credit or tag you, your brand or your channel. This means your name, brand or channel, and anyone appearing in the finished video, may be visible publicly in those posts.",
      ],
    },
    {
      h: "6. How Long We Keep It",
      p: [
        "We keep account and project information for as long as your account or project is active, and afterwards for as long as needed to support you, resolve disputes and meet legal, tax and accounting requirements. Project footage may be deleted after delivery once it is no longer needed — please keep your own copies of your final videos. You can ask us to delete your information sooner (see Section 8).",
      ],
    },
    {
      h: "7. Security",
      p: [
        "We protect your information with encrypted connections (HTTPS), hashed passwords, private file storage, unique client codes that open only their owner’s portal, and access limited to the POWER team. No system is perfectly secure, but we work to keep your information safe and will act promptly if something goes wrong.",
      ],
    },
    {
      h: "8. Your Rights and Choices",
      p: [
        "Depending on where you live, you may have the right to access, correct, download or delete your personal information, or to object to or restrict how we use it. To make a request, email contact@powerstudios.online from the address linked to your account or order. We will respond within a reasonable time and may need to confirm your identity first.",
        "You can clear the site’s browser storage or cookies at any time; you may need to sign in again afterwards.",
      ],
    },
    {
      h: "9. International Transfers",
      p: [
        "Our service providers may process information in countries other than your own. When they do, we rely on providers that apply appropriate safeguards to protect it.",
      ],
    },
    {
      h: "10. Children",
      p: ["Our services are not directed to children under 16, and we do not knowingly collect their personal information. If you believe a child has given us information, contact us and we will delete it."],
    },
    {
      h: "11. Changes to This Policy",
      p: ["We may update this Privacy Policy from time to time. The effective date above shows when it last changed; significant changes will be highlighted on the site."],
    },
    {
      h: "12. Contact",
      p: ["Questions or requests about your privacy? Email contact@powerstudios.online."],
    },
  ] as { h: string; p?: string[]; list?: string[]; p2?: string[]; list2?: string[] }[],
};
