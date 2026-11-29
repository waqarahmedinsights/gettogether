/* ============================================================================
   GetTogether — Premium card + Pinterest story styles layer.
   Ported from the Muse app's own premium design (Round 22 card redesign,
   Round 23 story styles, Round 25 openings) into the standalone plain
   Node/Express app. All artwork, wording and styles are GetTogether's own
   original work — Pinterest/DawatEra/Sukoon supplied only the look and
   flow, never copied wording, colours or artwork.
   Loaded BEFORE app.js (see app.html); every function is called at render
   time, so app.js globals (esc, money, apiGet, apiPut, imgFor, toast,
   countdownParts, firstDate, go) are available when these run.
   ========================================================================== */

/* ---------------- 34 Pinterest story styles (own original designs) -------- */
const GT_STORY_STYLES = [
  { id: "navy-gold-luxury", name: "Navy & Gold Luxury", desc: "The 7-slide video story: navy envelope with a gold wax seal, monogram, interlocked gold rings, Save the Date, RSVP and a thank-you close — deep navy and metallic gold only.", bg: "linear-gradient(160deg,#0A1633,#12234D 55%,#1D3461)", ink: "#F5EDD6", accent: "#C9A227", motif: "rings", bgAnim: "sheen", opening: "envelope", religions: "all", cats: "all" },
  { id: "ivory-infinity", name: "Ivory Infinity Rings", desc: "Ivory embossed florals with a gold infinity-rings motif and a soft \u201cYou are invited\u201d reveal.", bg: "linear-gradient(160deg,#FFFFFF,#FBF6EC 55%,#F1E7D0)", ink: "#4A3A22", accent: "#C9A227", motif: "rings", bgAnim: "bokeh", opening: "seal", religions: "all", cats: "all" },
  { id: "sacred-garden", name: "Sacred Garden", desc: "A dreamy secret garden: cream stone arch with vines, roses in the corners and petals falling over ivory, sage and blush.", bg: "linear-gradient(160deg,#FDFBF3,#F4EFDD 55%,#E4EAD3)", ink: "#44512F", accent: "#B3892E", motif: "flowers", bgAnim: "petals", opening: "garden", religions: "all", cats: "all" },
  { id: "royal-valima-parallax", name: "Royal Valima Gold Seal", desc: "A grand Walima welcome: deep maroon and gold with a wax-seal opening and layered, parallax-feel frames.", bg: "linear-gradient(155deg,#3D0812,#671527 55%,#8A2A44)", ink: "#FFF3E0", accent: "#E9CD8A", motif: "mandala", bgAnim: "rays", opening: "seal", religions: ["muslim"], cats: ["Walima", "Wedding Bundle", "Reception"] },
  { id: "white-gold-nikah", name: "White & Gold Nikah", desc: "Pure white and gold for the Nikah — a Bismillah opening under a soft arch, made to pair with a gentle nasheed.", bg: "linear-gradient(160deg,#FFFFFF,#FBF6EC 55%,#F3ECDA)", ink: "#54432A", accent: "#C9A227", motif: "crescent", bgAnim: "arch", opening: "arch", religions: ["muslim"], cats: ["Nikah", "Wedding Bundle"] },
  { id: "parisian-greenery", name: "Parisian Greenery", desc: "Botanical greenery on white with a wax seal — fresh green and pastel, quietly Parisian.", bg: "linear-gradient(160deg,#FFFFFF,#F2F7EC 55%,#DFEDD2)", ink: "#2E4A2A", accent: "#8AA864", motif: "flowers", bgAnim: "flow", opening: "seal", religions: "all", cats: "all" },
  { id: "floral-sage", name: "Floral Sage", desc: "Sage green and gold with soft florals — the calm garden-party story.", bg: "linear-gradient(160deg,#F7F9F1,#E9F0DC 55%,#D5E2BE)", ink: "#33502E", accent: "#B3892E", motif: "flowers", bgAnim: "petals", opening: "arch", religions: "all", cats: "all" },
  { id: "emerald-monogram", name: "Emerald & Gold Monogram", desc: "Emerald depth with a gold floral monogram at the centre of every slide.", bg: "linear-gradient(150deg,#04301F,#0B5136 55%,#12805C)", ink: "#EBFFF5", accent: "#E9CD8A", motif: "geometric", bgAnim: "sheen", opening: "seal", religions: "all", cats: "all" },
  { id: "burgundy-old-money", name: "Burgundy Old Money", desc: "Burgundy and maroon with restrained gold — old-money formality, video-story pacing.", bg: "linear-gradient(155deg,#2E0A12,#57182B 55%,#7F1D2E)", ink: "#FBEEDD", accent: "#C9A86A", motif: "mandala", bgAnim: "flow", opening: "envelope", religions: "all", cats: "all" },
  { id: "ruby-romance", name: "Ruby Romance", desc: "Red and gold romance revealed through parting curtains — hearts, roses and drama.", bg: "linear-gradient(150deg,#4A0C16,#8A1C2E 55%,#C2435E)", ink: "#FFF2F3", accent: "#F3D9A4", motif: "hearts", bgAnim: "curtains", opening: "curtain", religions: "all", cats: "all" },
  { id: "pink-blush-bow", name: "Pink Blush Satin", desc: "Blush pink satin with a bow-tied seal — soft, sweet and unmistakably celebratory.", bg: "linear-gradient(160deg,#FFF7F9,#FBE3EA 55%,#F5CBD8)", ink: "#7A2A44", accent: "#D98E9F", motif: "hearts", bgAnim: "bokeh", opening: "seal", religions: "all", cats: "all" },
  { id: "gold-foil-silk", name: "Gold Foil on Silk", desc: "\u201cSunlight on silk\u201d — gold foil lettering over white satin, light moving across every slide.", bg: "linear-gradient(160deg,#FFFFFF,#FBF6EC 55%,#F5EBD7)", ink: "#54432A", accent: "#C9A227", motif: "sparkles", bgAnim: "sheen", opening: "envelope", religions: "all", cats: "all" },
  { id: "minimalist-modern", name: "Minimalist Modern", desc: "White space, thin gold rules and one small ornament — nothing else, on purpose.", bg: "linear-gradient(160deg,#FFFFFF,#FAFAF7 55%,#F1EFE8)", ink: "#2B2118", accent: "#B3892E", motif: "sparkles", bgAnim: "flow", opening: "none", religions: "all", cats: "all" },
  { id: "minimal-shadows", name: "Minimal Shadows", desc: "A neutral Save-the-Date mood: soft shadows, warm stone tones, the couple's photo leading.", bg: "linear-gradient(160deg,#FBF8F3,#F1EAE0 55%,#E4D8C6)", ink: "#4A3A22", accent: "#A98F5F", motif: "petals", bgAnim: "dots", opening: "photo", religions: "all", cats: "all" },
  { id: "royal-blue-silver", name: "Royal Blue & Silver", desc: "Royal blue with silver florals — cool, formal and candlelit.", bg: "linear-gradient(150deg,#0B2A5B,#14417F 55%,#1D5FA8)", ink: "#EDF3FF", accent: "#C0C7D1", motif: "flowers", bgAnim: "stars", opening: "arch", religions: "all", cats: "all" },
  { id: "lavender-nikah", name: "Lavender Nikah", desc: "Lavender and soft violet under a gentle arch, with a crescent finial for the Nikah.", bg: "linear-gradient(160deg,#FBF8FF,#F0E7FA 55%,#DFCFF3)", ink: "#4A2A6B", accent: "#B3892E", motif: "crescent", bgAnim: "arch", opening: "arch", religions: ["muslim"], cats: ["Nikah", "Wedding Bundle", "Engagement"] },
  { id: "islamic-maroon-curtain", name: "Islamic Maroon Curtain", desc: "Maroon and gold with a red-curtain stage opening — the classic Nikah/Walima video reveal.", bg: "linear-gradient(150deg,#4A0C16,#7F1D2E 55%,#A8323F)", ink: "#FFF2F3", accent: "#E9CD8A", motif: "crescent", bgAnim: "curtains", opening: "curtain", religions: ["muslim"], cats: ["Nikah", "Walima", "Wedding Bundle", "Baraat"] },
  { id: "beige-golden-islamic", name: "Beige & Gold Islamic", desc: "Warm beige and gold with arabesque geometry and traditional wording space.", bg: "linear-gradient(160deg,#FBF6EC,#F3E7CE 55%,#EAD9B4)", ink: "#54432A", accent: "#B3892E", motif: "geometric", bgAnim: "arch", opening: "arch", religions: ["muslim"], cats: ["Nikah", "Walima", "Wedding Bundle", "Aqiqah", "Engagement"] },
  { id: "indian-palace", name: "Indian Palace Entrance", desc: "A palace-temple doorway opening: peacock tones, marigold and chandelier gold.", bg: "linear-gradient(150deg,#57103C,#8A4A00 55%,#C98A1B)", ink: "#FFF6E0", accent: "#F2B134", motif: "diya", bgAnim: "rays", opening: "door", religions: ["hindu"], cats: ["Vivah", "Vivah Bundle", "Haldi", "Sangeet", "Reception", "Engagement"] },
  { id: "tuscany-destination", name: "Tuscany Destination", desc: "Villa warmth for a destination celebration — olive, cream and late-afternoon gold, doors opening onto the view.", bg: "linear-gradient(160deg,#FDF9EF,#F3ECD8 55%,#E4D9B8)", ink: "#4A4420", accent: "#8A7A3C", motif: "flowers", bgAnim: "flow", opening: "door", religions: "all", cats: "all" },
  { id: "boho-pampas", name: "Boho Pampas", desc: "Blue-white florals and pampas grass on sand tones — relaxed, earthy, barefoot-elegant.", bg: "linear-gradient(160deg,#FDF6EE,#F5E8D8 55%,#EAD3B8)", ink: "#6E4A2F", accent: "#C2703D", motif: "petals", bgAnim: "waves", opening: "arch", religions: "all", cats: "all" },
  { id: "caricature-couple", name: "Illustrated Couple", desc: "Playful illustrated-couple energy: bright colour, confetti and a photo-led, light-hearted story.", bg: "linear-gradient(150deg,#7A1145,#C2435E 55%,#E879A8)", ink: "#FFF2F5", accent: "#FDE68A", motif: "confetti", bgAnim: "confetti", opening: "photo", religions: "all", cats: "all" },
  { id: "cinematic-palace", name: "Cinematic Palace", desc: "A 3D-cinematic palace mood: midnight halls, chandelier sparkle and a grand door opening.", bg: "linear-gradient(155deg,#101828,#1E2A44 55%,#34456B)", ink: "#EDF3FF", accent: "#E9CD8A", motif: "sparkles", bgAnim: "stars", opening: "door", religions: "all", cats: "all" },
  { id: "photo-led", name: "Photo-Led Story", desc: "The couple's own photo carries the story, with script names laid over it — minimal chrome, maximum them.", bg: "linear-gradient(160deg,#26221F,#3A332C 55%,#57493A)", ink: "#FFF8EE", accent: "#E9CD8A", motif: "sparkles", bgAnim: "bokeh", opening: "photo", religions: "all", cats: "all" },
  { id: "envelope-wax-seal", name: "Envelope & Wax Seal", desc: "The classic reveal: a laser-cut lace envelope, a monogram wax seal, and the invitation inside.", bg: "linear-gradient(160deg,#FFFFFF,#FAF3E3 55%,#EFDFC0)", ink: "#57182B", accent: "#A4133C", motif: "rings", bgAnim: "flow", opening: "envelope", religions: "all", cats: "all" },
  { id: "phone-mockup", name: "Phone Story", desc: "A clean phone-frame presentation — the story plays like a phone demo, crisp and modern.", bg: "linear-gradient(160deg,#F7F8FA,#EDF0F4 55%,#DCE2EA)", ink: "#22304A", accent: "#7A8AA0", motif: "sparkles", bgAnim: "dots", opening: "phone", religions: "all", cats: "all" },
  { id: "door-opening", name: "Door-Opening Reveal", desc: "Ornate doors with flowers swing open onto the celebration — emerald, gold and welcome.", bg: "linear-gradient(150deg,#06281A,#14532D 55%,#2F7D4F)", ink: "#F2FBEF", accent: "#E9CD8A", motif: "flowers", bgAnim: "arch", opening: "door", religions: "all", cats: "all" },
  { id: "sunset-champagne", name: "Sunset Champagne", desc: "A warm sunset gradient — champagne, peach and soft gold light over every slide.", bg: "linear-gradient(155deg,#FDF0E2,#F9DCC0 55%,#F2B98A)", ink: "#6E3420", accent: "#C2703D", motif: "sparkles", bgAnim: "aurora", opening: "arch", religions: "all", cats: "all" },
  { id: "jungle-tradition", name: "Jungle & Tradition", desc: "Painted-forest richness: deep greens, earth tones and traditional gold detail.", bg: "linear-gradient(150deg,#12291A,#1E3D2A 55%,#3E7D3A)", ink: "#F2FBEF", accent: "#F2B134", motif: "flowers", bgAnim: "petals", opening: "garden", religions: "all", cats: "all" },
  { id: "celebration-classics", name: "Celebration Classics", desc: "The same grand skeleton, tuned for every other celebration — birthdays, baby showers, aqiqahs, housewarmings and anniversaries.", bg: "linear-gradient(150deg,#3D1A4A,#6D2A7A 55%,#9C4A9E)", ink: "#FDF2FF", accent: "#FDE68A", motif: "confetti", bgAnim: "confetti", opening: "envelope", religions: "all", cats: ["Birthday", "Aqiqah", "Christening", "Bridal Shower", "Anniversary", "Engagement", "Qawwali Night", "Corporate", "Other", "Celebration Bundle"] },
  { id: "velvet-curtain-royal", name: "Velvet Curtain Reveal", desc: "Deep velvet curtains with gold trim draw apart and the couple's names appear centre stage — the grand theatre opening, in GetTogether maroon and gold.", bg: "linear-gradient(155deg,#2E0A12,#57182B 55%,#7F1D2E)", ink: "#FFF6E8", accent: "#E9CD8A", motif: "mandala", bgAnim: "curtains", opening: "curtain", religions: "all", cats: "all" },
  { id: "wax-seal-envelope", name: "Wax-Seal Envelope", desc: "A cream envelope closed with a gold wax seal — the seal breaks, the envelope opens, and the invitation rises out with the names in serif capitals.", bg: "linear-gradient(160deg,#FFFFFF,#FAF3E3 55%,#EFDFC0)", ink: "#57182B", accent: "#B3892E", motif: "rings", bgAnim: "sheen", opening: "envelope", religions: "all", cats: "all" },
  { id: "palace-lanterns", name: "Palace Lanterns", desc: "A palace opening at dusk: a grand arch, rows of golden lanterns glowing to life, and the names appearing under the lights.", bg: "linear-gradient(155deg,#1A0F2E,#3D1A4A 55%,#7A4A0B)", ink: "#FFF6E0", accent: "#FFD166", motif: "bulbs", bgAnim: "rays", opening: "arch", religions: "all", cats: "all" },
  { id: "gold-mandala-bloom", name: "Gold Mandala Bloom", desc: "A fine gold mandala turns and blooms open petal by petal on deep maroon, revealing the names at its heart.", bg: "linear-gradient(155deg,#3D0812,#671527 55%,#8A2A44)", ink: "#FFF3E0", accent: "#E9CD8A", motif: "mandala", bgAnim: "spin", opening: "seal", religions: "all", cats: "all" },
];
function gtStoryStyleById(id){ return GT_STORY_STYLES.find(s => s.id === id) || null; }
function gtStoryStylesFor(religion, eventType){
  return GT_STORY_STYLES.filter(s =>
    (s.religions === "all" || s.religions.includes(religion || "muslim")) &&
    (s.cats === "all" || s.cats.includes(eventType || "")));
}

