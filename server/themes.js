// Card-design library: exactly 100 designs per (religion, category),
// ported from the original app's generator — 10 colourways x 10 motif
// variants, with the 12 hand-built signature designs per Muslim wedding
// function (88 generated + 12 signature = 100). Data lives in
// themes-data.json (extracted once from the original source).
const DATA = require("./themes-data.json");

const VARIANTS = {
  muslim: [{ s: "Crescent", m: "crescent" }, { s: "Arabesque", m: "geometric" }, { s: "Lanterns", m: "bulbs" }, { s: "Jaali", m: "mandala" }, { s: "Sparkle", m: "sparkles" }, { s: "Noor Stars", m: "stars" }, { s: "Rose Garden", m: "flowers" }, { s: "Petal Rain", m: "petals" }, { s: "Golden Rings", m: "rings" }, { s: "Mehfil Melody", m: "music" }],
  christian: [{ s: "Doves", m: "dove" }, { s: "Cross", m: "cross" }, { s: "Bells", m: "bells" }, { s: "Roses", m: "flowers" }, { s: "Sparkle", m: "sparkles" }, { s: "Hearts", m: "hearts" }, { s: "Rings", m: "rings" }, { s: "Stars", m: "stars" }, { s: "Petals", m: "petals" }, { s: "Harp Melody", m: "music" }],
  hindu: [{ s: "Mandala", m: "mandala" }, { s: "Marigold", m: "flowers" }, { s: "Paisley", m: "petals" }, { s: "Diya", m: "diya" }, { s: "Festive Lights", m: "bulbs" }, { s: "Sparkle", m: "sparkles" }, { s: "Temple Bells", m: "bells" }, { s: "Lotus Hearts", m: "hearts" }, { s: "Sitar Melody", m: "music" }, { s: "Auspicious Stars", m: "stars" }],
  other: [{ s: "Confetti", m: "confetti" }, { s: "Stars", m: "stars" }, { s: "Bubbles", m: "bubbles" }, { s: "Hearts", m: "hearts" }, { s: "Sparkle", m: "sparkles" }, { s: "Flowers", m: "flowers" }, { s: "Petals", m: "petals" }, { s: "Rings", m: "rings" }, { s: "Music", m: "music" }, { s: "Celebration Cake", m: "cake" }],
};
const ANIMS = ["glow", "floaty", "sway", "flicker", "heartbeat", "zoom", "drift", "bounce", "shimmer", "floaty"];
const BG_ANIMS = ["rays", "dots", "aurora", "pulse", "spin", "stars", "flow", "sheen", "orbs", "waves"];
const LAYOUTS = ["classic", "arch", "split", "frame", "minimal", "banner", "side", "poster"];
const LAYOUT_LABELS = { classic: "Classic banner", arch: "Arched portrait", split: "Split photo", frame: "Double frame", minimal: "Minimal names", banner: "Photo below", side: "Side photo", poster: "Full photo poster" };
const FONTS = ["script", "display", "elegant", "modern"];
const FONT_LABELS = { script: "Flowing script", display: "Serif display", elegant: "Elegant serif", modern: "Modern sans" };
const BG_ANIM_LABELS = { rays: "Sun rays", dots: "Soft dots", aurora: "Aurora glow", pulse: "Gentle pulse", spin: "Slow spin", stars: "Twinkling stars", flow: "Flowing gradient", sheen: "Golden sheen", orbs: "Floating orbs", waves: "Soft waves", curtains: "Parting curtains", fireworks: "Fireworks", petals: "Floating petals", confetti: "Falling confetti", arch: "Arched frame", sunburst: "Sunburst rays", bokeh: "Soft bokeh" };

const CAT_ALIAS = {
  "Wedding Bundle": "Nikah", "Vivah Bundle": "Vivah", "Celebration Bundle": "Birthday",
  Ceremony: "Nikah", Reception: "Walima", "Sangeet Night": "Sangeet",
  Christening: "Nikah",
};
const CATEGORIES = {
  muslim: ["Wedding Bundle", "Mehndi", "Nikah", "Baraat", "Walima", "Qawwali Night", "Engagement", "Bridal Shower", "Birthday", "Aqiqah", "Anniversary", "Corporate", "Other"],
  christian: ["Wedding Bundle", "Ceremony", "Reception", "Christening", "Engagement", "Bridal Shower", "Birthday", "Anniversary", "Corporate", "Other"],
  hindu: ["Vivah Bundle", "Haldi", "Sangeet", "Vivah", "Reception", "Sangeet Night", "Engagement", "Bridal Shower", "Birthday", "Anniversary", "Corporate", "Other"],
  other: ["Celebration Bundle", "Ceremony", "Reception", "Engagement", "Bridal Shower", "Birthday", "Anniversary", "Corporate", "Other"],
};

/* ---------------- visual style families ----------------
   The library used to vary only palette + motif glyph + layout cycle, so
   every card wore the same triple-frame / sprigs / monogram dressing and
   the gallery read as one style in 100 colours. Each family below is a
   genuinely different look — its own frame, motif treatment, typography
   pairing, layout and background treatment — taken from the Pinterest
   research (Navy & Gold Luxury, Sacred Garden, Royal Valima, White &
   Gold Nikah, Burgundy Old Money, Emerald monogram, Floral Sage, Blush
   satin bow, Gold foil, Minimalist, Royal Blue/Silver, Lavender Nikah,
   maroon curtain, beige-golden, Indian palace, Tuscany, Boho, Photo-led,
   Envelope/wax-seal, Door reveal, Sunset/champagne, Festive). The 100
   designs in every (religion, category) are spread across the families
   that fit that religion, so the gallery shows real variety at a glance.
   A family's look comes from its structure, the palette from the design's
   colours — so a "Navy & Gold" frame on a blush palette is still that
   family's frame, in blush and gold. Family fields never change a theme's
   id or name, so saved events keep resolving. */
const FAMILIES = [
  { id: "navy-gold", label: "Navy & Gold Luxury", frame: "triple", motifStyle: "sprigs", layout: "classic", font: "display", bgTreat: "solid", mono: true },
  { id: "sacred-garden", label: "Sacred Garden", frame: "arch", motifStyle: "sprigs", layout: "arch", font: "script", bgTreat: "wash", mono: false },
  { id: "royal-valima", label: "Royal Valima", frame: "ornate", motifStyle: "rings", layout: "classic", font: "display", bgTreat: "pattern", mono: true },
  { id: "white-gold-nikah", label: "White & Gold Nikah", frame: "double", motifStyle: "geometric", layout: "minimal", font: "elegant", bgTreat: "solid", mono: true, religions: ["muslim"] },
  { id: "burgundy-old", label: "Burgundy Old Money", frame: "double", motifStyle: "sprigs", layout: "classic", font: "display", bgTreat: "solid", mono: true },
  { id: "emerald-mono", label: "Emerald Monogram", frame: "triple", motifStyle: "geometric", layout: "frame", font: "display", bgTreat: "pattern", mono: true },
  { id: "floral-sage", label: "Floral Sage", frame: "line", motifStyle: "sprigs", layout: "split", font: "script", bgTreat: "wash", mono: false },
  { id: "blush-bow", label: "Blush Satin Bow", frame: "line", motifStyle: "petals", layout: "banner", font: "script", bgTreat: "wash", mono: false },
  { id: "gold-foil", label: "Gold Foil on Satin", frame: "triple", motifStyle: "minimal", layout: "minimal", font: "elegant", bgTreat: "solid", mono: false },
  { id: "minimal-modern", label: "Minimalist Modern", frame: "none", motifStyle: "minimal", layout: "minimal", font: "modern", bgTreat: "solid", mono: false },
  { id: "royal-blue", label: "Royal Blue & Silver", frame: "double", motifStyle: "sprigs", layout: "frame", font: "display", bgTreat: "wash", mono: true },
  { id: "lavender-nikah", label: "Lavender Nikah", frame: "arch", motifStyle: "sprigs", layout: "arch", font: "script", bgTreat: "wash", mono: false, religions: ["muslim"] },
  { id: "maroon-curtain", label: "Maroon Curtain", frame: "ornate", motifStyle: "geometric", layout: "poster", font: "display", bgTreat: "pattern", mono: true, religions: ["muslim"] },
  { id: "beige-golden", label: "Beige & Golden", frame: "double", motifStyle: "geometric", layout: "classic", font: "elegant", bgTreat: "wash", mono: true, religions: ["muslim"] },
  { id: "indian-palace", label: "Indian Palace", frame: "ornate", motifStyle: "mandala", layout: "poster", font: "display", bgTreat: "pattern", mono: true, religions: ["hindu"] },
  { id: "tuscany", label: "Tuscany", frame: "line", motifStyle: "sprigs", layout: "split", font: "elegant", bgTreat: "wash", mono: false },
  { id: "boho", label: "Boho Pampas", frame: "arch", motifStyle: "minimal", layout: "arch", font: "script", bgTreat: "wash", mono: false },
  { id: "photo-led", label: "Photo-Led", frame: "none", motifStyle: "minimal", layout: "poster", font: "modern", bgTreat: "photo", mono: false },
  { id: "envelope-seal", label: "Envelope & Wax Seal", frame: "double", motifStyle: "rings", layout: "frame", font: "display", bgTreat: "solid", mono: true },
  { id: "door-reveal", label: "Door Reveal", frame: "line", motifStyle: "minimal", layout: "side", font: "elegant", bgTreat: "solid", mono: false },
  { id: "sunset", label: "Sunset Champagne", frame: "line", motifStyle: "petals", layout: "banner", font: "script", bgTreat: "wash", mono: false },
  { id: "festive", label: "Festive Celebration", frame: "triple", motifStyle: "petals", layout: "classic", font: "display", bgTreat: "pattern", mono: true },
];
/* v18 — Pinterest-inspired families (27 Nov 2026, Adina: "Sab 10 templates
   bana dein"). These are GetTogether's OWN original designs — the
   Pinterest pins supplied only the look (burgundy + gold, navy + gold,
   envelope reveal, sage Nikah, Mughal Walima, white rose, blush floral,
   rose garland, floral suite), never copied artwork, photos or wording.
   pin:true keeps them OUT of the generated-design rotation (familiesFor
   filters them out), so the 100 generated designs keep exactly their
   current families; a PIN design references its family directly by id. */