/* ---------------- small helpers ---------------- */
function gtParseStorySettings(ev){
  try {
    const raw = ev && ev.storySettings;
    if (!raw) return {};
    return typeof raw === "string" ? (JSON.parse(raw) || {}) : raw;
  } catch (e) { return {}; }
}
function gtEventStyle(ev){
  const st = gtParseStorySettings(ev);
  return (st && st.style) ? gtStoryStyleById(st.style) : null;
}
const GT_MOTIF_GLYPH = { crescent: "☾", geometric: "◆", bulbs: "✧", mandala: "❀", sparkles: "✦", stars: "★", flowers: "❀", petals: "❋", rings: "◎", music: "♪", dove: "✦", cross: "✝", bells: "♪", hearts: "♥", diya: "✦", confetti: "✦", bubbles: "○", cake: "✦" };
function gtMotifGlyph(m){ return GT_MOTIF_GLYPH[m] || "✦"; }
const GT_FONT_STACK = {
  script: "'Great Vibes','Segoe Script','Brush Script MT',cursive",
  display: "'Playfair Display',Georgia,'Times New Roman',serif",
  elegant: "'Cormorant Garamond',Georgia,serif",
  marcellus: "'Marcellus','Playfair Display',Georgia,serif",
  modern: "'Manrope',system-ui,-apple-system,sans-serif"
};
function gtFontStack(f, lang){
  const base = GT_FONT_STACK[f] || GT_FONT_STACK.display;
  const script = lang && GT_CARD_LANGS[lang] ? GT_CARD_LANGS[lang].font : "";
  return script ? (script + "," + base) : base;
}
function gtInitials(host1, host2){
  const a = String(host1 || "").trim().charAt(0), b = String(host2 || "").trim().charAt(0);
  return ((a + b).toUpperCase() || "✦");
}
function gtHosts(ev){
  return ev.host2 ? ((gtDisplayName(ev, "host1") || "") + " & " + gtDisplayName(ev, "host2")) : (gtDisplayName(ev, "host1") || ev.title || "Our Celebration");
}
/* v16: the card's big heading names the SUBJECT of the celebration. For a
   wedding that is the couple (host1 & host2). For any other event the host
   is the inviter, not the subject — a birthday card headed "Bilal" is
   wrong, so the heading is the event title (the birthday child's name
   lives in the title, e.g. "Zainab Turns Five"). Used for the card heading
   and the story cover (the story's title slide). The story HERO keeps
   gtHosts: its kicker is "You are warmly invited by", and there the
   host's name is correct. */
function gtCardNames(ev){
  if (!ev) return "";
  if (gtIsWeddingEvent(ev)) return gtHosts(ev);
  return ev.title || gtHosts(ev);
}

/* ---------- Card language (card content only — the app UI stays English) ----------
   The card is made in the selected language: headings, greetings, function
   names and story slides all render in that language, with the right script
   font and RTL for Urdu/Arabic. Translations are real standard invitation
   phrases; where a phrase has no established translation the English term
   is kept (e.g. "RSVP"). */
const GT_CARD_LANGS = {
  en: { label: "English", native: "English", rtl: false, font: "" },
  ur: { label: "Urdu", native: "اردو", rtl: true, font: "'Noto Nastaliq Urdu','Noto Naskh Arabic',serif" },
  hi: { label: "Hindi", native: "हिन्दी", rtl: false, font: "'Noto Sans Devanagari',sans-serif" },
  bn: { label: "Bengali", native: "বাংলা", rtl: false, font: "'Noto Sans Bengali',sans-serif" },
  ar: { label: "Arabic", native: "العربية", rtl: true, font: "'Noto Naskh Arabic',serif" },
  ne: { label: "Nepali", native: "नेपाली", rtl: false, font: "'Noto Sans Devanagari',sans-serif" },
  pa: { label: "Punjabi", native: "ਪੰਜਾਬੀ", rtl: false, font: "'Noto Sans Gurmukhi',sans-serif" },
};
function gtCardLang(ev){ const l = ev && ev.language; return GT_CARD_LANGS[l] ? l : "en"; }
function gtIsRtl(ev){ return !!GT_CARD_LANGS[gtCardLang(ev)].rtl; }
const GT_STRINGS = {
  en: { invitedBy: "You are warmly invited by", youreInvited: "You're Invited", saveTheDate: "Save the Date", dateToBeSet: "Date to be announced", venueToBeSet: "Venue to be set", rsvp: "RSVP", rsvpLine: "Please reply and let us know you're coming — we'd love to save you a seat.", rsvpGo: "Reply now — RSVP", guestsNoApp: "Guests don't need the app or an account to reply.", tapToOpen: "TAP TO OPEN", verticalStory: "A vertical story — swipe up to walk through it", days: "days", hours: "hours", mins: "mins", dressCode: "Dress code", venueLabel: "Venue", dateLabel: "Date", timeLabel: "Time", inviteCodeLabel: "Invite code", celebrateWithUs: "You are warmly invited to celebrate with us.", salamiLabel: "Salami", salamiNote: "Pick a fixed amount — or give any amount you wish", groomLabel: "The Groom", brideLabel: "The Bride", directions: "Get Directions", prev: "‹ Prev", next: "Next ›", music: "Music" },
  ur: { invitedBy: "آپ مدعو ہیں", youreInvited: "آپ مدعو ہیں", saveTheDate: "تاریخ محفوظ کر لیں", dateToBeSet: "تاریخ بعد میں بتائی جائے گی", venueToBeSet: "مقام بعد میں بتایا جائے گا", rsvp: "RSVP", rsvpLine: "براہ کرم جواب دیں اور بتائیں کہ آپ آ رہے ہیں — ہم آپ کے لیے جگہ محفوظ رکھنا چاہتے ہیں۔", rsvpGo: "ابھی جواب دیں — RSVP", guestsNoApp: "جواب دینے کے لیے مہمانوں کو ایپ یا اکاؤنٹ کی ضرورت نہیں۔", tapToOpen: "کھولنے کے لیے تھپتھپائیں", verticalStory: "ایک عمودی کہانی — آگے بڑھنے کے لیے اوپر سوائپ کریں", days: "دن", hours: "گھنٹے", mins: "منٹ", dressCode: "لباس", venueLabel: "مقام", dateLabel: "تاریخ", timeLabel: "وقت", inviteCodeLabel: "دعوتی کوڈ", celebrateWithUs: "آپ کو ہمارے ساتھ جشن منانے کی پُرخلوص دعوت ہے۔", salamiLabel: "سلامی", salamiNote: "ایک مقررہ رقم چنیں — یا اپنی مرضی کی کوئی بھی رقم دیں", groomLabel: "دولہا", brideLabel: "دلہن", directions: "راستہ دیکھیں", prev: "‹ پچھلا", next: "اگلا ›", music: "موسیقی" },
  hi: { invitedBy: "आप सादर आमंत्रित हैं", youreInvited: "आप आमंत्रित हैं", saveTheDate: "तारीख़ सहेज लें", dateToBeSet: "तारीख़ बाद में बताई जाएगी", venueToBeSet: "स्थान बाद में बताया जाएगा", rsvp: "RSVP", rsvpLine: "कृपया जवाब दें और बताएं कि आप आ रहे हैं — हम आपके लिए जगह सुरक्षित रखना चाहते हैं।", rsvpGo: "अभी जवाब दें — RSVP", guestsNoApp: "जवाब देने के लिए मेहमानों को ऐप या खाते की ज़रूरत नहीं है।", tapToOpen: "खोलने के लिए टैप करें", verticalStory: "एक लंबी कहानी — आगे बढ़ने के लिए ऊपर स्वाइप करें", days: "दिन", hours: "घंटे", mins: "मिनट", dressCode: "पोशाक", venueLabel: "स्थान", dateLabel: "तारीख़", timeLabel: "समय", inviteCodeLabel: "निमंत्रण कोड", celebrateWithUs: "आपको हमारे साथ जश्न मनाने का सादर निमंत्रण है।", salamiLabel: "सलामी", salamiNote: "एक तय राशि चुनें — या अपनी इच्छा की कोई भी राशि दें", groomLabel: "दूल्हा", brideLabel: "दुल्हन", directions: "रास्ता देखें", prev: "‹ पिछला", next: "अगला ›", music: "संगीत" },
  bn: { invitedBy: "আপনাকে সাদরে আমন্ত্রণ", youreInvited: "আপনি আমন্ত্রিত", saveTheDate: "তারিখটি সংরক্ষণ করুন", dateToBeSet: "তারিখ পরে জানানো হবে", venueToBeSet: "স্থান পরে জানানো হবে", rsvp: "RSVP", rsvpLine: "অনুগ্রহ করে উত্তর দিন এবং জানান আপনি আসছেন — আমরা আপনার জন্য আসন সংরক্ষণ করতে চাই।", rsvpGo: "এখনই উত্তর দিন — RSVP", guestsNoApp: "উত্তর দিতে অতিথিদের অ্যাপ বা অ্যাকাউন্টের প্রয়োজন নেই।", tapToOpen: "খুলতে ট্যাপ করুন", verticalStory: "একটি উল্লম্ব গল্প — এগিয়ে যেতে উপরে সোয়াইপ করুন", days: "দিন", hours: "ঘণ্টা", mins: "মিনিট", dressCode: "পোশাক", venueLabel: "স্থান", dateLabel: "তারিখ", timeLabel: "সময়", inviteCodeLabel: "আমন্ত্রণ কোড", celebrateWithUs: "আমাদের সঙ্গে উদযাপন করতে আপনাকে সাদরে আমন্ত্রণ জানানো হচ্ছে।", salamiLabel: "সালামি", salamiNote: "একটি নির্দিষ্ট অঙ্ক বেছে নিন — অথবা আপনার ইচ্ছামতো যেকোনো অঙ্ক দিন", groomLabel: "বর", brideLabel: "কনে", directions: "পথ দেখুন", prev: "‹ আগের", next: "পরের ›", music: "গান" },
  ar: { invitedBy: "أنتم مدعوون", youreInvited: "أنتم مدعوون", saveTheDate: "احفظوا التاريخ", dateToBeSet: "سيُحدَّد التاريخ لاحقًا", venueToBeSet: "سيُحدَّد المكان لاحقًا", rsvp: "RSVP", rsvpLine: "يرجى الرد وإخبارنا بحضوركم — نودّ أن نحجز لكم مقعدًا.", rsvpGo: "ردّوا الآن — RSVP", guestsNoApp: "لا يحتاج الضيوف إلى التطبيق أو حساب للرد.", tapToOpen: "انقر للفتح", verticalStory: "قصة عمودية — اسحبوا لأعلى للمتابعة", days: "يوم", hours: "ساعة", mins: "دقيقة", dressCode: "اللباس", venueLabel: "المكان", dateLabel: "التاريخ", timeLabel: "الوقت", inviteCodeLabel: "رمز الدعوة", celebrateWithUs: "أنتم مدعوون بحرارة للاحتفال معنا.", salamiLabel: "سلامي", salamiNote: "اختاروا مبلغًا ثابتًا — أو قدّموا أي مبلغ تشاؤون", groomLabel: "العريس", brideLabel: "العروس", directions: "الاتجاهات", prev: "‹ السابق", next: "التالي ›", music: "الموسيقى" },
  ne: { invitedBy: "तपाईंलाई सादर निमन्त्रणा छ", youreInvited: "तपाईं आमन्त्रित हुनुहुन्छ", saveTheDate: "मिति सुरक्षित गर्नुहोस्", dateToBeSet: "मिति पछि जानकारी गराइनेछ", venueToBeSet: "स्थान पछि जानकारी गराइनेछ", rsvp: "RSVP", rsvpLine: "कृपया जवाफ दिनुहोस् र आउँदै हुनुहुन्छ भनेर जानकारी दिनुहोस् — हामी तपाईंको लागि सिट सुरक्षित राख्न चाहन्छौं।", rsvpGo: "अहिले जवाफ दिनुहोस् — RSVP", guestsNoApp: "जवाफ दिन अतिथिहरूलाई एप वा खाता आवश्यक पर्दैन।", tapToOpen: "खोल्न ट्याप गर्नुहोस्", verticalStory: "ठाडो कथा — अगाडि बढ्न माथि स्वाइप गर्नुहोस्", days: "दिन", hours: "घण्टा", mins: "मिनेट", dressCode: "पोशाक", venueLabel: "स्थान", dateLabel: "मिति", timeLabel: "समय", inviteCodeLabel: "निमन्त्रणा कोड", celebrateWithUs: "तपाईंलाई हामीसँग उत्सव मनाउन सादर निमन्त्रणा छ।", salamiLabel: "सलामी", salamiNote: "निश्चित रकम छान्नुहोस् — वा आफूले चाहेको जुनसुकै रकम दिनुहोस्", groomLabel: "दुलहा", brideLabel: "दुलही", directions: "बाटो हेर्नुहोस्", prev: "‹ अघिल्लो", next: "अर्को ›", music: "सङ्गीत" },
  pa: { invitedBy: "ਤੁਹਾਨੂੰ ਸਾਦਰ ਸੱਦਾ ਹੈ", youreInvited: "ਤੁਸੀਂ ਸੱਦੇ ਗਏ ਹੋ", saveTheDate: "ਤਾਰੀਖ਼ ਸਾਂਭ ਲਓ", dateToBeSet: "ਤਾਰੀਖ਼ ਬਾਅਦ ਵਿੱਚ ਦੱਸੀ ਜਾਵੇਗੀ", venueToBeSet: "ਸਥਾਨ ਬਾਅਦ ਵਿੱਚ ਦੱਸਿਆ ਜਾਵੇਗਾ", rsvp: "RSVP", rsvpLine: "ਕਿਰਪਾ ਕਰਕੇ ਜਵਾਬ ਦਿਓ ਅਤੇ ਦੱਸੋ ਕਿ ਤੁਸੀਂ ਆ ਰਹੇ ਹੋ — ਅਸੀਂ ਤੁਹਾਡੇ ਲਈ ਜਗ੍ਹਾ ਰਾਖਵੀਂ ਰੱਖਣਾ ਚਾਹੁੰਦੇ ਹਾਂ।", rsvpGo: "ਹੁਣੇ ਜਵਾਬ ਦਿਓ — RSVP", guestsNoApp: "ਜਵਾਬ ਦੇਣ ਲਈ ਮਹਿਮਾਨਾਂ ਨੂੰ ਐਪ ਜਾਂ ਖਾਤੇ ਦੀ ਲੋੜ ਨਹੀਂ।", tapToOpen: "ਖੋਲ੍ਹਣ ਲਈ ਟੈਪ ਕਰੋ", verticalStory: "ਇੱਕ ਖੜ੍ਹੀ ਕਹਾਣੀ — ਅੱਗੇ ਵਧਣ ਲਈ ਉੱਪਰ ਸਵਾਈਪ ਕਰੋ", days: "ਦਿਨ", hours: "ਘੰਟੇ", mins: "ਮਿੰਟ", dressCode: "ਪਹਿਰਾਵਾ", venueLabel: "ਸਥਾਨ", dateLabel: "ਤਾਰੀਖ਼", timeLabel: "ਸਮਾਂ", inviteCodeLabel: "ਸੱਦਾ ਕੋਡ", celebrateWithUs: "ਤੁਹਾਨੂੰ ਸਾਡੇ ਨਾਲ ਜਸ਼ਨ ਮਨਾਉਣ ਦਾ ਸਾਦਰ ਸੱਦਾ ਹੈ।", salamiLabel: "ਸਲਾਮੀ", salamiNote: "ਇੱਕ ਨਿਸ਼ਚਿਤ ਰਕਮ ਚੁਣੋ — ਜਾਂ ਆਪਣੀ ਮਰਜ਼ੀ ਦੀ ਕੋਈ ਵੀ ਰਕਮ ਦਿਓ", groomLabel: "ਲਾੜਾ", brideLabel: "ਲਾੜੀ", directions: "ਰਸਤਾ ਵੇਖੋ", prev: "‹ ਪਿਛਲਾ", next: "ਅਗਲਾ ›", music: "ਸੰਗੀਤ" },
};
const GT_STRINGS2 = {
  en: { daysToGo: "days to go", thanksMuslim: "Jazak Allah Khair — thank you for sharing our joy.", thanksOther: "Thank you for sharing our joy — we cannot wait to celebrate with you." },
  ur: { daysToGo: "دن باقی ہیں", thanksMuslim: "جزاک اللہ خیر — ہماری خوشی میں شریک ہونے کا شکریہ۔", thanksOther: "ہماری خوشی میں شریک ہونے کا شکریہ — ہم آپ کے ساتھ جشن منانے کا انتظار نہیں کر سکتے۔" },
  hi: { daysToGo: "दिन बाकी हैं", thanksMuslim: "जज़ाक अल्लाह ख़ैर — हमारी खुशी में शामिल होने के लिए शुक्रिया।", thanksOther: "हमारी खुशी में शामिल होने के लिए धन्यवाद — हम आपके साथ जश्न मनाने का बेसब्री से इंतज़ार कर रहे हैं।" },
  bn: { daysToGo: "দিন বাকি", thanksMuslim: "জাজাকাল্লাহু খাইরান — আমাদের আনন্দে অংশ নেওয়ার জন্য ধন্যবাদ।", thanksOther: "আমাদের আনন্দে অংশ নেওয়ার জন্য ধন্যবাদ — আপনার সঙ্গে উদযাপন করার অপেক্ষায় আছি।" },
  ar: { daysToGo: "يومًا متبقيًا", thanksMuslim: "جزاكم الله خيرًا — شكرًا لمشاركتكم فرحتنا.", thanksOther: "شكرًا لمشاركتكم فرحتنا — لا نطيق الانتظار للاحتفال معكم." },
  ne: { daysToGo: "दिन बाँकी छ", thanksMuslim: "जजाक अल्लाह खैर — हाम्रो खुशीमा सहभागी भएकोमा धन्यवाद।", thanksOther: "हाम्रो खुशीमा सहभागी भएकोमा धन्यवाद — तपाईंसँग उत्सव मनाउन हामी आतुर छौं।" },
  pa: { daysToGo: "ਦਿਨ ਬਾਕੀ ਹਨ", thanksMuslim: "ਜਜ਼ਾਕ ਅੱਲ੍ਹਾ ਖੈਰ — ਸਾਡੀ ਖ਼ੁਸ਼ੀ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਣ ਲਈ ਧੰਨਵਾਦ।", thanksOther: "ਸਾਡੀ ਖ਼ੁਸ਼ੀ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਣ ਲਈ ਧੰਨਵਾਦ — ਅਸੀਂ ਤੁਹਾਡੇ ਨਾਲ ਜਸ਼ਨ ਮਨਾਉਣ ਦੀ ਉਡੀਕ ਨਹੀਂ ਕਰ ਸਕਦੇ।" },
};
function gtT(ev, key){ const l = gtCardLang(ev); return (GT_STRINGS[l] && GT_STRINGS[l][key]) || (GT_STRINGS2[l] && GT_STRINGS2[l][key]) || GT_STRINGS.en[key] || GT_STRINGS2.en[key] || key; }
const GT_FN_NAMES = {
  en: {},
  ur: { Mehndi: "مہندی", Nikah: "نکاح", Baraat: "بارات", Walima: "ولیمہ", Haldi: "ہلدی", Sangeet: "سنگیت", "Sangeet Night": "سنگیت", Vivah: "ویواہ", Birthday: "سالگرہ", Aqiqah: "عقیقہ", Engagement: "منگنی", Reception: "استقبالیہ", Ceremony: "تقریب", "Qawwali Night": "قوالی کی رات", "Bridal Shower": "دلہن کی تقریب", Anniversary: "سالگرہِ شادی", Corporate: "کارپوریٹ", Christening: "بپتسمہ", Other: "دیگر" },
  hi: { Mehndi: "मेहंदी", Nikah: "निकाह", Baraat: "बारात", Walima: "वलीमा", Haldi: "हल्दी", Sangeet: "संगीत", "Sangeet Night": "संगीत", Vivah: "विवाह", Birthday: "जन्मदिन", Aqiqah: "अक़ीक़ा", Engagement: "सगाई", Reception: "स्वागत समारोह", Ceremony: "समारोह", "Qawwali Night": "क़व्वाली की रात", "Bridal Shower": "दुल्हन की दावत", Anniversary: "शादी की सालगिरह", Corporate: "कॉर्पोरेट", Christening: "बपतिस्मा", Other: "अन्य" },
  bn: { Mehndi: "মেহেদি", Nikah: "নিকাহ", Baraat: "বরযাত্রা", Walima: "ওয়ালিমা", Haldi: "হলুদ", Sangeet: "সংগীত", "Sangeet Night": "সংগীত", Vivah: "বিবাহ", Birthday: "জন্মদিন", Aqiqah: "আকিকা", Engagement: "বাগদান", Reception: "অভ্যর্থনা", Ceremony: "অনুষ্ঠান", "Qawwali Night": "কাওয়ালি রাত", "Bridal Shower": "কনের অনুষ্ঠান", Anniversary: "বিবাহবার্ষিকী", Corporate: "কর্পোরেট", Christening: "বাপ্তিস্ম", Other: "অন্যান্য" },
  ar: { Mehndi: "الحناء", Nikah: "النكاح", Baraat: "موكب العريس", Walima: "الوليمة", Haldi: "الكركم", Sangeet: "الموسيقى", "Sangeet Night": "الموسيقى", Vivah: "الزفاف", Birthday: "عيد الميلاد", Aqiqah: "العقيقة", Engagement: "الخطوبة", Reception: "الاستقبال", Ceremony: "الحفل", "Qawwali Night": "ليلة القوالي", "Bridal Shower": "حفل العروس", Anniversary: "ذكرى الزواج", Corporate: "الشركات", Christening: "المعمودية", Other: "أخرى" },
  ne: { Mehndi: "मेहन्दी", Nikah: "निकाह", Baraat: "बरात", Walima: "वलिमा", Haldi: "हल्दी", Sangeet: "सङ्गीत", "Sangeet Night": "सङ्गीत", Vivah: "विवाह", Birthday: "जन्मदिन", Aqiqah: "अकिका", Engagement: "सगाई", Reception: "स्वागत", Ceremony: "समारोह", "Qawwali Night": "कव्वाली रात", "Bridal Shower": "दुलहीको भोज", Anniversary: "विवाह वार्षिकोत्सव", Corporate: "कर्पोरेट", Christening: "बप्तिस्मा", Other: "अन्य" },
  pa: { Mehndi: "ਮਹਿੰਦੀ", Nikah: "ਨਿਕਾਹ", Baraat: "ਬਰਾਤ", Walima: "ਵਲੀਮਾ", Haldi: "ਹਲਦੀ", Sangeet: "ਸੰਗੀਤ", "Sangeet Night": "ਸੰਗੀਤ", Vivah: "ਵਿਆਹ", Birthday: "ਜਨਮਦਿਨ", Aqiqah: "ਅਕੀਕਾ", Engagement: "ਮੰਗਣੀ", Reception: "ਸਵਾਗਤ", Ceremony: "ਸਮਾਗਮ", "Qawwali Night": "ਕਵਾਲੀ ਦੀ ਰਾਤ", "Bridal Shower": "ਲਾੜੀ ਦੀ ਦਾਵਤ", Anniversary: "ਵਿਆਹ ਦੀ ਵਰ੍ਹੇਗੰਢ", Corporate: "ਕਾਰਪੋਰੇਟ", Christening: "ਬਪਤਿਸਮਾ", Other: "ਹੋਰ" },
};
function gtFnName(ev, name){ const l = gtCardLang(ev); return (GT_FN_NAMES[l] && GT_FN_NAMES[l][name]) || name; }
/* Generic invitation lines in the card language, per function — used when
   the host has not written their own greeting. */
const GT_INVITE_LINES = {
  ur: { Mehndi: "مہندی کی رنگ بھری شام میں شامل ہوں — حنا، پھول اور موسیقی کی محفل۔", Nikah: "نکاح کی بابرکت تقریب میں شامل ہوں — دعاؤں کے ساتھ دو دل ایک ہو رہے ہیں۔", Baraat: "بارات کی دھوم دھام میں شامل ہوں۔", Walima: "ولیمہ کی پُرخلوص دعوت — کھانے اور محبت کی شام۔", Birthday: "سالگرہ کی خوشیوں بھری شام میں شامل ہوں۔", Aqiqah: "عقیقہ کی خوشی میں شامل ہوں — اللہ کا شکر ہے۔", Engagement: "منگنی کی خوشی میں شامل ہوں۔", Vivah: "شادی کی خوشی میں شامل ہوں۔", Sangeet: "سنگیت کی رات — موسیقی اور رقص کی محفل۔", Haldi: "ہلدی کی تقریب میں شامل ہوں۔", Corporate: "کارپوریٹ تقریب میں شامل ہوں۔", Ceremony: "تقریب میں شامل ہوں۔" },
  hi: { Mehndi: "मेहंदी की रंग भरी शाम में शामिल हों — मेहंदी, फूल और संगीत।", Nikah: "निकाह की पावन रस्म में शामिल हों — दो दिल एक हो रहे हैं।", Baraat: "बारात की धूमधाम में शामिल हों।", Walima: "वलीमा की दावत में शामिल हों।", Birthday: "जन्मदिन की खुशियों भरी शाम में शामिल हों।", Aqiqah: "अक़ीक़ा की खुशी में शामिल हों।", Engagement: "सगाई की खुशी में शामिल हों।", Vivah: "विवाह की खुशी में शामिल हों।", Sangeet: "संगीत की रात — संगीत और नृत्य की महफ़िल।", Haldi: "हल्दी की रस्म में शामिल हों।", Corporate: "कॉर्पोरेट समारोह में शामिल हों।", Ceremony: "समारोह में शामिल हों।" },
  bn: { Mehndi: "মেহেদির রঙিন সন্ধ্যায় যোগ দিন — মেহেদি, ফুল আর গান।", Nikah: "নিকাহের পবিত্র অনুষ্ঠানে যোগ দিন — দুটি হৃদয় এক হচ্ছে।", Baraat: "বরযাত্রার আনন্দে যোগ দিন।", Walima: "ওয়ালিমার দাওয়াতে যোগ দিন।", Birthday: "জন্মদিনের আনন্দঘন সন্ধ্যায় যোগ দিন।", Aqiqah: "আকিকার আনন্দে যোগ দিন।", Engagement: "বাগদানের আনন্দে যোগ দিন।", Vivah: "বিবাহের আনন্দে যোগ দিন।", Sangeet: "সংগীতের রাত — গান আর নাচের আসর।", Haldi: "হলুদের অনুষ্ঠানে যোগ দিন।", Corporate: "কর্পোরেট অনুষ্ঠানে যোগ দিন।", Ceremony: "অনুষ্ঠানে যোগ দিন।" },
  ar: { Mehndi: "انضموا إلينا في أمسية الحناء — الحناء والزهور والموسيقى.", Nikah: "انضموا إلينا في حفل النكاح المبارك.", Baraat: "انضموا إلينا في موكب العريس.", Walima: "انضموا إلينا في وليمة العرس.", Birthday: "انضموا إلينا للاحتفال بعيد الميلاد.", Aqiqah: "انضموا إلينا للاحتفال بالعقيقة.", Engagement: "انضموا إلينا للاحتفال بالخطوبة.", Vivah: "انضموا إلينا للاحتفال بالزفاف.", Sangeet: "انضموا إلينا في ليلة الموسيقى والرقص.", Haldi: "انضموا إلينا في حفل الكركم.", Corporate: "انضموا إلينا في حفل الشركة.", Ceremony: "انضموا إلينا في الحفل." },
  ne: { Mehndi: "मेहन्दीको रङ्गीन साँझमा सहभागी हुनुहोस्।", Nikah: "निकाहको पवित्र समारोहमा सहभागी हुनुहोस्।", Baraat: "बरातमा सहभागी हुनुहोस्।", Walima: "वलिमाको भोजमा सहभागी हुनुहोस्।", Birthday: "जन्मदिनको खुशीयालीमा सहभागी हुनुहोस्।", Aqiqah: "अकिकाको खुशीमा सहभागी हुनुहोस्।", Engagement: "सगाईको खुशीमा सहभागी हुनुहोस्।", Vivah: "विवाहको खुशीमा सहभागी हुनुहोस्।", Sangeet: "सङ्गीतको रात — गीत र नृत्यको महफिल।", Haldi: "हल्दीको समारोहमा सहभागी हुनुहोस्।", Corporate: "कर्पोरेट समारोहमा सहभागी हुनुहोस्।", Ceremony: "समारोहमा सहभागी हुनुहोस्।" },
  pa: { Mehndi: "ਮਹਿੰਦੀ ਦੀ ਰੰਗ-ਭਰੀ ਸ਼ਾਮ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Nikah: "ਨਿਕਾਹ ਦੀ ਪਵਿੱਤਰ ਰਸਮ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Baraat: "ਬਰਾਤ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Walima: "ਵਲੀਮੇ ਦੇ ਖਾਣੇ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Birthday: "ਜਨਮਦਿਨ ਦੀ ਖ਼ੁਸ਼ੀ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Aqiqah: "ਅਕੀਕੇ ਦੀ ਖ਼ੁਸ਼ੀ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Engagement: "ਮੰਗਣੀ ਦੀ ਖ਼ੁਸ਼ੀ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Vivah: "ਵਿਆਹ ਦੀ ਖ਼ੁਸ਼ੀ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Sangeet: "ਸੰਗੀਤ ਦੀ ਰਾਤ — ਗੀਤ ਅਤੇ ਨਾਚ ਦੀ ਮਹਿਫ਼ਲ।", Haldi: "ਹਲਦੀ ਦੀ ਰਸਮ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Corporate: "ਕਾਰਪੋਰੇਟ ਸਮਾਗਮ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।", Ceremony: "ਸਮਾਗਮ ਵਿੱਚ ਸ਼ਾਮਲ ਹੋਵੋ।" },
};
/* ---------- Name transliteration ----------
   A name typed in English (Latin script) is shown on the card in the card
   language's script: a dictionary of common South Asian names first, then
   a phonetic letter-mapping fallback. A name already typed in the target
   script is used exactly as typed. The result is always shown editable in
   the form (host1Card/host2Card) — a wrong auto-transliteration can be
   corrected by the host. */
const GT_NAME_DICT = {
  ayesha: { ur: "عائشہ", hi: "आयशा", bn: "আয়েশা", ar: "عائشة", ne: "आयशा", pa: "ਆਇਸ਼ਾ" },
  aisha: { ur: "عائشہ", hi: "आयशा", bn: "আয়েশা", ar: "عائشة", ne: "आयशा", pa: "ਆਇਸ਼ਾ" },
  ahmed: { ur: "احمد", hi: "अहमद", bn: "আহমেদ", ar: "أحمد", ne: "अहमद", pa: "ਅਹਿਮਦ" },
  ali: { ur: "علی", hi: "अली", bn: "আলি", ar: "علي", ne: "अली", pa: "ਅਲੀ" },
  fatima: { ur: "فاطمہ", hi: "फ़ातिमा", bn: "ফাতিমা", ar: "فاطمة", ne: "फातिमा", pa: "ਫਾਤਿਮਾ" },
  hassan: { ur: "حسن", hi: "हसन", bn: "হাসান", ar: "حسن", ne: "हसन", pa: "ਹਸਨ" },
  hussain: { ur: "حسین", hi: "हुसैन", bn: "হোসেন", ar: "حسين", ne: "हुसेन", pa: "ਹੁਸੈਨ" },
  maryam: { ur: "مریم", hi: "मरियम", bn: "মরিয়ম", ar: "مريم", ne: "मरियम", pa: "ਮਰੀਅਮ" },
  zainab: { ur: "زینب", hi: "ज़ैनब", bn: "জয়নব", ar: "زينب", ne: "जैनब", pa: "ਜ਼ੈਨਬ" },
  bilal: { ur: "بلال", hi: "बिलाल", bn: "বিলাল", ar: "بلال", ne: "बिलाल", pa: "ਬਿਲਾਲ" },
  usman: { ur: "عثمان", hi: "उस्मान", bn: "উসমান", ar: "عثمان", ne: "उस्मान", pa: "ਉਸਮਾਨ" },
  sana: { ur: "ثنا", hi: "सना", bn: "সানা", ar: "ثناء", ne: "सना", pa: "ਸਨਾ" },
  hira: { ur: "حرا", hi: "हिरा", bn: "হিরা", ar: "حراء", ne: "हिरा", pa: "ਹੀਰਾ" },
  mahnoor: { ur: "ماہ نور", hi: "माहनूर", bn: "মাহনূর", ar: "ماه نور", ne: "माहनूर", pa: "ਮਾਹਨੂਰ" },
  hamza: { ur: "حمزہ", hi: "हमज़ा", bn: "হামজা", ar: "حمزة", ne: "हम्जा", pa: "ਹਮਜ਼ਾ" },
  omar: { ur: "عمر", hi: "उमर", bn: "ওমর", ar: "عمر", ne: "उमर", pa: "ਉਮਰ" },
  sara: { ur: "سارہ", hi: "सारा", bn: "সারা", ar: "سارة", ne: "सारा", pa: "ਸਾਰਾ" },
  amina: { ur: "آمنہ", hi: "आमिना", bn: "আমিনা", ar: "آمنة", ne: "आमिना", pa: "ਆਮਿਨਾ" },
  khadija: { ur: "خدیجہ", hi: "ख़दीजा", bn: "খাদিজা", ar: "خديجة", ne: "खदिजा", pa: "ਖਦੀਜਾ" },
  abdullah: { ur: "عبداللہ", hi: "अब्दुल्लाह", bn: "আবদুল্লাহ", ar: "عبد الله", ne: "अब्दुल्लाह", pa: "ਅਬਦੁੱਲਾ" },
  ibrahim: { ur: "ابراہیم", hi: "इब्राहीम", bn: "ইব্রাহিম", ar: "إبراهيم", ne: "इब्राहिम", pa: "ਇਬਰਾਹੀਮ" },
  noor: { ur: "نور", hi: "नूर", bn: "নূর", ar: "نور", ne: "नूर", pa: "ਨੂਰ" },
  zahra: { ur: "زہرہ", hi: "ज़हरा", bn: "জাহরা", ar: "زهراء", ne: "जहरा", pa: "ਜ਼ਹਿਰਾ" },
  imran: { ur: "عمران", hi: "इमरान", bn: "ইমরান", ar: "عمران", ne: "इमरान", pa: "ਇਮਰਾਨ" },
  yasir: { ur: "یاسر", hi: "यासिर", bn: "ইয়াসির", ar: "ياسر", ne: "यासिर", pa: "ਯਾਸਿਰ" },
  kiran: { ur: "کرن", hi: "किरण", bn: "কিরণ", ar: "كيران", ne: "किरण", pa: "ਕਿਰਨ" },
  rahul: { ur: "راہول", hi: "राहुल", bn: "রাহুল", ar: "راهول", ne: "राहुल", pa: "ਰਾਹੁਲ" },
  priya: { ur: "پریا", hi: "प्रिया", bn: "প্রিয়া", ar: "بريا", ne: "प्रिया", pa: "ਪ੍ਰਿਯਾ" },
  anita: { ur: "انیتا", hi: "अनीता", bn: "অনিতা", ar: "أنيتا", ne: "अनिता", pa: "ਅਨੀਤਾ" },
  ravi: { ur: "روی", hi: "रवि", bn: "রবি", ar: "رافي", ne: "रवि", pa: "ਰਵੀ" },
  sita: { ur: "سیتا", hi: "सीता", bn: "সীতা", ar: "سيتا", ne: "सीता", pa: "ਸੀਤਾ" },
  arjun: { ur: "ارجن", hi: "अर्जुन", bn: "অর্জুন", ar: "أرجون", ne: "अर्जुन", pa: "ਅਰਜੁਨ" },
  meera: { ur: "میرا", hi: "मीरा", bn: "মীরা", ar: "ميرا", ne: "मीरा", pa: "ਮੀਰਾ" },
  vikram: { ur: "وکرم", hi: "विक्रम", bn: "বিক্রম", ar: "فيكرام", ne: "विक्रम", pa: "ਵਿਕਰਮ" },
  neha: { ur: "نہا", hi: "नेहा", bn: "নেহা", ar: "نيها", ne: "नेहा", pa: "ਨੇਹਾ" },
  rohan: { ur: "روہن", hi: "रोहन", bn: "রোহন", ar: "روهان", ne: "रोहन", pa: "ਰੋਹਨ" },
  ananya: { ur: "اننیا", hi: "अनन्या", bn: "অনন্যা", ar: "أنانيا", ne: "अनन्या", pa: "ਅਨੰਨਿਆ" },
  kabir: { ur: "کبیر", hi: "कबीर", bn: "কবির", ar: "كبير", ne: "कबीर", pa: "ਕਬੀਰ" },
  ishita: { ur: "اشیتا", hi: "इशिता", bn: "ইশিতা", ar: "إشيتا", ne: "इशिता", pa: "ਇਸ਼ਿਤਾ" },
  aarav: { ur: "آرو", hi: "आरव", bn: "আরভ", ar: "آراف", ne: "आरव", pa: "ਆਰਵ" },
};
const GT_SCRIPT_RE = { ur: /[\u0600-\u06FF]/, ar: /[\u0600-\u06FF]/, hi: /[\u0900-\u097F]/, ne: /[\u0900-\u097F]/, bn: /[\u0980-\u09FF]/, pa: /[\u0A00-\u0A7F]/ };
/* Phonetic fallback: digraphs first, then single letters. Best-effort only —
   the host can correct the result in the name field. */
const GT_PHONETIC = {
  ur: { di: [["sh", "ش"], ["ch", "چ"], ["th", "تھ"], ["kh", "خ"], ["gh", "غ"], ["ph", "پھ"], ["bh", "بھ"], ["dh", "دھ"], ["zh", "ژ"], ["ng", "نگ"], ["aa", "ا"], ["ee", "ی"], ["oo", "و"], ["ai", "ے"], ["au", "و"]], one: { a: "ا", b: "ب", c: "ک", d: "د", e: "ے", f: "ف", g: "گ", h: "ہ", i: "ی", j: "ج", k: "ک", l: "ل", m: "م", n: "ن", o: "و", p: "پ", q: "ق", r: "ر", s: "س", t: "ت", u: "و", v: "و", w: "و", x: "کس", y: "ی", z: "ز" }, finalA: "ہ" },
  ar: { di: [["sh", "ش"], ["ch", "تش"], ["th", "ث"], ["kh", "خ"], ["gh", "غ"], ["ph", "ف"], ["bh", "به"], ["dh", "ذ"], ["ng", "نغ"], ["aa", "ا"], ["ee", "ي"], ["oo", "و"], ["ai", "ي"], ["au", "و"]], one: { a: "ا", b: "ب", c: "ك", d: "د", e: "ي", f: "ف", g: "ج", h: "ه", i: "ي", j: "ج", k: "ك", l: "ل", m: "م", n: "ن", o: "و", p: "ب", q: "ق", r: "ر", s: "س", t: "ت", u: "و", v: "ف", w: "و", x: "كس", y: "ي", z: "ز" }, finalA: "ة" },
  hi: { di: [["sh", "श"], ["ch", "च"], ["th", "थ"], ["kh", "ख"], ["gh", "घ"], ["ph", "फ"], ["bh", "भ"], ["dh", "ध"], ["jh", "झ"], ["ng", "ङ"], ["aa", "आ"], ["ee", "ई"], ["oo", "ऊ"], ["ai", "ऐ"], ["au", "औ"]], one: { a: "अ", b: "ब", c: "क", d: "द", e: "ए", f: "फ़", g: "ग", h: "ह", i: "इ", j: "ज", k: "क", l: "ल", m: "म", n: "न", o: "ओ", p: "प", q: "क़", r: "र", s: "स", t: "त", u: "उ", v: "व", w: "व", x: "क्स", y: "य", z: "ज़" }, initial: { a: "आ", e: "ए", i: "ई", o: "ओ", u: "ऊ" } },
  ne: { di: [["sh", "श"], ["ch", "च"], ["th", "थ"], ["kh", "ख"], ["gh", "घ"], ["ph", "फ"], ["bh", "भ"], ["dh", "ध"], ["jh", "झ"], ["ng", "ङ"], ["aa", "आ"], ["ee", "ई"], ["oo", "ऊ"], ["ai", "ऐ"], ["au", "औ"]], one: { a: "अ", b: "ब", c: "क", d: "द", e: "ए", f: "फ़", g: "ग", h: "ह", i: "इ", j: "ज", k: "क", l: "ल", m: "म", n: "न", o: "ओ", p: "प", q: "क़", r: "र", s: "स", t: "त", u: "उ", v: "व", w: "व", x: "क्स", y: "य", z: "ज़" }, initial: { a: "आ", e: "ए", i: "ई", o: "ओ", u: "ऊ" } },
  bn: { di: [["sh", "শ"], ["ch", "চ"], ["th", "থ"], ["kh", "খ"], ["gh", "ঘ"], ["ph", "ফ"], ["bh", "ভ"], ["dh", "ধ"], ["ng", "ং"], ["aa", "আ"], ["ee", "ঈ"], ["oo", "ঊ"], ["ai", "ঐ"], ["au", "ঔ"]], one: { a: "অ", b: "ব", c: "ক", d: "দ", e: "এ", f: "ফ", g: "গ", h: "হ", i: "ই", j: "জ", k: "ক", l: "ল", m: "ম", n: "ন", o: "ও", p: "প", q: "ক", r: "র", s: "স", t: "ত", u: "উ", v: "ভ", w: "ও", x: "ক্স", y: "য", z: "জ" }, initial: { a: "আ", e: "এ", i: "ঈ", o: "ও", u: "ঊ" } },
  pa: { di: [["sh", "ਸ਼"], ["ch", "ਚ"], ["th", "ਥ"], ["kh", "ਖ"], ["gh", "ਘ"], ["ph", "ਫ"], ["bh", "ਭ"], ["dh", "ਧ"], ["ng", "ਙ"], ["aa", "ਆ"], ["ee", "ਈ"], ["oo", "ਊ"], ["ai", "ਐ"], ["au", "ਔ"]], one: { a: "ਅ", b: "ਬ", c: "ਕ", d: "ਦ", e: "ਏ", f: "ਫ", g: "ਗ", h: "ਹ", i: "ਇ", j: "ਜ", k: "ਕ", l: "ਲ", m: "ਮ", n: "ਨ", o: "ਓ", p: "ਪ", q: "ਕ", r: "ਰ", s: "ਸ", t: "ਤ", u: "ਉ", v: "ਵ", w: "ਵ", x: "ਕਸ", y: "ਯ", z: "ਜ਼" }, initial: { a: "ਆ", e: "ਏ", i: "ਈ", o: "ਓ", u: "ਊ" } },
};
function gtTransliterateWord(word, lang){
  const low = String(word || "").toLowerCase().replace(/[^a-z]/g, "");
  if (!low) return gtLatinDigits(word);
  const hit = GT_NAME_DICT[low];
  if (hit && hit[lang]) return hit[lang];
  const map = GT_PHONETIC[lang];
  if (!map) return word;
  let out = "", i = 0;
  while (i < low.length) {
    const two = low.slice(i, i + 2);
    const dg = map.di.find((d) => d[0] === two);
    if (dg) { out += dg[1]; i += 2; continue; }
    const ch = low[i];
    if (i === 0 && map.initial && map.initial[ch]) out += map.initial[ch];
    else if (i === low.length - 1 && ch === "a" && map.finalA) out += map.finalA;
    else out += map.one[ch] || ch;
    i += 1;
  }
  return out;
}
function gtTransliterate(name, lang){
  if (!name || !lang || lang === "en") return name;
  const re = GT_SCRIPT_RE[lang];
  if (re && re.test(name)) return name; // already in the target script
  if (!/[a-zA-Z]/.test(name)) return gtLatinDigits(name);
  return String(name).split(/\s+/).map((w) => {
    /* Keep digit runs in Western digits: "5th" must stay "5th" in script
       form — the old word-level strip dropped the digit entirely. */
    return w.split(/(\d+)/).map((part) => /^\d+$/.test(part) ? gtLatinDigits(part) : gtTransliterateWord(part, lang)).join("");
  }).join(" ");
}
/* Numbers and time stay English on the card (v8): whatever the card
   language, every numeral renders in Western digits 0-9 and every time
   as "7:00 PM". No code path converts digits to another script — but
   user-typed or pasted text can carry Eastern Arabic / Devanagari /
   Bengali / Gurmukhi digits, and <input type="time"> gives 24-hour
   "19:00". Normalise at the render boundary so no non-Western digit or
   24-hour time can leak onto the card, preview or story. */
const GT_DIGIT_MAP = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9", "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9", "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9", "੦": "0", "੧": "1", "੨": "2", "੩": "3", "੪": "4", "੫": "5", "੬": "6", "੭": "7", "੮": "8", "੯": "9" };
function gtLatinDigits(s){
  if (s == null) return s;
  return String(s).replace(/[٠-٩۰-۹०-९০-৯੦-੯]/g, (ch) => GT_DIGIT_MAP[ch] || ch);
}
function gtTime12h(t){
  if (t == null) return t;
  const s = gtLatinDigits(String(t)).trim();
  if (!s) return s;
  if (/[AP]M/i.test(s)) return s.replace(/\s*(AM|PM)/i, (_, g) => " " + g.toUpperCase()).replace(/^\s+/, "");
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return s;
  let h = parseInt(m[1], 10);
  const min = m[2];
  if (h < 0 || h > 23) return s;
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12; if (h === 0) h = 12;
  return h + ":" + min + " " + ap;
}
function gtDisplayName(ev, which){
  if (!ev) return "";
  if (which === "host1") return ev.host1Card || gtTransliterate(ev.host1, gtCardLang(ev));
  return ev.host2Card || gtTransliterate(ev.host2, gtCardLang(ev));
}
/* GetTogether's own invitation lines — one per occasion, never another
   event's words. */
function gtInviteLine(religion, category, lang){
  if (lang && lang !== "en" && GT_INVITE_LINES[lang] && GT_INVITE_LINES[lang][category]) return GT_INVITE_LINES[lang][category];
  const L = {
    "muslim:Mehndi": "Join us for the Mehndi — an evening of henna, marigold and music.",
    "muslim:Nikah": "Join us for the Nikah — as two hearts are joined in marriage, with the blessings of our families.",
    "muslim:Baraat": "Join us for the Baraat — as the groom arrives with his family and friends, with dhol, joy and celebration.",
    "muslim:Walima": "Join us for the Walima — a joyful reception dinner to celebrate the new beginning.",
    "muslim:Qawwali Night": "Join us for a soulful Qawwali Night — an evening of music and togetherness.",
    "muslim:Birthday": "Join us to celebrate a birthday — cake, laughter and loved ones.",
    "muslim:Aqiqah": "Join us for the Aqiqah — welcoming our little one with prayers and joy.",
    "muslim:Engagement": "Join us for the Engagement — as two families come together to celebrate.",
    "muslim:Bridal Shower": "Join us for a Bridal Shower — an afternoon of love, laughter and gifts.",
    "muslim:Anniversary": "Join us to celebrate years of love — our anniversary, with family and friends.",
    "christian:Ceremony": "Join us for the wedding ceremony — as we exchange our vows before God and our loved ones.",
    "christian:Reception": "Join us for the reception — dinner, dancing and celebration.",
    "christian:Christening": "Join us for the Christening — welcoming our child into faith, with family and friends.",
    "christian:Birthday": "Join us to celebrate a birthday — cake, laughter and loved ones.",
    "christian:Engagement": "Join us for the Engagement — as two families come together to celebrate.",
    "christian:Bridal Shower": "Join us for a Bridal Shower — an afternoon of love, laughter and gifts.",
    "christian:Anniversary": "Join us to celebrate years of love — our anniversary, with family and friends.",
    "hindu:Haldi": "Join us for the Haldi — a morning of turmeric, marigold and blessings.",
    "hindu:Sangeet": "Join us for the Sangeet — an evening of music, dance and celebration.",
    "hindu:Vivah": "Join us for the Vivah — as two souls are united in a sacred ceremony.",
    "hindu:Reception": "Join us for the reception — dinner, dancing and celebration.",
    "hindu:Birthday": "Join us to celebrate a birthday — cake, laughter and loved ones.",
    "hindu:Engagement": "Join us for the Engagement — as two families come together to celebrate.",
    "hindu:Bridal Shower": "Join us for a Bridal Shower — an afternoon of love, laughter and gifts.",
    "hindu:Anniversary": "Join us to celebrate years of love — our anniversary, with family and friends.",
    "other:Ceremony": "Join us for the ceremony — a celebration of love, shared with family and friends.",
    "other:Reception": "Join us for the reception — dinner, dancing and celebration.",
    "other:Birthday": "Join us to celebrate a birthday — cake, laughter and loved ones.",
    "other:Engagement": "Join us for the Engagement — as two families come together to celebrate.",
    "other:Bridal Shower": "Join us for a Bridal Shower — an afternoon of love, laughter and gifts.",
    "other:Anniversary": "Join us to celebrate years of love — our anniversary, with family and friends."
  };
  if (L[religion + ":" + category]) return L[religion + ":" + category];
  const ANY = {
    "Eid ul-Fitr": "Eid Mubarak! Join us for an Eid ul-Fitr celebration — sheer khurma, sweet dishes and the joy of Eid with family and friends.",
    "Eid ul-Adha": "Eid Mubarak! Join us for an Eid ul-Adha gathering — a feast of gratitude, family and togetherness.",
    Diwali: "Happy Diwali! Join us to celebrate the festival of lights — diyas, sweets and an evening that glows.",
    Christmas: "Merry Christmas! Join us for a Christmas celebration — good food, warm company and festive cheer.",
    Vaisakhi: "Happy Vaisakhi! Join us to celebrate the harvest festival — music, dance and a table full of blessings.",
    "Lunar New Year": "Happy Lunar New Year! Join us to welcome the new year — lanterns, blessings and a feast with loved ones.",
    Housewarming: "We have a new home! Join us for our housewarming — come bless our new beginning with your presence.",
    Graduation: "Join us to celebrate a graduation — years of hard work, one proud day, and everyone who made it possible.",
    "Baby Shower": "Join us for a Baby Shower — a sweet afternoon of love, laughter and blessings for the little one on the way.",
    "Family Dinner": "Join us for a Family Dinner — good food, long conversations and the people who matter most.",
    Dholki: "Join us for the Dholki — dhol beats, favourite songs and the first beat of the wedding celebrations.",
    Mayoun: "Join us for the Mayoun — turmeric, marigold and blessings as the celebrations begin."
  };
  if (ANY[category]) return ANY[category];
  if (category && category !== "Other") return "Join us for the " + category + " — a celebration with family, friends and loved ones.";
  return "You are warmly invited to celebrate with us — we would love you to be there.";
}
function gtDayMonth(dateText){
  if (!dateText) return { big: "", sub: "" };
  /* Parse a plain YYYY-MM-DD date as a LOCAL date: new Date("2026-12-20")
     is UTC midnight, which is the previous evening in the Americas and
     would render the wrong day. */
  let d;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateText));
  if (iso) d = new Date(+iso[1], +iso[2] - 1, +iso[3]);
  else d = new Date(dateText);
  if (isNaN(d)) return { big: String(dateText), sub: "" };
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return { big: d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear(), sub: days[d.getDay()] };
}
/* THE one shared date formatter (v14): every user-facing date goes
   through here, so a raw ISO date ("2026-12-20") never shows next to
   its formatted twin. Returns "20 December 2026", or "" when unset;
   an unparseable value is returned as-is rather than blanked. */