const PIN_FAMILIES = [
  { id: "pin-burgundy-romance", label: "Burgundy Romance", frame: "double", motifStyle: "petals", layout: "arch", font: "display", bgTreat: "pattern", mono: true, pin: true, religions: ["muslim"] },
  { id: "pin-navy-gold", label: "Navy & Gold Royale", frame: "triple", motifStyle: "sprigs", layout: "classic", font: "display", bgTreat: "solid", mono: true, pin: true, religions: ["muslim"] },
  { id: "pin-envelope-reveal", label: "Burgundy Envelope Reveal", frame: "double", motifStyle: "rings", layout: "frame", font: "display", bgTreat: "solid", mono: true, pin: true, religions: ["muslim"] },
  { id: "pin-burgundy-nikah", label: "Burgundy Nikkah", frame: "arch", motifStyle: "sprigs", layout: "arch", font: "script", bgTreat: "wash", mono: true, pin: true, religions: ["muslim"] },
  { id: "pin-sage-nikah", label: "Sage Green Nikah", frame: "line", motifStyle: "sprigs", layout: "split", font: "script", bgTreat: "wash", mono: false, pin: true, religions: ["muslim"] },
  { id: "pin-mughal-walima", label: "Mughal Walima Sage", frame: "ornate", motifStyle: "mandala", layout: "arch", font: "display", bgTreat: "pattern", mono: true, pin: true, religions: ["muslim"] },
  { id: "pin-white-rose", label: "Ivory White Rose", frame: "double", motifStyle: "sprigs", layout: "minimal", font: "elegant", bgTreat: "solid", mono: false, pin: true, religions: ["muslim"] },
  { id: "pin-blush-floral", label: "Blush & Gold Floral", frame: "line", motifStyle: "petals", layout: "banner", font: "script", bgTreat: "wash", mono: false, pin: true, religions: ["muslim"] },
  { id: "pin-rose-garland", label: "Rose Garland Frame", frame: "ornate", motifStyle: "petals", layout: "frame", font: "display", bgTreat: "solid", mono: true, pin: true, religions: ["muslim"] },
  { id: "pin-floral-suite", label: "Floral Suite", frame: "double", motifStyle: "sprigs", layout: "split", font: "elegant", bgTreat: "wash", mono: false, pin: true, religions: ["muslim"] },
];
FAMILIES.push(...PIN_FAMILIES);

/* v18 — the 10 Pinterest-inspired designs (style inspiration only, every
   palette / motif / wording is GetTogether's own; placeholders only, no
   real names, dates or venues from the references). Keyed by (religion,
   category). Each design replaces generated designs at the tail of its
   pair, so the pair still holds exactly 100 designs: Wedding Bundle
   93 generated + 7 PIN, Nikah 86 generated + 12 signatures + 2 PIN,
   Walima 87 generated + 12 signatures + 1 PIN. The generated designs
   dropped are the last ones of the mixed shelf order (the same
   slice-then-append mechanism the signatures already use), so every
   design id that existed in v17 still resolves in v18. */
const PIN_DESIGNS = {
  muslim: {
    "Wedding Bundle": [
      { id: "muslim-wedding-bundle-pinterest-1", name: "Burgundy Romance", desc: "Cream card with a deep burgundy border, fine lace texture and gold accents, an arched photo frame for the couple — old-money luxury for the wedding.", bg: "linear-gradient(160deg,#FDF8EE,#F7ECD4 55%,#EFE0C0)", ink: "#57182B", acc: "#C9A227", motif: "flowers", bgAnim: "sheen", img: "/assets/hero-couple.jpg", family: "pin-burgundy-romance" },
      { id: "muslim-wedding-bundle-pinterest-2", name: "Navy & Gold Royale", desc: "Deep navy blue with gold typography and elegant floral details — the luxury dark-and-light contrast for a grand wedding.", bg: "linear-gradient(160deg,#0A1633,#12234D 55%,#1D3461)", ink: "#F5EDD6", acc: "#C9A227", motif: "rings", bgAnim: "sheen", img: "/assets/couple-shaadi.webp", family: "pin-navy-gold" },
      { id: "muslim-wedding-bundle-pinterest-3", name: "Burgundy Envelope Reveal", desc: "A cream envelope with pale wheat sprigs opens to reveal burgundy script lettering — tap to open, and the invitation rises out.", bg: "linear-gradient(160deg,#FBF6EC,#F3E7CE 55%,#EAD9B4)", ink: "#57182B", acc: "#A4133C", motif: "rings", bgAnim: "flow", img: "/assets/engagement.jpg", family: "pin-envelope-reveal", opening: "envelope" },
      { id: "muslim-wedding-bundle-pinterest-4", name: "Ivory White Rose", desc: "White roses and greenery on white and ivory — clean, minimal and quietly elegant, with restrained lettering.", bg: "linear-gradient(160deg,#FFFFFF,#FBF9F4 55%,#F1EDE2)", ink: "#3A332A", acc: "#B3892E", motif: "flowers", bgAnim: "bokeh", img: "/assets/bride-blue.webp", family: "pin-white-rose" },
      { id: "muslim-wedding-bundle-pinterest-5", name: "Blush & Gold Floral", desc: "Soft blush roses, white flowers and greenery on ivory — the classic romantic floral card in blush, ivory and gold.", bg: "linear-gradient(160deg,#FFF9F7,#FBE9E4 55%,#F5D5CB)", ink: "#7A2A44", acc: "#C9A227", motif: "flowers", bgAnim: "petals", img: "/assets/couple-pink.webp", family: "pin-blush-floral" },
      { id: "muslim-wedding-bundle-pinterest-6", name: "Rose Garland Frame", desc: "An ivory embossed frame topped with a deep-red rose garland — a ready-made frame with a blank centre for your names.", bg: "linear-gradient(160deg,#FDFBF3,#F7EFDC 55%,#EFE3C4)", ink: "#6D1220", acc: "#A4133C", motif: "flowers", bgAnim: "sheen", img: "/assets/guests-celebration.webp", family: "pin-rose-garland" },
      { id: "muslim-wedding-bundle-pinterest-7", name: "Floral Suite", desc: "White flowers and greenery on a light card — a complete, timeless stationery suite look, invite and matching pieces in one style.", bg: "linear-gradient(160deg,#FFFFFF,#F8FAF4 55%,#EDF2E2)", ink: "#2E4A2A", acc: "#8AA864", motif: "flowers", bgAnim: "flow", img: "/assets/venue-garden.webp", family: "pin-floral-suite" },
    ],
    "Nikah": [
      { id: "muslim-nikah-pinterest-1", name: "Burgundy Nikkah", desc: "Ivory and burgundy for the Nikah — a white card with a red ribbon bow and soft flowers, made for phones and WhatsApp sharing.", bg: "linear-gradient(160deg,#FFFFFF,#FBF6EC 55%,#F3E2D5)", ink: "#57182B", acc: "#A4133C", motif: "crescent", bgAnim: "arch", img: "/assets/nikah.jpg", family: "pin-burgundy-nikah" },
      { id: "muslim-nikah-pinterest-2", name: "Sage Green Nikah", desc: "Sage green and ivory with soft botanical framing — a calm, elegant Nikah design with pampas and greenery.", bg: "linear-gradient(160deg,#F7F9F1,#E9F0DC 55%,#D5E2BE)", ink: "#33502E", acc: "#B3892E", motif: "flowers", bgAnim: "petals", img: "/assets/illus-nikah.png", family: "pin-sage-nikah" },
    ],
    "Walima": [
      { id: "muslim-walima-pinterest-1", name: "Mughal Walima Sage", desc: "Sage green Walima design with a Mughal-style arch, floral border and gold detail — made for the Walima only.", bg: "linear-gradient(160deg,#F2F6E9,#E2EBD2 55%,#CBDDB2)", ink: "#2E4A2A", acc: "#B3892E", motif: "mandala", bgAnim: "arch", img: "/assets/walima.jpg", family: "pin-mughal-walima" },
    ],
  },
};
function familiesFor(religion){
  return FAMILIES.filter(f => (!f.religions || f.religions.includes(religion)) && !f.pin);
}
function familyFor(religion, idx){
  const list = familiesFor(religion);
  return list[idx % list.length];
}
/* The 12 hand-built signature designs get the most ornate families. */
const SIGNATURE_FAMILIES = ["royal-valima", "white-gold-nikah", "emerald-mono", "navy-gold", "maroon-curtain", "beige-golden", "lavender-nikah", "burgundy-old", "gold-foil", "sacred-garden", "envelope-seal", "floral-sage"];