function fmtDate(dateText){
  if (!dateText) return "";
  const dm = gtDayMonth(dateText);
  return dm.big || String(dateText);
}

/* ---------------- background animation layer (per design) ----------------
   The moving layer behind a card or story slide — petals, sheen, rays,
   curtains, bokeh, stars, waves, aurora, confetti, dots, flow, spin,
   arch, orbs, pulse. Pure CSS animations; nothing here needs JS timers. */
function gtBgAnimHTML(bgAnim, accent){
  const a = bgAnim || "";
  const acc = accent || "#C9A227";
  if (a === "curtains") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-gate-l" style="background:linear-gradient(90deg,#7F1D2E,#A4133C 72%,#C9A227)"></div><div class="gt-gate-r" style="background:linear-gradient(270deg,#7F1D2E,#A4133C 72%,#C9A227)"></div></div>`;
  if (a === "fireworks") return `<div class="gt-bg-anim" aria-hidden="true">${[18, 50, 80].map((l, i) => `<span class="gt-burst" style="left:${l}%;top:${12 + i * 18}%;animation-delay:${i * 0.9}s"></span>`).join("")}</div>`;
  if (a === "petals") return `<div class="gt-bg-anim" aria-hidden="true">${[8, 30, 52, 74, 90].map((l, i) => `<span class="gt-petal" style="left:${l}%;width:${9 + (i % 3) * 3}px;height:${12 + (i % 3) * 4}px;background:${i % 2 ? "rgba(244,164,184,.85)" : "rgba(233,205,138,.8)"};animation-duration:${8 + i * 1.7}s;animation-delay:${i * 1.3}s"></span>`).join("")}</div>`;
  if (a === "confetti") return `<div class="gt-bg-anim" aria-hidden="true">${[6, 24, 44, 63, 82, 93].map((l, i) => `<span class="gt-confetti" style="left:${l}%;background:${["#E9CD8A", "#F2C4CE", "#FFFFFF", "#C2435E"][i % 4]};animation-duration:${7 + i * 1.2}s;animation-delay:${i * 0.9}s"></span>`).join("")}</div>`;
  if (a === "arch") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-emboss" style="border-color:${acc}"></div></div>`;
  if (a === "sunburst") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-rays-spin" style="background:conic-gradient(from 0deg, rgba(255,233,168,.9) 0deg 6deg, transparent 6deg 18deg)"></div></div>`;
  if (a === "bokeh") return `<div class="gt-bg-anim" aria-hidden="true">${[12, 55, 82].map((l, i) => `<span class="gt-floaty" style="left:${l}%;top:${10 + i * 26}%;width:${34 + i * 12}px;height:${34 + i * 12}px;animation-delay:${i * 1.4}s"></span>`).join("")}</div>`;
  if (a === "rays") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-rays-spin" style="background:conic-gradient(from 0deg, #fff 0deg 8deg, transparent 8deg 24deg)"></div></div>`;
  if (a === "dots") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-dots-pan"></div></div>`;
  if (a === "aurora") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-aurora-a"></div><div class="gt-aurora-b"></div></div>`;
  if (a === "pulse") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-pulse"></div></div>`;
  if (a === "stars") return `<div class="gt-bg-anim" aria-hidden="true">${[8, 30, 55, 78].map((l, i) => `<span class="gt-twinkle ${i % 2 ? "gt-stars-b" : "gt-stars-a"}" style="left:${l}%;top:${12 + i * 18}%">✦</span>`).join("")}</div>`;
  if (a === "flow") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-flow"></div></div>`;
  if (a === "sheen") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-sheen-wrap"><div class="gt-sheen"></div></div></div>`;
  if (a === "orbs") return `<div class="gt-bg-anim" aria-hidden="true">${[15, 45, 75].map((l, i) => `<span class="gt-orb" style="left:${l}%;width:${10 + i * 4}px;height:${10 + i * 4}px;animation-duration:${9 + i * 3}s;animation-delay:${i * 2}s"></span>`).join("")}</div>`;
  if (a === "waves") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-wave-a"></div><div class="gt-wave-b"></div></div>`;
  if (a === "spin") return `<div class="gt-bg-anim" aria-hidden="true"><div class="gt-mandala" style="border:1px dashed rgba(255,255,255,.25)"></div></div>`;
  return "";
}

/* ---------------- premium card dressing ----------------
   CardPattern: a fine dot pattern + soft watercolour washes bleeding in
   from the corners — the hand-painted ground Pinterest-style invitations
   sit on. CardFrame: the fine TRIPLE hairline frame (outer rule, inner
   rule, whisper line), diamond corners, floral sprigs in all four
   corners and a small sprig medallion centred on the top rule. */
function gtPatternHTML(accent, bgTreat){
  const acc = accent || "#C9A227";
  const treat = bgTreat || "wash";
  /* The background treatment is the family's ground: watercolour wash,
     solid (nothing — the colour speaks), a fine geometric lattice, or
     photo (the photo is the ground). */
  if (treat === "solid" || treat === "photo") return "";
  if (treat === "pattern") return `<div class="gt-pattern" aria-hidden="true"><div class="gt-dots" style="background-image:radial-gradient(circle at 5px 5px, ${acc} 1.3px, transparent 1.8px), radial-gradient(circle at 14px 14px, ${acc} 1px, transparent 1.5px);background-size:18px 18px;opacity:.22"></div><div class="gt-lattice" style="background-image:repeating-linear-gradient(45deg, ${acc} 0 1px, transparent 1px 14px), repeating-linear-gradient(-45deg, ${acc} 0 1px, transparent 1px 14px);opacity:.05"></div></div>`;
  return `<div class="gt-pattern" aria-hidden="true"><div class="gt-dots" style="background-image:radial-gradient(circle at 6px 6px, ${acc} 1.4px, transparent 1.9px), radial-gradient(circle at 18px 18px, ${acc} 1px, transparent 1.6px)"></div><div class="gt-wash" style="background:radial-gradient(240px 180px at 0% 0%, ${acc}, transparent 70%), radial-gradient(260px 200px at 100% 100%, ${acc}, transparent 70%), radial-gradient(150px 120px at 100% 0%, ${acc}, transparent 70%)"></div></div>`;
}
function gtPremiumFrameHTML(accent, light, th){
  const col = light ? "#E9CD8A" : (accent || "#C9A227");
  const frame = (th && th.frame) || "triple";
  if (frame === "none") return "";
  const motifStyle = (th && th.motifStyle) || "sprigs";
  const glyph = { sprigs: "❀", geometric: "◆", rings: "◎", petals: "❋", mandala: "✿", minimal: "" }[motifStyle] || "❀";
  const sprig = (pos, cls) => glyph ? `<span class="gt-sprig ${cls}" style="${pos};color:${col}">${glyph}</span>` : "";
  const corners = `<span class="gt-corner" style="left:6px;top:6px;background:${col}"></span><span class="gt-corner" style="right:6px;top:6px;background:${col}"></span><span class="gt-corner" style="left:6px;bottom:6px;background:${col}"></span><span class="gt-corner" style="right:6px;bottom:6px;background:${col}"></span>`;
  const medal = `<span class="gt-top-medal" style="color:${col}">❧</span>`;
  const shine = `<span class="gt-frame-shine" aria-hidden="true"></span>`;
  const rules = (n, arch) => {
    const rad = arch ? "border-radius:120px 120px 12px 12px;" : "";
    const rad2 = arch ? "border-radius:110px 110px 10px 10px;" : "";
    const rad3 = arch ? "border-radius:100px 100px 9px 9px;" : "";
    let s = `<span class="gt-fr gt-fr1" style="border-color:${col};${rad}"></span>`;
    if (n >= 2) s += `<span class="gt-fr gt-fr2" style="border-color:${col};${rad2}"></span>`;
    if (n >= 3) s += `<span class="gt-fr gt-fr3" style="border-color:${col};${rad3}"></span>`;
    return s;
  };
  if (frame === "double") return `<div class="gt-frame gt-frame-double" aria-hidden="true">${rules(2)}${corners}${shine}</div>`;
  if (frame === "arch") return `<div class="gt-frame gt-frame-arch" aria-hidden="true">${rules(2, true)}${medal}${sprig("left:20px;top:15px", "")}${sprig("right:20px;top:15px", "gt-flip-x")}${shine}</div>`;
  if (frame === "line") return `<div class="gt-frame gt-frame-line" aria-hidden="true">${rules(1)}${shine}</div>`;
  if (frame === "ornate") return `<div class="gt-frame gt-frame-ornate" aria-hidden="true">${rules(3)}${corners}${sprig("left:20px;top:15px", "")}${sprig("right:20px;top:15px", "gt-flip-x")}${sprig("left:20px;bottom:15px", "gt-rot180")}${sprig("right:20px;bottom:15px", "gt-flip-b")}${medal}<span class="gt-bot-medal" style="color:${col}">❧</span>${shine}</div>`;
  return `<div class="gt-frame gt-frame-triple" aria-hidden="true">${rules(3)}${corners}${sprig("left:20px;top:15px", "")}${sprig("right:20px;top:15px", "gt-flip-x")}${sprig("left:20px;bottom:15px", "gt-rot180")}${sprig("right:20px;bottom:15px", "gt-flip-b")}${medal}${shine}</div>`;
}
/* Monogram medallion — the hosts' initials interlaced in a double gold
   ring, the crest Pinterest-style invitations open with. */
function gtMonogramHTML(host1, host2, accent, fontStack){
  const acc = accent || "#C9A227";
  /* v14: real contrast — a dark maroon letter on a gold-tinted disc.
     The letter used to inherit the accent, so on pale-pink/gold themes
     it was a pale letter on a pale circle. */
  return `<div class="gt-mono-wrap" aria-hidden="true"><span class="gt-mono" style="border-color:${acc};background:rgba(201,162,39,.16)"><span class="gt-mono-in" style="border-color:${acc}"><span class="gt-mono-txt" style="font-family:${fontStack};color:#6d1220">${esc(gtInitials(host1, host2))}</span></span></span></div>`;
}
function gtOrnamentHTML(accent, motif){
  const acc = accent || "#C9A227";
  return `<div class="gt-orn" aria-hidden="true"><span class="gt-orn-line" style="background:${acc}"></span><span class="gt-orn-glyph" style="color:${acc}">${gtMotifGlyph(motif)}</span><span class="gt-orn-line" style="background:${acc}"></span></div>`;
}
function gtDiamondDividerHTML(accent){
  const acc = accent || "#C9A227";
  return `<div class="gt-div" aria-hidden="true"><span class="gt-orn-line" style="background:${acc}"></span><span class="gt-diamond" style="background:${acc}"></span><span class="gt-orn-line" style="background:${acc}"></span></div>`;
}

/* ---------------- theme resolution ----------------
   Design colours were historically NOT stored on sub-events (the wizard
   only saved themeId), so old events carry empty cardBg/cardAccent/cardInk
   and rendered in flat beige — one reason the live cards looked ruined.
   Resolve the design from the server library by themeId (cached), so
   every event — old or new — shows its design's true colours. */
const GT_THEME_CACHE = {};
async function gtThemeById(religion, category, themeId){
  if (!themeId) return null;
  if (GT_THEME_CACHE[themeId]) return GT_THEME_CACHE[themeId];
  try {
    const one = await apiGet("/api/themes/" + encodeURIComponent(themeId));
    if (one && one.ok && one.theme) { GT_THEME_CACHE[themeId] = one.theme; return one.theme; }
  } catch (e) { /* fall through to the list lookup */ }
  try {
    const d = await apiGet("/api/themes?religion=" + encodeURIComponent(religion || "muslim") + "&category=" + encodeURIComponent(category || "Birthday"));
    const list = (d && d.ok && d.themes) || [];
    list.forEach(t => { GT_THEME_CACHE[t.id] = t; });
    return GT_THEME_CACHE[themeId] || null;
  } catch (e) { return null; }
}
function gtThemeForSub(ev, sub){
  /* Stored colours win when present; otherwise resolve the design.
     v18: the resolved design's opening rides along with the stored
     colours, so a design like the Burgundy Envelope Reveal still opens
     like an envelope even though its colours were saved on the event. */
  const resolved = (ev && ev._themes && ev._themes[sub.name]) || null;
  if (sub && sub.cardBg) return { bg: sub.cardBg, ink: sub.cardInk || "#111111", accent: sub.cardAccent || "#7F1D2E", motif: "flowers", layout: "classic", font: "display", img: sub.cardImageUrl || "", bgAnim: "", anim: "", name: sub.name, family: "classic", frame: "triple", motifStyle: "sprigs", bgTreat: "wash", mono: true, opening: (resolved && resolved.opening) || "" };
  return resolved;
}

/* Distinct photos per placeholder: within one event, every card photo,
   story slide photo and cover photo shows a DIFFERENT image — never the
   same placeholder twice. The host's own photos (cardImageUrl,
   couplePhotoUrl) are theirs and may repeat; placeholders rotate through
   a pool and the picks are remembered on the event object for the page. */
const GT_PHOTO_POOL = ["/assets/mehndi.webp", "/assets/nikah.jpg", "/assets/couple-shaadi.webp", "/assets/walima.jpg", "/assets/haldi.jpg", "/assets/sangeet.jpg", "/assets/vivah.jpg", "/assets/church.webp", "/assets/hero-couple.jpg", "/assets/birthday.webp", "/assets/aqiqa.webp", "/assets/engagement.jpg", "/assets/qawwali.jpg", "/assets/bridal-shower.webp", "/assets/anniversary.png", "/assets/corporate.png", "/assets/hero-invite.webp", "/assets/birthday-party.jpg", "/assets/venue-garden.webp", "/assets/venue-hall.webp", "/assets/guests-celebration.webp", "/assets/guests.jpg", "/assets/bride-blue.webp", "/assets/couple-pink.webp", "/assets/makeup-artist.webp", "/assets/photographer.webp", "/assets/themes.jpg", "/assets/illus-mehndi.png", "/assets/illus-nikah.png", "/assets/illus-walima.png", "/assets/illus-baraat.png", "/assets/illus-haldi.png", "/assets/illus-vivah.png", "/assets/illus-birthday.png", "/assets/illus-church.png"];
const GT_DRESS_AVATARS = { Mehndi: "/assets/illus-mehndi.png", Nikah: "/assets/illus-nikah.png", Baraat: "/assets/illus-baraat.png", Walima: "/assets/illus-walima.png", Haldi: "/assets/illus-haldi.png", Vivah: "/assets/illus-vivah.png", Birthday: "/assets/illus-birthday.png", Ceremony: "/assets/illus-church.png", Christening: "/assets/illus-church.png" };
function gtDressAvatar(name){ return GT_DRESS_AVATARS[name] || ""; }
function gtResetPhotos(ev){ if (ev) ev._photoUsed = new Set(); }
/* Wedding-family occasions keep bride/groom wording and the Salami label;
   every other occasion uses neutral hosts/guests wording and "Gifts". */
const GT_WEDDING_TYPES = ["Mehndi", "Nikah", "Baraat", "Walima", "Engagement", "Vivah", "Sangeet", "Sangeet Night", "Haldi", "Qawwali Night", "Wedding Bundle"];
function gtIsWeddingEvent(ev){
  if (!ev) return false;
  if (GT_WEDDING_TYPES.includes(ev.eventType || "")) return true;
  const subs = ev.subEvents || [];
  return subs.length > 0 && subs.every(s => s.enabled === false || GT_WEDDING_TYPES.includes(s.name));
}
/* A design's category vs the function it is applied to: bundle names map
   to the function family they belong to. */
const GT_THEME_CAT_ALIAS = { "Sangeet Night": "Sangeet", "Vivah Bundle": "Vivah", "Wedding Bundle": "Wedding", "Celebration Bundle": "Other" };
function gtThemeCatMatches(themeCat, subName){
  const a = GT_THEME_CAT_ALIAS[themeCat] || themeCat;
  const b = GT_THEME_CAT_ALIAS[subName] || subName;
  return a === b;
}
function gtPickPhoto(ev, sub, theme){
  if (sub && sub.cardImageUrl) return sub.cardImageUrl;
  if (ev && ev.couplePhotoUrl) return ev.couplePhotoUrl;
  const pool = [];
  const push = (u) => { if (u && !pool.includes(u)) pool.push(u); };
  /* Occasion purity (v8): the design picker can apply any design to any
     function, so a stored theme may belong to another occasion (a Haldi
     design on an Aqiqah function put haldi.jpg on card/2). Never let its
     photo through — only trust the design's photo when its category
     matches this function. User-uploaded photos above are always trusted. */
  const themeCat = theme && (theme.category || "");
  const subName = (sub && sub.name) || "";
  if (!themeCat || !subName || gtThemeCatMatches(themeCat, subName)) push(theme && theme.img);
  if (typeof imgFor === "function" && sub) push(imgFor(sub.name));
  GT_PHOTO_POOL.forEach(push);
  const used = (ev && ev._photoUsed) || (ev ? (ev._photoUsed = new Set()) : new Set());
  const pick = pool.find((u) => !used.has(u)) || pool[used.size % pool.length] || "";
  used.add(pick);
  return pick;
}

/* ---------- Music (story player + card) ----------
   One shared <audio> element. Music starts ONLY on a user tap (the cover
   tap or the music toggle) — browsers block autoplay with sound. Volume is
   modest, the track loops, and the music stops when the player closes. A
   track that fails to load shows an honest message instead of silence. */
const GT_MUSIC = { audio: null, track: null, playing: false, onChange: null, _predefined: null };
function gtMusicAudio(){
  if (GT_MUSIC.audio) return GT_MUSIC.audio;
  if (typeof Audio === "undefined") return null;
  const a = new Audio();
  a.loop = true; a.volume = 0.5; a.preload = "auto";
  a.addEventListener("error", () => {
    GT_MUSIC.playing = false;
    if (GT_MUSIC.onChange) GT_MUSIC.onChange();
    if (typeof toast === "function") toast("That song could not be played — please try another.");
  });
  GT_MUSIC.audio = a;
  return a;
}
function gtMusicTrackFor(ev){
  if (ev && ev.musicUrl) return { title: ev.musicTitle || "Your song", artist: ev.musicArtist || "", previewUrl: ev.musicUrl, source: "Yours" };
  return null;
}
async function gtMusicDefaultTrack(){
  if (GT_MUSIC._predefined) return GT_MUSIC._predefined[0] || null;
  try {
    const d = await apiGet("/api/music/predefined");
    GT_MUSIC._predefined = (d && d.ok && d.tracks) || [];
    return GT_MUSIC._predefined[0] || null;
  } catch (e) { return null; }
}
async function gtPlayTrack(track){
  const a = gtMusicAudio();
  if (!a || !track || !track.previewUrl) return false;
  try {
    if (GT_MUSIC.track && GT_MUSIC.track.previewUrl === track.previewUrl && a.paused === false) { GT_MUSIC.playing = true; return true; }
    a.src = track.previewUrl;
    GT_MUSIC.track = track;
    await a.play();
    GT_MUSIC.playing = true;
    if (GT_MUSIC.onChange) GT_MUSIC.onChange();
    return true;
  } catch (e) {
    GT_MUSIC.playing = false;
    if (GT_MUSIC.onChange) GT_MUSIC.onChange();
    if (typeof toast === "function") toast("That song could not be played — please try another.");
    return false;
  }
}
function gtPauseMusic(){ const a = GT_MUSIC.audio; if (a) a.pause(); GT_MUSIC.playing = false; if (GT_MUSIC.onChange) GT_MUSIC.onChange(); }
function gtStopMusic(){ const a = GT_MUSIC.audio; if (a) { a.pause(); a.removeAttribute("src"); a.load(); } GT_MUSIC.playing = false; GT_MUSIC.track = null; if (GT_MUSIC.onChange) GT_MUSIC.onChange(); }
async function gtStartMusicFor(ev){
  const track = gtMusicTrackFor(ev) || GT_MUSIC.track || await gtMusicDefaultTrack();
  if (!track) { if (typeof toast === "function") toast("No song is available right now — pick one in the Card tab."); return false; }
  return gtPlayTrack(track);
}
async function gtToggleMusic(ev){
  if (GT_MUSIC.playing) { gtPauseMusic(); return false; }
  return gtStartMusicFor(ev);
}
async function gtResolveThemes(ev){
  if (!ev) return;
  ev._themes = ev._themes || {};
  const subs = (ev.subEvents || []).filter(s => s.enabled !== false);
  for (const s of subs) {
    /* v18: resolve the design for EVERY function, even when the host's
       colours are stored on it — the resolved design carries the
       family's frame/layout and the design's opening (e.g. the
       Burgundy Envelope Reveal), which the stored colours alone
       cannot. Stored colours still win at render time (gtThemeForSub). */
    if (ev._themes[s.name]) continue;
    const t = await gtThemeById(ev.religion, s.name, s.themeId);
    if (t) ev._themes[s.name] = t;
  }
}

/* ============================================================================
   PART 2 — premium card, premium slides, story player, style picker.
   ========================================================================== */

/* ---------------- premium thumbnail (design picker + templates gallery) ----
   The thumbnail IS the card in miniature: the design's own background,
   watercolour washes, triple hairline frame, corner diamonds, floral
   sprigs, monogram medallion, motif ornament and the hosts' names in the
   design's own font. */
function gtThemeThumbHTML(t){
  const names = (typeof sampleNamesFor === "function") ? sampleNamesFor(t.category) : "Ayesha & Ahmed";
  const font = gtFontStack(t.font);
  const fstyle = t.font === "elegant" ? "font-style:italic;" : "";
  const motif = gtMotifGlyph(t.motif);
  const acc = t.accent || "#C9A227";
  const img = t.img ? `<img class="thumb-img" src="${esc(t.img)}" alt="" loading="lazy">` : "";
  const initials = gtInitials("Ayesha", "Ahmed");
  /* The thumbnail shows the family's own look: frame, motif treatment,
     background treatment and monogram — not one dressing in all colours. */
  const frame = t.frame || "triple";
  const motifStyle = t.motifStyle || "sprigs";
  const bgTreat = t.bgTreat || "wash";
  const glyph = { sprigs: "❀", geometric: "◆", rings: "◎", petals: "❋", mandala: "✿", minimal: "" }[motifStyle] || "❀";
  const mono = (t.mono === false) ? "" : `<span class="gt-th-mono" style="border-color:${esc(acc)};background:rgba(201,162,39,.16)"><span style="font-family:${font};color:#6d1220">${initials}</span></span>`;
  const wash = bgTreat === "wash" ? `<span class="gt-th-wash" style="background:radial-gradient(120px 90px at 0% 0%, ${esc(acc)}, transparent 70%), radial-gradient(130px 100px at 100% 100%, ${esc(acc)}, transparent 70%)"></span>` : "";
  const dots = bgTreat === "pattern" ? `<span class="gt-th-dots" style="background-image:radial-gradient(circle at 4px 4px, ${esc(acc)} 1.2px, transparent 1.7px);background-size:14px 14px"></span>` : "";
  const archRad = frame === "arch" ? "border-radius:56px 56px 8px 8px;" : "";
  const frameHtml = frame === "none" ? "" :
    frame === "line" ? `<span class="gt-th-frame" style="border-color:${esc(acc)};${archRad}"></span>` :
    `<span class="gt-th-frame" style="border-color:${esc(acc)};${archRad}"></span><span class="gt-th-frame2" style="border-color:${esc(acc)};${archRad}"></span>`;
  const corners = (frame === "triple" || frame === "double" || frame === "ornate") ? `<span class="gt-th-corner" style="left:5px;top:5px;background:${esc(acc)}"></span><span class="gt-th-corner" style="right:5px;top:5px;background:${esc(acc)}"></span><span class="gt-th-corner" style="left:5px;bottom:5px;background:${esc(acc)}"></span><span class="gt-th-corner" style="right:5px;bottom:5px;background:${esc(acc)}"></span>` : "";
  const sprigs = (glyph && frame !== "line" && frame !== "none") ? `<span class="gt-th-sprig" style="left:14px;top:11px;color:${esc(acc)}">${glyph}</span><span class="gt-th-sprig" style="right:14px;top:11px;color:${esc(acc)}">${glyph}</span>` : "";
  const shine = frame === "none" ? "" : `<span class="gt-th-shine" aria-hidden="true"></span>`;
  const namesHtml = `<div class="th-names" style="font-family:${font};${fstyle}">${esc(names)}</div>`;
  const catHtml = `<div class="th-cat">${esc(t.category || "")}</div>`;
  const motifHtml = `<div class="th-motif" style="color:${esc(acc)}">${motif}</div>`;
  const subHtml = `<div class="th-sub">Together with their families</div>`;
  let inner = "";
  if (t.layout === "split") inner = `<div class="th-split">${img}<div class="th-side">${motifHtml}${mono}${namesHtml}</div></div>`;
  else if (t.layout === "side") inner = `<div class="th-split"><div class="th-side">${motifHtml}${mono}${namesHtml}</div>${img}</div>`;
  else if (t.layout === "poster") inner = `${img}<div class="th-overlay"></div><div class="th-poster-text">${motifHtml}${mono}${namesHtml}${catHtml}</div>`;
  else if (t.layout === "banner") inner = `${motifHtml}${mono}${namesHtml}${img}`;
  else if (t.layout === "minimal") inner = `${motifHtml}${mono}${namesHtml}${catHtml}`;
  else inner = `${motifHtml}${mono}${namesHtml}${subHtml}${img}`; // classic, arch, frame
  return `<div class="thumb gt-thumb l-${esc(t.layout || "classic")} gt-family-${esc(t.family || "classic")}" style="background:${esc(t.bg || "#f5e6e8")};color:${esc(t.ink || "#111")}">${wash}${dots}${frameHtml}${corners}${sprigs}${shine}${inner}</div>`;
}

/* ---------------- the premium invitation card (the centrepiece) -----------
   One function, one card — exactly as the guest receives it. */
/* Card sections — the order the card's blocks appear in. The host can
   drag to rearrange them (Card tab / Design step); the order is stored
   on the function (sub.cardSections) and the preview renders exactly
   what the final card renders. The photo stays layout-driven. */
const GT_CARD_SECTIONS = [
  { id: "ornament", label: "Motif ornament" },
  { id: "monogram", label: "Monogram medallion" },
  { id: "label", label: "Function name" },
  { id: "greeting", label: "Greeting words" },
  { id: "hosts", label: "Hosts' names" },
  { id: "divider", label: "Gold divider" },
  { id: "strip", label: "Date · Time · Venue" },
  { id: "salami", label: "Salami amounts" },
  { id: "imprint", label: "Design imprint" },
  { id: "portraits", label: "Bride & groom photos" },
];
function gtCardSectionOrder(sub){
  const ids = GT_CARD_SECTIONS.map(s => s.id);
  const raw = (sub && sub.cardSections) || [];
  const arr = Array.isArray(raw) ? raw : [];
  const ordered = arr.filter(id => ids.includes(id));
  ids.forEach(id => { if (!ordered.includes(id)) ordered.push(id); });
  return ordered;
}
/* One function, one card — exactly as the guest receives it: dot pattern
   and watercolour washes, animated background layer, the family's own
   frame with its motif, monogram medallion with the hosts' initials,
   function label, greeting in elegant italic, hosts' names in the
   design's serif/script, diamond divider, the Date | Time | Venue
   details strip, fixed salami chips when set, and the theme imprint at
   the foot. */
function gtPremiumCardHTML(ev, sub, theme){
  const th = theme || {};
  const bg = th.bg || sub.cardBg || "#fdf6f0";
  const ink = th.ink || sub.cardInk || "#111111";
  const acc = th.accent || sub.cardAccent || "#7F1D2E";
  const motif = th.motif || "flowers";
  const lang = gtCardLang(ev);
  const font = gtFontStack(th.font || "display", lang);
  const img = gtPickPhoto(ev, sub, th);
  /* Photo layouts need a photo — without one, fall back to the classic
     layout so the card never shows a broken image. */
  const baseLayout = (th.layout || "classic");
  const layout = img ? baseLayout : (["split", "side", "poster", "arch", "banner"].includes(baseLayout) ? "classic" : baseLayout);
  const hosts = gtCardNames(ev);
  const greeting = sub.greeting || gtInviteLine(ev.religion, sub.name, lang);
  const dm = gtDayMonth(sub.dateText);
  const stripCells = [];
  /* v14: the date cell shows the formatted date only — the raw ISO
     value used to sit underneath it as the "sub" line. The weekday is
     the honest sub-line instead. */
  if (sub.dateText) stripCells.push({ label: gtT(ev, "dateLabel"), main: gtLatinDigits(dm.big || sub.dateText), sub: dm.sub });
  if (sub.timeText) stripCells.push({ label: gtT(ev, "timeLabel"), main: gtTime12h(sub.timeText) });
  if (sub.venue) stripCells.push({ label: gtT(ev, "venueLabel"), main: sub.venue, sub: sub.venueAddress || ev.city || "" });
  /* A function with no date, time or venue still gets its strip — with
     "Date to be announced" — so the card never shows only Salami. */
  if (!stripCells.length) stripCells.push({ label: gtT(ev, "dateLabel"), main: gtT(ev, "dateToBeSet") });
  const strip = `<div class="gt-strip" style="border-color:${esc(acc)}59;background:rgba(255,255,255,.22)">${stripCells.map((c, i) => `<div class="gt-strip-cell" style="${i > 0 ? "border-left:1px solid " + esc(acc) + "40" : ""}"><p class="gt-strip-label">${esc(c.label)}</p><p class="gt-strip-main" style="font-family:${font}">${esc(c.main)}</p>${c.sub ? `<p class="gt-strip-sub">${esc(c.sub)}</p>` : ""}</div>`).join("")}</div>`;
  const salami = (ev.salamiAmounts && ev.salamiAmounts.length) ? `<div class="gt-salami"><p class="gt-salami-label" style="color:${esc(acc)}">${esc(gtT(ev, gtIsWeddingEvent(ev) ? "salamiLabel" : "giftLabel"))}</p><div class="gt-salami-chips">${ev.salamiAmounts.map(n => `<span class="gt-salami-chip" style="border-color:${esc(acc)}66">${typeof money === "function" ? gtLatinDigits(money(n, ev.country)) : "PKR " + gtLatinDigits(n)}</span>`).join("")}</div><p class="gt-salami-note">${esc(gtT(ev, gtIsWeddingEvent(ev) ? "salamiNote" : "giftNote"))}</p></div>` : "";
  const portraits = (gtIsWeddingEvent(ev) && ev.host2 && ev.eventType !== "Corporate" && ev.groomPhotoUrl && ev.bridePhotoUrl) ?
    `<div class="gt-portraits"><span class="gt-portrait"><img src="${esc(ev.groomPhotoUrl)}" alt="${esc(gtT(ev, "groomLabel"))}"><em>${esc(gtT(ev, "groomLabel"))}</em></span><span class="gt-portrait-heart" style="color:${esc(acc)}">♥</span><span class="gt-portrait"><img src="${esc(ev.bridePhotoUrl)}" alt="${esc(gtT(ev, "brideLabel"))}"><em>${esc(gtT(ev, "brideLabel"))}</em></span></div>` : "";
  /* The card's blocks, in the host's own order (sub.cardSections) —
     drag to rearrange in the Card tab or the Design step. */
  const sectionHTML = {
    ornament: gtOrnamentHTML(acc, motif),
    monogram: (th.mono === false) ? "" : gtMonogramHTML(gtDisplayName(ev, "host1"), gtDisplayName(ev, "host2"), acc, font),
    label: `<p class="gt-fn-label" style="color:${esc(acc)}">${esc(gtFnName(ev, sub.name))}</p>`,
    greeting: `<p class="gt-greeting">${esc(greeting)}</p>`,
    hosts: `<h3 class="gt-hosts" style="font-family:${font}">${esc(hosts)}</h3>`,
    divider: gtDiamondDividerHTML(acc),
    strip,
    salami,
    imprint: `<p class="gt-imprint"><span style="color:${esc(acc)}">❀</span> ${esc(th.name || sub.name)} • ${esc(ev.city || "")} <span style="color:${esc(acc)}">❀</span></p>`,
    portraits,
  };
  const words = gtCardSectionOrder(sub).map(id => sectionHTML[id] || "").join("");
  const inner = layout === "split"
    ? `<div class="gt-card-split"><img class="gt-card-photo" src="${esc(img)}" alt=""><div class="gt-card-words">${words}</div></div>`
    : layout === "side"
    ? `<div class="gt-card-split"><div class="gt-card-words">${words}</div><img class="gt-card-photo" src="${esc(img)}" alt=""></div>`
    : layout === "poster"
    ? `<img class="gt-card-bgimg" src="${esc(img)}" alt=""><div class="gt-card-shade"></div><div class="gt-card-words gt-on-photo">${words}</div>`
    : layout === "arch"
    ? `<div class="gt-card-words"><div class="gt-arch-photo"><img src="${esc(img)}" alt=""></div>${words}</div>`
    : layout === "banner"
    ? `<div class="gt-card-words">${words}</div><img class="gt-card-bannerimg" src="${esc(img)}" alt="">`
    : `<div class="gt-card-words">${words}</div>`; /* classic, frame, minimal */
  const dark = layout === "poster";
  const rtl = gtIsRtl(ev);
  return `<article class="gt-card gt-layout-${esc(layout)} gt-family-${esc(th.family || "classic")} gt-lang-${esc(lang)}" dir="${rtl ? "rtl" : "ltr"}" lang="${esc(lang)}" style="background:${esc(bg)};color:${dark ? "#FFF8EE" : esc(ink)}" aria-label="Invitation card — ${esc(gtFnName(ev, sub.name))}">
    ${gtBgAnimHTML(th.bgAnim || "", acc)}
    ${gtPatternHTML(acc, th.bgTreat)}
    <div class="gt-card-inner">${inner}</div>
    ${gtPremiumFrameHTML(acc, dark, th)}
  </article>`;
}

/* ---------------- premium story slides (Card tab + public invite) --------
   The story skeleton, in the picked style's palette (or each function's
   own design when no style is picked): hero → you're invited → one slide
   per function (own theme, own venue block, Maps link, invite code) →
   Save the Date with the countdown → thank-you. Every slide carries the
   monogram, the gold dividers and the animated background layer. */
function gtStorySlidesHTML(ev){
  const styleDef = gtEventStyle(ev);
  const subs = (ev.subEvents || []).filter(s => s.enabled !== false);
  if (!subs.length) return "";
  const firstTheme = gtThemeForSub(ev, subs[0]) || {};
  const pal = styleDef ? { bg: styleDef.bg, ink: styleDef.ink, accent: styleDef.accent, motif: styleDef.motif, bgAnim: styleDef.bgAnim } : null;
  const lang = gtCardLang(ev);
  const rtl = gtIsRtl(ev);
  const dirAttr = `dir="${rtl ? "rtl" : "ltr"}" lang="${esc(lang)}"`;
  const font = gtFontStack(firstTheme.font || "display", lang);
  const hosts = gtHosts(ev);
  const firstDateText = (typeof firstDate === "function") ? firstDate(ev) : "";
  const cd = (typeof countdownParts === "function") ? countdownParts(firstDateText) : null;
  const heroBg = pal ? pal.bg : (firstTheme.bg || "#fdf6f0");
  const heroInk = pal ? pal.ink : (firstTheme.ink || "#111111");
  const heroAcc = pal ? pal.accent : (firstTheme.accent || "#7F1D2E");
  const heroAnim = pal ? pal.bgAnim : (firstTheme.bgAnim || "");
  const heroImg = gtPickPhoto(ev, subs[0], firstTheme);
  let out = `<section class="gt-slide gt-slide-hero" ${dirAttr} style="background:${esc(heroBg)};color:${esc(heroInk)}">
    ${gtBgAnimHTML(heroAnim, heroAcc)}${gtPatternHTML(heroAcc)}
    <div class="gt-slide-in">
    ${heroImg ? `<div class="gt-hero-photo"><img src="${esc(heroImg)}" alt="The celebration"></div>` : ""}
    <p class="gt-kicker" style="color:${esc(heroAcc)}">${esc(gtT(ev, "invitedBy"))}</p>
    <h2 class="gt-hero-names gt-name-reveal" style="font-family:${font}">${esc(hosts)}</h2>
    ${gtDiamondDividerHTML(heroAcc)}
    <p class="gt-hero-date">${esc(gtLatinDigits(fmtDate(firstDateText)) || gtT(ev, "saveTheDate"))}</p>
    <p class="gt-hero-city">${esc(ev.city || "")} • ${esc(subs.map(s => gtFnName(ev, s.name)).join(" • "))}</p>
    </div>${gtPremiumFrameHTML(heroAcc, false)}</section>`;
  out += `<section class="gt-slide" ${dirAttr} style="background:${esc(heroBg)};color:${esc(heroInk)}">
    ${gtBgAnimHTML(heroAnim, heroAcc)}
    <div class="gt-slide-in">
    ${gtMonogramHTML(gtDisplayName(ev, "host1"), gtDisplayName(ev, "host2"), heroAcc, font)}
    <p class="gt-slide-title" style="font-family:${font}">${esc(gtT(ev, "youreInvited"))}</p>
    <p class="gt-greeting">${esc(subs[0].greeting || gtInviteLine(ev.religion, subs[0].name, lang))}</p>
    ${gtDiamondDividerHTML(heroAcc)}
    <p class="gt-hero-names" style="font-family:${font};font-size:26px">${esc(hosts)}</p>
    </div>${gtPremiumFrameHTML(heroAcc, false)}</section>`;
  subs.forEach((s, si) => {
    const th = gtThemeForSub(ev, s) || {};
    const bg = pal ? pal.bg : (th.bg || s.cardBg || "#fdf6f0");
    const ink = pal ? pal.ink : (th.ink || s.cardInk || "#111111");
    const acc = pal ? pal.accent : (th.accent || s.cardAccent || "#7F1D2E");
    const bgAnim = pal ? pal.bgAnim : (th.bgAnim || "");
    const motif = pal ? pal.motif : (th.motif || "flowers");
    const f = gtFontStack(th.font || "display", lang);
    const dm = gtDayMonth(s.dateText);
    const maps = s.venueAddress ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.venueAddress + (s.venue ? ", " + s.venue : "")) : (s.venueLat ? "https://www.google.com/maps?q=" + s.venueLat + "," + s.venueLng : "");
    const img = gtPickPhoto(ev, s, th);
    const dressAvatar = gtDressAvatar(s.name);
    out += `<section class="gt-slide" ${dirAttr} style="background:${esc(bg)};color:${esc(ink)}">
    ${gtBgAnimHTML(bgAnim, acc)}${gtPatternHTML(acc)}
    <div class="gt-slide-in">
    ${gtOrnamentHTML(acc, motif)}
    <p class="gt-fn-label" style="color:${esc(acc)}">${esc(gtFnName(ev, s.name))}</p>
    ${img ? `<img class="gt-slide-photo" src="${esc(img)}" alt="${esc(gtFnName(ev, s.name))}">` : ""}
    <p class="gt-big-date" style="font-family:${f}">${esc(gtLatinDigits(dm.big || s.dateText) || gtT(ev, "dateToBeSet"))}</p>
    ${s.timeText ? `<p class="gt-slide-time">${esc(gtTime12h(s.timeText))}</p>` : ""}
    ${s.greeting ? `<p class="gt-greeting"><i>“${esc(s.greeting)}”</i></p>` : ""}
    ${s.dressCode ? `<p class="gt-dress"><span class="gt-dress-label">${esc(gtT(ev, "dressCode"))}:</span> ${dressAvatar ? `<img class="gt-dress-avatar" src="${esc(dressAvatar)}" alt="">` : ""}<span>${esc(s.dressCode)}</span></p>` : ""}
    <div class="gt-venue"><b>${esc(s.venue || gtT(ev, "venueToBeSet"))}</b><br><span class="muted small">${esc(s.venueAddress || "")}</span>${maps ? `<br><a href="${esc(maps)}" target="_blank" rel="noopener">${esc(gtT(ev, "directions"))} ↗</a>` : ""}${maps && typeof GTQR !== "undefined" ? `<div class="story-qr">${(() => { try { return GTQR.svg(maps, { size: 120 }); } catch (e) { return ""; } })()}</div>` : ""}</div>
    ${si === 0 && ev.inviteCode ? `<p class="gt-invite-code">${esc(gtT(ev, "inviteCodeLabel"))}: <b>${esc(ev.inviteCode)}</b></p>` : ""}
    </div>${gtPremiumFrameHTML(acc, false)}</section>`;
  });
  if (cd) out += `<section class="gt-slide" ${dirAttr} style="background:${esc(heroBg)};color:${esc(heroInk)}">
    ${gtBgAnimHTML(heroAnim, heroAcc)}
    <div class="gt-slide-in">
    <p class="gt-kicker" style="color:${esc(heroAcc)}">${esc(gtT(ev, "saveTheDate"))}</p>
    <p class="gt-big-day" style="font-family:${font}"><span data-gt-cd="d">${cd.days}</span></p>
    <p class="gt-big-day-label">${esc(gtT(ev, "daysToGo"))}</p>
    ${gtDiamondDividerHTML(heroAcc)}
    <div class="countdown"><div><b data-gt-cd="d">${cd.days}</b>${esc(gtT(ev, "days"))}</div><div><b data-gt-cd="h">${cd.hrs}</b>${esc(gtT(ev, "hours"))}</div><div><b data-gt-cd="m">${cd.min}</b>${esc(gtT(ev, "mins"))}</div></div>
    <p class="gt-hero-date">${esc(gtLatinDigits(fmtDate(firstDateText)) || "")}</p>
    </div>${gtPremiumFrameHTML(heroAcc, false)}</section>`;
  const thanks = ev.religion === "muslim" ? gtT(ev, "thanksMuslim") : gtT(ev, "thanksOther");
  out += `<section class="gt-slide" ${dirAttr} style="background:${esc(heroBg)};color:${esc(heroInk)}">
    ${gtBgAnimHTML(heroAnim, heroAcc)}
    <div class="gt-slide-in">
    ${heroImg ? `<div class="gt-arch-photo"><img src="${esc(heroImg)}" alt="Thank you"></div>` : ""}
    ${gtMonogramHTML(gtDisplayName(ev, "host1"), gtDisplayName(ev, "host2"), heroAcc, font)}
    <p class="gt-thanks" style="font-family:${gtFontStack("script", lang)}">${esc(thanks)}</p>
    <p class="gt-imprint">${esc(hosts)}</p>
    </div>${gtPremiumFrameHTML(heroAcc, false)}</section>`;
  return out;
}

/* ---------------- story player (full-screen, swipe-up) --------------------
   The Pinterest-video feel: a cover with the style's own animated
   opening (envelope flap + wax seal, parting curtains, doors, arch,
   garden petals, phone frame, mandala bloom, palace lanterns), then
   TAP TO OPEN, then swipe-up slides where every element animates in
   stages as the slide arrives (seal → monogram → names → gold divider
   → details). Motion is elegant and slow enough for elders to follow;
   nothing flashes or spins fast. */
function gtStoryCoverHTML(ev, styleDef, theme){
  const lang = gtCardLang(ev);
  const rtl = gtIsRtl(ev);
  const font = gtFontStack((theme && theme.font) || "display", lang);
  const hosts = gtCardNames(ev);
  const coverImg = ev.couplePhotoUrl || gtPickPhoto(ev, (ev.subEvents || [])[0] || {}, theme);
  const initials = gtInitials(gtDisplayName(ev, "host1"), gtDisplayName(ev, "host2"));
  /* v14: the wax-seal monogram always uses a deep-maroon gradient — it
     used to start from the theme accent, so on pale themes the white
     initials sat on pale pink and were unreadable. The theme accent
     still shows in the names, divider and button. */
  if (!styleDef) {
    const acc = (theme && theme.accent) || "#C9A227";
    /* v18: when the event's design itself carries an opening (the
       Burgundy Envelope Reveal), the cover opens like that envelope —
       flap + wax seal — even with no story style picked. */
    const envFlap = (theme && theme.opening === "envelope") ? `<div class="gt-env-flap" style="background:linear-gradient(180deg, ${esc(acc)}, #7F1D2E)" aria-hidden="true"></div>` : "";
    return `<div class="gt-cover-inner gt-cover-plain" dir="${rtl ? "rtl" : "ltr"}" lang="${esc(lang)}">
      ${envFlap}<span class="gt-seal gt-seal-anim" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span>
      ${coverImg ? `<img class="gt-cover-archimg gt-rise" src="${esc(coverImg)}" alt="The couple">` : ""}
      <p class="gt-cover-names gt-name-reveal" style="font-family:${gtFontStack("script", lang)}">${esc(hosts)}</p>
      ${gtDiamondDividerHTML(acc)}
      <p class="gt-cover-sub">${esc(gtT(ev, "celebrateWithUs"))}</p>
      <span class="gt-tap-open gt-pop" style="background:linear-gradient(135deg,${esc(acc)},#7F1D2E)">✉&nbsp; ${esc(gtT(ev, "tapToOpen"))}</span>
      <p class="gt-cover-note">${esc(gtT(ev, "verticalStory"))}</p>
    </div>`;
  }
  const acc = styleDef.accent, ink = styleDef.ink;
  const opening = styleDef.opening;
  let openVisual = "";
  if (opening === "envelope") openVisual = `<div class="gt-env-flap" style="background:linear-gradient(180deg, ${esc(acc)}, #7F1D2E)" aria-hidden="true"></div><span class="gt-seal gt-seal-anim" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span>`;
  else if (opening === "curtain") openVisual = `<div class="gt-curtain-l" aria-hidden="true"></div><div class="gt-curtain-r" aria-hidden="true"></div><span class="gt-seal gt-seal-anim" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span>`;
  else if (opening === "door") openVisual = `<div class="gt-door-line" style="background:${esc(acc)}" aria-hidden="true"></div><span class="gt-door-knob gt-knob-l" style="background:${esc(acc)}" aria-hidden="true"></span><span class="gt-door-knob gt-knob-r" style="background:${esc(acc)}" aria-hidden="true"></span><span class="gt-seal gt-seal-anim" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span>`;
  else if (opening === "arch" || opening === "garden" || opening === "photo") openVisual = `${coverImg ? `<img class="gt-cover-archimg gt-rise" src="${esc(coverImg)}" alt="The couple">` : ""}<span class="gt-seal gt-seal-anim" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span>`;
  else if (opening === "phone") openVisual = `<div class="gt-phone-frame" style="border-color:${esc(acc)}"><span class="gt-seal gt-seal-anim" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span></div>`;
  else if (opening === "seal") openVisual = `<span class="gt-seal gt-seal-anim gt-seal-big" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span>`;
  else openVisual = `<span class="gt-seal gt-seal-anim" style="background:radial-gradient(circle at 35% 30%, #8a2438, #4a0a1c 70%)">${esc(initials)}</span>`;
  const mandala = styleDef.id === "gold-mandala-bloom" ? `<div class="gt-cover-mandala" aria-hidden="true">✿</div>` : "";
  const lanterns = styleDef.id === "palace-lanterns" ? `<div class="gt-lanterns" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>` : "";
  return `<div class="gt-cover-inner" dir="${rtl ? "rtl" : "ltr"}" lang="${esc(lang)}" style="background:${esc(styleDef.bg)};color:${esc(ink)};border-color:${esc(acc)}">
    ${gtBgAnimHTML(styleDef.bgAnim, acc)}${mandala}${lanterns}${openVisual}
    <p class="gt-cover-initials gt-rise" style="color:${esc(ink)}">${esc(initials)}</p>
    <p class="gt-cover-names gt-name-reveal" style="font-family:${gtFontStack("script", lang)};color:${esc(ink)}">${esc(hosts)}</p>
    ${gtDiamondDividerHTML(acc)}
    <p class="gt-cover-sub" style="color:${esc(ink)}">${esc(gtT(ev, "celebrateWithUs"))}</p>
    <span class="gt-tap-open gt-pop" style="background:linear-gradient(135deg,${esc(acc)},#7F1D2E)">✉&nbsp; ${esc(gtT(ev, "tapToOpen"))}</span>
    <p class="gt-cover-note" style="color:${esc(ink)}">${esc(styleDef.name)} — ${esc(gtT(ev, "verticalStory"))}</p>
  </div>`;
}
/* Build the player's slides from the same premium sections, but with
   staged entrance: every child with .gt-st animates in sequence when its
   slide scrolls into view (IntersectionObserver adds .gt-in). */
function gtPlayerSlidesHTML(ev){
  return gtStorySlidesHTML(ev);
}
function gtOpenStoryPlayer(ev){
  gtCloseStoryPlayer();
  const styleDef = gtEventStyle(ev);
  const subs = (ev.subEvents || []).filter(s => s.enabled !== false);
  const firstTheme = gtThemeForSub(ev, subs[0] || {}) || {};
  const slides = gtPlayerSlidesHTML(ev);
  const count = (slides.match(/<section/g) || []).length;
  const acc = styleDef ? styleDef.accent : ((firstTheme.accent) || "#C9A227");
  const overlay = document.createElement("div");
  overlay.id = "gt-story-player";
  overlay.innerHTML = `
  <div class="gt-player-frame">
  <div class="gt-player-cover" id="gt-player-cover">${gtStoryCoverHTML(ev, styleDef, firstTheme)}
    <button type="button" class="gt-player-close" id="gt-player-close" aria-label="Close story">✕</button>
  </div>
  <div class="gt-player-body" id="gt-player-body" hidden>
    <div class="gt-progress"><div class="gt-progress-fill" id="gt-progress-fill" style="background:linear-gradient(90deg, ${esc(acc)}, #E9CD8A)"></div></div>
    <button type="button" class="gt-player-close" id="gt-player-close2" aria-label="Close story">✕</button>
    <button type="button" class="gt-music-btn" id="gt-music-btn" aria-label="Play or pause music">♪ <span id="gt-music-label">${esc((ev.musicTitle || "Music"))}</span></button>
    <div class="gt-player-scroll" id="gt-player-scroll">${slides}
      <section class="gt-slide gt-slide-rsvp" style="background:${esc(styleDef ? styleDef.bg : (firstTheme.bg || "#fdf6f0"))};color:${esc(styleDef ? styleDef.ink : (firstTheme.ink || "#111"))}">
        <div class="gt-slide-in">
        <p class="gt-rsvp-big gt-name-reveal" style="font-family:${gtFontStack("display", gtCardLang(ev))}">${esc(gtT(ev, "rsvp"))}</p>
        ${gtDiamondDividerHTML(acc)}
        <p class="gt-greeting">${esc(gtT(ev, "rsvpLine"))}</p>
        <button type="button" class="btn gold gt-rsvp-go" id="gt-rsvp-go">${esc(gtT(ev, "rsvpGo"))}</button>
        <p class="gt-cover-note">${esc(gtT(ev, "guestsNoApp"))}</p>
        </div>${gtPremiumFrameHTML(acc, false)}
      </section>
    </div>
    <div class="gt-player-dots" id="gt-player-dots">${Array.from({ length: count + 1 }, (_, i) => `<button type="button" data-i="${i}" aria-label="Go to section ${i + 1}"></button>`).join("")}</div>
    <div class="gt-player-nav"><button type="button" class="gt-nav-btn" id="gt-prev">▲ ${esc(gtT(ev, "prev").replace(/[‹›]/g, "").trim())}</button><button type="button" class="gt-nav-btn" id="gt-next">${esc(gtT(ev, "next").replace(/[‹›]/g, "").trim())} ▼</button></div>
  </div>
  </div>`;
  document.body.appendChild(overlay);
  overlay.setAttribute("dir", gtIsRtl(ev) ? "rtl" : "ltr");
  overlay.setAttribute("lang", gtCardLang(ev));
  document.body.style.overflow = "hidden";
  /* The player owns every gesture: swiping/wheeling/dragging over it moves
     the SLIDE, never the page behind it. The page is scroll-locked while
     the player is open (both <body> and <html> — desktop Chrome scrolls
     the document element), and the handlers below swallow wheel/touch
     events so they never reach the page. */
  const htmlEl = document.documentElement;
  const prevHtmlOverflow = htmlEl ? htmlEl.style.overflow : "";
  if (htmlEl) htmlEl.style.overflow = "hidden";
  overlay._gtRestoreScroll = () => {
    document.body.style.overflow = "";
    if (htmlEl) htmlEl.style.overflow = prevHtmlOverflow;
  };
  let gtNavLockUntil = 0;
  const gtStep = (dir) => {
    const now = Date.now();
    if (now < gtNavLockUntil) return;
    gtNavLockUntil = now + 650;
    goTo(overlay._gtIndex() + dir);
  };
  /* Mouse wheel (desktop Chrome): wheel over the player advances slides. */
  overlay.addEventListener("wheel", (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.deltaY === 0 || body.hidden) return;
    gtStep(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
  /* Keyboard (desktop): Up / Down arrows move slides, Escape closes.
     No horizontal keys — navigation is vertical only, like the swipe. */
  const gtKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!body.hidden) gtStep(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (!body.hidden) gtStep(-1); }
    else if (e.key === "Escape") { gtCloseStoryPlayer(); }
  };
  document.addEventListener("keydown", gtKey);
  overlay._gtKey = gtKey;
  /* Touch swipe (phone): a vertical swipe moves the slide; the move is
     swallowed so the page behind never scrolls. */
  let tsX = 0, tsY = 0, tsTracking = false;
  overlay.addEventListener("touchstart", (e) => {
    const t = e.touches && e.touches[0];
    if (!t) return;
    tsX = t.clientX; tsY = t.clientY; tsTracking = true;
  }, { passive: true });
  overlay.addEventListener("touchmove", (e) => {
    if (tsTracking) { e.preventDefault(); e.stopPropagation(); }
  }, { passive: false });
  overlay.addEventListener("touchend", (e) => {
    if (!tsTracking) return;
    tsTracking = false;
    const t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - tsX, dy = t.clientY - tsY;
    if (Math.abs(dy) > 55 && Math.abs(dy) > Math.abs(dx)) {
      if (!body.hidden) gtStep(dy < 0 ? 1 : -1);
      else if (dy < 0) cover.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  }, { passive: true });
  /* Mouse drag (desktop Chrome): drag up = next slide, drag down = previous. */
  let mdX = 0, mdY = 0, mdDown = false;
  overlay.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    mdX = e.clientX; mdY = e.clientY; mdDown = true;
  });
  overlay.addEventListener("mouseup", (e) => {
    if (!mdDown) return;
    mdDown = false;
    const dx = e.clientX - mdX, dy = e.clientY - mdY;
    if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) {
      if (!body.hidden) gtStep(dy < 0 ? 1 : -1);
      else if (dy < 0) cover.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });
  const cover = overlay.querySelector("#gt-player-cover");
  const body = overlay.querySelector("#gt-player-body");
  const scroll = overlay.querySelector("#gt-player-scroll");
  const fill = overlay.querySelector("#gt-progress-fill");
  const dots = Array.from(overlay.querySelectorAll("#gt-player-dots button"));
  const total = count + 1;
  const sections = Array.from(scroll.querySelectorAll("section.gt-slide"));
  /* Staged entrances: add .gt-st to the direct content children of each
     slide, with a small delay cascade, so the slide animates in stages. */
  sections.forEach(sec => {
    const inner = sec.querySelector(".gt-slide-in");
    if (!inner) return;
    Array.from(inner.children).forEach((ch, i) => {
      if (ch.classList.contains("gt-bg-anim") || ch.classList.contains("gt-pattern") || ch.classList.contains("gt-frame")) return;
      ch.classList.add("gt-st");
      ch.style.setProperty("--d", (0.05 + i * 0.08) + "s");
    });
  });
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const sec = en.target;
      if (en.isIntersecting) {
        sec.classList.add("gt-in");
        const i = sections.indexOf(sec);
        const progress = total > 1 ? (i / (total - 1)) * 100 : 0;
        if (fill) fill.style.width = progress + "%";
        dots.forEach((d, di) => d.classList.toggle("on", di === i));
      } else {
        sec.classList.remove("gt-in");
      }
    });
  }, { root: scroll, threshold: 0.3 });
  sections.forEach(s => io.observe(s));
  overlay._gtIO = io;
  const goTo = (i) => {
    const el = sections[Math.max(0, Math.min(total - 1, i))];
    if (el) scroll.scrollTo({ top: el.offsetTop, behavior: "smooth" });
  };
  overlay._gtGoTo = goTo;
  overlay._gtIndex = () => {
    let best = 0, bd = 1e9;
    sections.forEach((s, i) => { const d = Math.abs(s.offsetTop - scroll.scrollTop); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  dots.forEach(d => d.addEventListener("click", () => goTo(+d.dataset.i)));
  overlay.querySelector("#gt-prev").addEventListener("click", () => goTo(overlay._gtIndex() - 1));
  overlay.querySelector("#gt-next").addEventListener("click", () => goTo(overlay._gtIndex() + 1));
  /* Music: the toggle shows the song name and pauses/plays it; the cover
     tap (a user gesture) starts the event's song, and closing stops it. */
  const musicBtn = overlay.querySelector("#gt-music-btn");
  const musicLabel = overlay.querySelector("#gt-music-label");
  const syncMusicBtn = () => {
    if (!musicBtn || !musicLabel) return;
    const t = GT_MUSIC.track || gtMusicTrackFor(ev);
    musicLabel.textContent = GT_MUSIC.playing ? ("Playing: " + (t ? (t.title + (t.artist ? " — " + t.artist : "")) : "Music")) : (t ? (t.title + (t.artist ? " — " + t.artist : "")) : "Music");
    musicBtn.classList.toggle("on", GT_MUSIC.playing);
  };
  GT_MUSIC.onChange = syncMusicBtn;
  syncMusicBtn();
  if (musicBtn) musicBtn.addEventListener("click", (e) => { e.stopPropagation(); gtToggleMusic(ev); });
  const closeAll = () => gtCloseStoryPlayer();
  overlay.querySelector("#gt-player-close").addEventListener("click", closeAll);
  overlay.querySelector("#gt-player-close2").addEventListener("click", closeAll);
  overlay.querySelector("#gt-rsvp-go").addEventListener("click", () => {
    gtCloseStoryPlayer();
    const f = document.getElementById("rsvp-form");
    if (f) setTimeout(() => f.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  });
  cover.addEventListener("click", (e) => {
    if (e.target.closest("#gt-player-close")) return;
    /* v14: unhide the slides FIRST, so the first slide is already
       behind the fading cover — the tap used to leave a blank white
       frame for the whole 650ms fade. */
    body.hidden = false;
    if (typeof goTo === "function") goTo(0);
    cover.classList.add("gt-cover-opened");
    gtStartMusicFor(ev);
    setTimeout(() => { cover.hidden = true; }, 650);
  });
  /* Live ticking countdown inside the player (updates every 30s). */
  const cdEls = overlay.querySelectorAll("[data-gt-cd]");
  const tick = () => {
    if (typeof countdownParts !== "function" || typeof firstDate !== "function") return;
    const cd = countdownParts(firstDate(ev));
    if (!cd) return;
    cdEls.forEach(el => {
      const k = el.dataset.gtCd;
      el.textContent = k === "d" ? cd.days : k === "h" ? cd.hrs : cd.min;
    });
  };
  overlay._gtTick = setInterval(tick, 30000);
}
function gtCloseStoryPlayer(){
  const old = document.getElementById("gt-story-player");
  if (old) {
    if (old._gtIO) old._gtIO.disconnect();
    if (old._gtTick) clearInterval(old._gtTick);
    if (old._gtKey && typeof document.removeEventListener === "function") document.removeEventListener("keydown", old._gtKey);
    if (old._gtRestoreScroll) old._gtRestoreScroll();
    old.remove();
  }
  document.body.style.overflow = "";
  gtStopMusic();
  GT_MUSIC.onChange = null;
}

/* ---------------- story style picker (host) ---------------- */
function gtOpeningGlyph(opening){
  return { envelope: "✉", curtain: "❧", door: "⌂", arch: "⌒", garden: "❀", photo: "▣", phone: "▯", seal: "✦", none: "✦" }[opening] || "✦";
}
function gtStoryStylePickerHTML(ev){
  const styles = gtStoryStylesFor(ev.religion, ev.eventType);
  const current = gtEventStyle(ev);
  const curId = current ? current.id : "";
  return `<div class="card gt-style-picker"><h3 style="margin-top:0">Story style <span class="pill gold">Pinterest styles</span></h3>
  <p class="muted small">Pick how your story opens and moves — ${styles.length} styles made for this event. The story re-skins itself in the style's colours, opening and motion.</p>
  <div class="gt-style-grid">${styles.map(s => `
    <button type="button" class="gt-style-card${s.id === curId ? " on" : ""}" data-style="${esc(s.id)}">
      <span class="gt-style-swatch" style="background:${esc(s.bg)}"><span class="gt-style-seal" style="background:${esc(s.accent)}">${esc(gtOpeningGlyph(s.opening))}</span></span>
      <b>${esc(s.name)}</b><span class="muted small">${esc(s.opening === "none" ? "Slides" : s.opening)} opening</span>
    </button>`).join("")}</div>
  <p class="small muted" id="gt-style-note">${curId ? "Current style: <b>" + esc(current.name) + "</b> — open the story to see it move." : "No style picked yet — the story runs in your card design's own theme."}</p></div>`;
}
function gtBindStoryStylePicker(ev){
  document.querySelectorAll(".gt-style-card").forEach(b => b.addEventListener("click", async () => {
    const id = b.dataset.style;
    const cur = gtParseStorySettings(ev);
    const next = Object.assign({}, cur, { style: id });
    const d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { storySettings: next });
    if (d && d.ok) {
      ev.storySettings = JSON.stringify(next);
      document.querySelectorAll(".gt-style-card").forEach(x => x.classList.toggle("on", x === b));
      const note = document.getElementById("gt-style-note");
      const s = gtStoryStyleById(id);
      if (note) note.innerHTML = "Current style: <b>" + esc(s ? s.name : id) + "</b> — open the story to see it move.";
      if (typeof toast === "function") toast("Story style saved.");
    } else if (typeof toast === "function") toast((d && d.error) || "Could not save the style.");
  }));
}