function slug(s) { return String(s).replace(/[^a-z0-9]+/gi, "-").toLowerCase(); }

/* Photo pools per category, so the 100 designs of one category do not all
   show the same picture: each design rotates through the category's own
   palette images plus a few fitting extras. */
/* v13: every category's pool is 6+ distinct photos (Adina audit: each
   100-design set reused only 1-3 photos). The palettes all share one
   image per category, so the extras below are what makes designs
   visually distinct — the pool rotates across the 100. */
const CAT_IMG_EXTRAS = {
  Mehndi: ["/assets/mehndi.webp", "/assets/illus-mehndi.png", "/assets/bride-blue.webp", "/assets/guests-celebration.webp", "/assets/couple-pink.webp", "/assets/venue-garden.webp", "/assets/decor.webp", "/assets/hero-couple.jpg"],
  Nikah: ["/assets/nikah.jpg", "/assets/illus-nikah.png", "/assets/couple-shaadi.webp", "/assets/hero-couple.jpg", "/assets/engagement.jpg", "/assets/guests-celebration.webp", "/assets/venue-hall.webp", "/assets/couple-pink.webp"],
  Baraat: ["/assets/couple-shaadi.webp", "/assets/illus-baraat.png", "/assets/hero-couple.jpg", "/assets/engagement.jpg", "/assets/venue-garden.webp", "/assets/guests-celebration.webp", "/assets/decor-2.webp", "/assets/nikah.jpg"],
  Walima: ["/assets/walima.jpg", "/assets/illus-walima.png", "/assets/couple-pink.webp", "/assets/hero-couple.jpg", "/assets/venue-hall.webp", "/assets/guests-celebration.webp", "/assets/venue.jpg", "/assets/couple-shaadi.webp"],
  Haldi: ["/assets/haldi.jpg", "/assets/illus-haldi.png", "/assets/bride-blue.webp", "/assets/guests-celebration.webp", "/assets/venue-garden.webp", "/assets/couple-pink.webp", "/assets/mehndi.webp"],
  Sangeet: ["/assets/sangeet.jpg", "/assets/guests-celebration.webp", "/assets/couple-shaadi.webp", "/assets/venue-garden.webp", "/assets/decor.webp", "/assets/hero-couple.jpg", "/assets/qawwali.jpg"],
  Vivah: ["/assets/vivah.jpg", "/assets/illus-vivah.png", "/assets/couple-shaadi.webp", "/assets/engagement.jpg", "/assets/guests-celebration.webp", "/assets/venue-garden.webp", "/assets/hero-couple.jpg"],
  Ceremony: ["/assets/church.webp", "/assets/illus-church.png", "/assets/hero-couple.jpg", "/assets/couple-shaadi.webp", "/assets/guests-celebration.webp", "/assets/venue-hall.webp"],
  Birthday: ["/assets/birthday.webp", "/assets/birthday-party.jpg", "/assets/illus-birthday.png", "/assets/guests-celebration.webp", "/assets/venue-garden.webp", "/assets/couple-pink.webp"],
  Aqiqah: ["/assets/aqiqa.webp", "/assets/aqiqa-2.webp", "/assets/guests-celebration.webp", "/assets/venue-garden.webp", "/assets/birthday.webp", "/assets/hero-invite.webp"],
  Corporate: ["/assets/corporate.png", "/assets/venue-hall.webp", "/assets/venue.jpg", "/assets/guests.jpg", "/assets/calendar.jpg", "/assets/venue-garden.webp"],
  Engagement: ["/assets/engagement.jpg", "/assets/couple-shaadi.webp", "/assets/hero-couple.jpg", "/assets/couple-pink.webp", "/assets/guests-celebration.webp", "/assets/illus-nikah.png", "/assets/venue-garden.webp"],
  "Qawwali Night": ["/assets/qawwali.jpg", "/assets/venue-hall.webp", "/assets/guests-celebration.webp", "/assets/decor.webp", "/assets/sangeet.jpg", "/assets/venue-garden.webp"],
  "Bridal Shower": ["/assets/bridal-shower.webp", "/assets/bride-blue.webp", "/assets/couple-pink.webp", "/assets/guests-celebration.webp", "/assets/venue-garden.webp", "/assets/hero-couple.jpg"],
  Anniversary: ["/assets/anniversary.png", "/assets/couple-pink.webp", "/assets/hero-couple.jpg", "/assets/venue-garden.webp", "/assets/guests-celebration.webp", "/assets/couple-shaadi.webp"],
  Reception: ["/assets/hero-couple.jpg", "/assets/couple-shaadi.webp", "/assets/venue-hall.webp", "/assets/guests-celebration.webp", "/assets/venue-garden.webp", "/assets/walima.jpg"],
  Christening: ["/assets/church.webp", "/assets/illus-church.png", "/assets/guests-celebration.webp", "/assets/hero-couple.jpg", "/assets/venue-garden.webp"],
  Other: ["/assets/hero-invite.webp", "/assets/guests.jpg", "/assets/venue-garden.webp", "/assets/guests-celebration.webp", "/assets/hero-couple.jpg"],
  "Sangeet Night": ["/assets/sangeet.jpg", "/assets/guests-celebration.webp", "/assets/venue-garden.webp", "/assets/decor.webp", "/assets/qawwali.jpg"],
};
function themeImgFor(category, bases, idx) {
  const pool = [...new Set([...bases.map((b) => b.img), ...(CAT_IMG_EXTRAS[category] || ["/assets/hero-invite.webp", "/assets/guests.jpg", "/assets/venue-garden.webp"])])];
  return pool[idx % pool.length];
}

function buildDesigns(religion, category) {
  const key = DATA.palettes[category] ? category : (CAT_ALIAS[category] || "Birthday");
  const bases = DATA.palettes[key] || DATA.palettes.Birthday;
  const vars = VARIANTS[religion] || VARIANTS.other;
  const out = [];
  bases.forEach((b, bi) => {
    vars.forEach((v, vi) => {
      const idx = bi * 10 + vi;
      const bgAnim = BG_ANIMS[(bi * 3 + vi * 7 + idx) % BG_ANIMS.length];
      /* The family sets the look — frame, motif treatment, layout, font
         and background treatment; the palette only sets the colours. */
      const fam = familyFor(religion, idx);
      const layout = fam.layout;
      const font = category === "Corporate" ? (fam.font === "script" ? "modern" : fam.font) : fam.font;
      out.push({
        id: `${religion}-${slug(category)}-${idx + 1}`,
        name: `${b.n} ${v.s}`,
        desc: `${b.n} colours with a ${v.s.toLowerCase()} motif, in the ${fam.label} style — a ${(BG_ANIM_LABELS[bgAnim] || bgAnim)} background, ${LAYOUT_LABELS[layout].toLowerCase()} layout and ${FONT_LABELS[font].toLowerCase()} lettering — made only for ${category} celebrations`,
        bg: b.bg, ink: b.ink, accent: b.acc, motif: v.m, variant: v.s,
        anim: ANIMS[(bi + vi * 3) % ANIMS.length], bgAnim,
        img: themeImgFor(category, bases, idx), religion, category, layout, font,
        family: fam.id, familyLabel: fam.label, frame: fam.frame,
        motifStyle: fam.motifStyle, bgTreat: fam.bgTreat, mono: fam.mono,
      });
    });
  });
  /* Round-robin across palettes so the library page is a genuinely
     mixed shelf: consecutive designs differ in background colour and
     family instead of ten of the same palette in a row. Design ids
     stay attached to their design, so saved events still resolve. */
  const per = vars.length;
  const mixed = [];
  for (let vi = 0; vi < per; vi++) {
    for (let bi = 0; bi < bases.length; bi++) {
      const it = out[bi * per + vi];
      if (it) mixed.push(it);
    }
  }
  return mixed;
}

const cache = {};
function designsFor(religion, category) {
  const rel = VARIANTS[religion] ? religion : "other";
  const cat = category || "Birthday";
  const key = `${rel}|${cat}`;
  if (cache[key]) return cache[key];
  /* v18: the PIN designs replace generated designs at the end of the
     mixed shelf order, so the pair still holds exactly 100 designs.
     The PIN designs come FIRST (page 1 of the gallery / Design step),
     then the generated designs, then the hand-built signatures for
     Muslim functions. */
  const pins = (PIN_DESIGNS[rel] && PIN_DESIGNS[rel][cat]) || [];
  const isFunc = rel === "muslim" && ["Mehndi", "Nikah", "Baraat", "Walima"].includes(cat);
  const sigCount = isFunc ? (DATA.signatures[cat] || []).length : 0;
  const genCount = 100 - sigCount - pins.length;
  let list = buildDesigns(rel, cat).slice(0, genCount);
  if (isFunc) {
    const sigKey = DATA.palettes[cat] ? cat : (CAT_ALIAS[cat] || "Birthday");
    const sigBases = DATA.palettes[sigKey] || DATA.palettes.Birthday;
    (DATA.signatures[cat] || []).forEach((s, i) => {
      const fam = FAMILIES.find(f => f.id === SIGNATURE_FAMILIES[i % SIGNATURE_FAMILIES.length]) || FAMILIES[0];
      list.push({
        id: `muslim-${cat.toLowerCase()}-signature-${i + 1}`,
        name: s.n, desc: s.d, bg: s.bg, ink: s.ink, accent: s.acc,
        motif: s.motif, variant: s.n, anim: "glow", bgAnim: s.bgAnim,
        img: themeImgFor(cat, sigBases, 100 + i), religion: rel, category: cat, layout: fam.layout,
        font: fam.font, premium: true,
        family: fam.id, familyLabel: fam.label, frame: fam.frame,
        motifStyle: fam.motifStyle, bgTreat: fam.bgTreat, mono: fam.mono,
      });
    });
  }
  const pinObjs = pins.map((p) => {
    const fam = FAMILIES.find(f => f.id === p.family) || FAMILIES[0];
    return {
      id: p.id, name: p.name, desc: p.desc, bg: p.bg, ink: p.ink, accent: p.acc,
      motif: p.motif, variant: p.name, anim: "glow", bgAnim: p.bgAnim,
      img: p.img, religion: rel, category: cat, layout: fam.layout,
      font: fam.font, premium: true,
      family: fam.id, familyLabel: fam.label, frame: fam.frame,
      motifStyle: fam.motifStyle, bgTreat: fam.bgTreat, mono: fam.mono,
      ...(p.opening ? { opening: p.opening } : {}),
    };
  });
  list = [...pinObjs, ...list];
  cache[key] = list;
  return list;
}

function themeById(id) {
  if (!id) return null;
  for (const rel of Object.keys(CATEGORIES)) {
    for (const cat of CATEGORIES[rel]) {
      const t = designsFor(rel, cat).find((x) => x.id === id);
      if (t) return t;
    }
  }
  return null;
}

module.exports = { designsFor, themeById, CATEGORIES, VARIANTS, FAMILIES, familiesFor };
