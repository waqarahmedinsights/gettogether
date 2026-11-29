/* GetTogether standalone client — vanilla JS, hash routing, same-origin /api/*.
   No invented endpoints. All data comes from the API; empty states are honest. */
"use strict";
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const app = $("#app"), nav = $("#bottomnav"), toastEl = $("#toast");
const IS_ADMIN_PATH = location.pathname.startsWith("/admin");

/* ---------- constants (from API.md) ---------- */
const COUNTRIES = [
  { name: "Pakistan", cur: "PKR", dial: "+92", cities: ["Karachi","Lahore","Islamabad","Rawalpindi","Faisalabad","Multan","Hyderabad","Peshawar","Quetta","Sialkot","Gujranwala","Bahawalpur","Sargodha","Abbottabad","Sukkur","Mardan","Swat (Mingora)","Murree","Gilgit","Skardu"] },
  { name: "India", cur: "INR", dial: "+91", cities: ["Delhi","Mumbai","Bangalore","Hyderabad","Chennai","Kolkata","Pune","Jaipur"] },
  { name: "Bangladesh", cur: "BDT", dial: "+880", cities: ["Dhaka","Chittagong","Sylhet","Khulna"] },
  { name: "United Arab Emirates", cur: "AED", dial: "+971", cities: ["Dubai","Abu Dhabi","Sharjah"] },
  { name: "United Kingdom", cur: "GBP", dial: "+44", cities: ["London","Manchester","Birmingham","Leeds","Glasgow"] },
  { name: "United States", cur: "USD", dial: "+1", cities: ["New York","Los Angeles","Chicago","Houston","Dallas","San Francisco"] },
  { name: "Canada", cur: "CAD", dial: "+1", cities: ["Toronto","Vancouver","Montreal","Calgary","Ottawa"] },
  { name: "Australia", cur: "AUD", dial: "+61", cities: ["Sydney","Melbourne","Brisbane","Perth"] },
  { name: "New Zealand", cur: "NZD", dial: "+64", cities: ["Auckland","Wellington","Christchurch"] },
  { name: "Ireland", cur: "EUR", dial: "+353", cities: ["Dublin","Cork","Galway"] },
];
/* ---------- Location-based phone dial code + placeholder (Adina, 26 Nov 2026)
   The dial code and number format come from the user's LOCATION (browser
   timezone first, then locale) — never a hardcoded +92. Only the code and
   the format hint are shown; the user types the rest of the number
   themselves. If the location cannot be detected, fall back to +92. */
const GT_DIAL = {
  PK: { name: "Pakistan", dial: "+92", ph: "+92 3XX XXXXXXX", flag: "🇵🇰" },
  IN: { name: "India", dial: "+91", ph: "+91 98XXX XXXXX", flag: "🇮🇳" },
  BD: { name: "Bangladesh", dial: "+880", ph: "+880 1XXX-XXXXXX", flag: "🇧🇩" },
  GB: { name: "United Kingdom", dial: "+44", ph: "+44 7XXX XXXXXX", flag: "🇬🇧" },
  US: { name: "United States", dial: "+1", ph: "+1 (XXX) XXX-XXXX", flag: "🇺🇸" },
  CA: { name: "Canada", dial: "+1", ph: "+1 (XXX) XXX-XXXX", flag: "🇨🇦" },
  AE: { name: "UAE", dial: "+971", ph: "+971 5X XXX XXXX", flag: "🇦🇪" },
  SA: { name: "Saudi Arabia", dial: "+966", ph: "+966 5X XXX XXXX", flag: "🇸🇦" },
  AU: { name: "Australia", dial: "+61", ph: "+61 4XX XXX XXX", flag: "🇦🇺" },
  NZ: { name: "New Zealand", dial: "+64", ph: "+64 2X XXX XXXX", flag: "🇳🇿" },
  IE: { name: "Ireland", dial: "+353", ph: "+353 8X XXX XXXX", flag: "🇮🇪" },
  DE: { name: "Germany", dial: "+49", ph: "+49 XXX XXX XXXX", flag: "🇩🇪" },
  FR: { name: "France", dial: "+33", ph: "+33 X XX XX XX XX", flag: "🇫🇷" },
  TR: { name: "Türkiye", dial: "+90", ph: "+90 5XX XXX XXXX", flag: "🇹🇷" },
  MY: { name: "Malaysia", dial: "+60", ph: "+60 1X-XXX XXXX", flag: "🇲🇾" },
  ID: { name: "Indonesia", dial: "+62", ph: "+62 8XX-XXXX-XXXX", flag: "🇮🇩" },
  NG: { name: "Nigeria", dial: "+234", ph: "+234 XXX XXX XXXX", flag: "🇳🇬" },
  KE: { name: "Kenya", dial: "+254", ph: "+254 7XX XXX XXX", flag: "🇰🇪" },
  ZA: { name: "South Africa", dial: "+27", ph: "+27 XX XXX XXXX", flag: "🇿🇦" },
  SG: { name: "Singapore", dial: "+65", ph: "+65 XXXX XXXX", flag: "🇸🇬" },
  QA: { name: "Qatar", dial: "+974", ph: "+974 XXXX XXXX", flag: "🇶🇦" },
  KW: { name: "Kuwait", dial: "+965", ph: "+965 XXXX XXXX", flag: "🇰🇼" },
  OM: { name: "Oman", dial: "+968", ph: "+968 XXXX XXXX", flag: "🇴🇲" },
  BH: { name: "Bahrain", dial: "+973", ph: "+973 XXXX XXXX", flag: "🇧🇭" },
  EG: { name: "Egypt", dial: "+20", ph: "+20 XXX XXX XXXX", flag: "🇪🇬" },
  IQ: { name: "Iraq", dial: "+964", ph: "+964 XXX XXX XXXX", flag: "🇮🇶" },
  AF: { name: "Afghanistan", dial: "+93", ph: "+93 XXX XXX XXX", flag: "🇦🇫" },
  LK: { name: "Sri Lanka", dial: "+94", ph: "+94 7X XXX XXXX", flag: "🇱🇰" },
  NP: { name: "Nepal", dial: "+977", ph: "+977 98X-XXXXXXX", flag: "🇳🇵" },
  MM: { name: "Myanmar", dial: "+95", ph: "+95 XXX XXX XXXX", flag: "🇲🇲" },
  TH: { name: "Thailand", dial: "+66", ph: "+66 XX XXX XXXX", flag: "🇹🇭" },
  PH: { name: "Philippines", dial: "+63", ph: "+63 9XX XXX XXXX", flag: "🇵🇭" },
  MX: { name: "Mexico", dial: "+52", ph: "+52 XXX XXX XXXX", flag: "🇲🇽" },
  BR: { name: "Brazil", dial: "+55", ph: "+55 XX XXXXX-XXXX", flag: "🇧🇷" },
  CO: { name: "Colombia", dial: "+57", ph: "+57 XXX XXX XXXX", flag: "🇨🇴" },
  PE: { name: "Peru", dial: "+51", ph: "+51 XXX XXX XXX", flag: "🇵🇪" },
  CL: { name: "Chile", dial: "+56", ph: "+56 X XXXX XXXX", flag: "🇨🇱" },
  AR: { name: "Argentina", dial: "+54", ph: "+54 X XXXX-XXXX", flag: "🇦🇷" },
  VE: { name: "Venezuela", dial: "+58", ph: "+58 XXX XXX XXXX", flag: "🇻🇪" },
  IT: { name: "Italy", dial: "+39", ph: "+39 XXX XXX XXXX", flag: "🇮🇹" },
  ES: { name: "Spain", dial: "+34", ph: "+34 XXX XXX XXX", flag: "🇪🇸" },
  NL: { name: "Netherlands", dial: "+31", ph: "+31 X XXXX XXXX", flag: "🇳🇱" },
  SE: { name: "Sweden", dial: "+46", ph: "+46 XX XXX XX XX", flag: "🇸🇪" },
  NO: { name: "Norway", dial: "+47", ph: "+47 XXX XX XXX", flag: "🇳🇴" },
  DK: { name: "Denmark", dial: "+45", ph: "+45 XX XX XX XX", flag: "🇩🇰" },
  PL: { name: "Poland", dial: "+48", ph: "+48 XXX XXX XXX", flag: "🇵🇱" },
  PT: { name: "Portugal", dial: "+351", ph: "+351 XXX XXX XXX", flag: "🇵🇹" },
  GR: { name: "Greece", dial: "+30", ph: "+30 XXX XXX XXXX", flag: "🇬🇷" },
  AT: { name: "Austria", dial: "+43", ph: "+43 XXX XXX XXXX", flag: "🇦🇹" },
  CH: { name: "Switzerland", dial: "+41", ph: "+41 XX XXX XX XX", flag: "🇨🇭" },
  BE: { name: "Belgium", dial: "+32", ph: "+32 XXX XX XX XX", flag: "🇧🇪" },
  FI: { name: "Finland", dial: "+358", ph: "+358 XX XXX XXXX", flag: "🇫🇮" },
  CZ: { name: "Czechia", dial: "+420", ph: "+420 XXX XXX XXX", flag: "🇨🇿" },
  JP: { name: "Japan", dial: "+81", ph: "+81 XX-XXXX-XXXX", flag: "🇯🇵" },
  KR: { name: "South Korea", dial: "+82", ph: "+82 XX-XXXX-XXXX", flag: "🇰🇷" },
  CN: { name: "China", dial: "+86", ph: "+86 XXX XXXX XXXX", flag: "🇨🇳" },
  HK: { name: "Hong Kong", dial: "+852", ph: "+852 XXXX XXXX", flag: "🇭🇰" },
  TW: { name: "Taiwan", dial: "+886", ph: "+886 XXX XXX XXX", flag: "🇹🇼" },
  VN: { name: "Vietnam", dial: "+84", ph: "+84 XXX XXX XXXX", flag: "🇻🇳" },
  KH: { name: "Cambodia", dial: "+855", ph: "+855 XX XXX XXX", flag: "🇰🇭" },
  LA: { name: "Laos", dial: "+856", ph: "+856 XX XXX XXX", flag: "🇱🇦" },
  IL: { name: "Israel", dial: "+972", ph: "+972 XX-XXX-XXXX", flag: "🇮🇱" },
  JO: { name: "Jordan", dial: "+962", ph: "+962 X XXXX XXXX", flag: "🇯🇴" },
  LB: { name: "Lebanon", dial: "+961", ph: "+961 XX XXX XXX", flag: "🇱🇧" },
  IR: { name: "Iran", dial: "+98", ph: "+98 XXX XXX XXXX", flag: "🇮🇷" },
  KZ: { name: "Kazakhstan", dial: "+7", ph: "+7 XXX XXX XX XX", flag: "🇰🇿" },
  UZ: { name: "Uzbekistan", dial: "+998", ph: "+998 XX XXX XX XX", flag: "🇺🇿" },
  MA: { name: "Morocco", dial: "+212", ph: "+212 XXX-XXXXXX", flag: "🇲🇦" },
  DZ: { name: "Algeria", dial: "+213", ph: "+213 XXX XX XX XX", flag: "🇩🇿" },
  TN: { name: "Tunisia", dial: "+216", ph: "+216 XX XXX XXX", flag: "🇹🇳" },
  GH: { name: "Ghana", dial: "+233", ph: "+233 XX XXX XXXX", flag: "🇬🇭" },
  UG: { name: "Uganda", dial: "+256", ph: "+256 XXX XXX XXX", flag: "🇺🇬" },
  TZ: { name: "Tanzania", dial: "+255", ph: "+255 XXX XXX XXX", flag: "🇹🇿" },
  ZM: { name: "Zambia", dial: "+260", ph: "+260 XXX XXX XXX", flag: "🇿🇲" },
  ZW: { name: "Zimbabwe", dial: "+263", ph: "+263 XX XXX XXXX", flag: "🇿🇼" },
};
const GT_TZ = {
  "Asia/Karachi": "PK", "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Dhaka": "BD",
  "Europe/London": "GB", "Asia/Dubai": "AE", "Asia/Riyadh": "SA", "Asia/Kuala_Lumpur": "MY",
  "Asia/Jakarta": "ID", "Africa/Lagos": "NG", "Africa/Nairobi": "KE", "Africa/Johannesburg": "ZA",
  "Pacific/Auckland": "NZ", "Asia/Singapore": "SG", "Asia/Qatar": "QA", "Asia/Kuwait": "KW",
  "Asia/Muscat": "OM", "Asia/Bahrain": "BH", "Africa/Cairo": "EG", "Asia/Baghdad": "IQ",
  "Asia/Kabul": "AF", "Asia/Colombo": "LK", "Asia/Kathmandu": "NP", "Asia/Yangon": "MM",
  "Asia/Bangkok": "TH", "Asia/Manila": "PH", "Europe/Berlin": "DE", "Europe/Paris": "FR",
  "Europe/Istanbul": "TR", "Europe/Dublin": "IE", "Europe/Rome": "IT", "Europe/Madrid": "ES",
  "Europe/Amsterdam": "NL", "Europe/Stockholm": "SE", "Europe/Oslo": "NO", "Europe/Copenhagen": "DK",
  "Europe/Warsaw": "PL", "Europe/Lisbon": "PT", "Europe/Athens": "GR", "Europe/Vienna": "AT",
  "Europe/Zurich": "CH", "Europe/Brussels": "BE", "Europe/Helsinki": "FI", "Europe/Prague": "CZ",
  "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Shanghai": "CN", "Asia/Chongqing": "CN",
  "Asia/Hong_Kong": "HK", "Asia/Taipei": "TW", "Asia/Ho_Chi_Minh": "VN", "Asia/Phnom_Penh": "KH",
  "Asia/Vientiane": "LA", "Asia/Jerusalem": "IL", "Asia/Amman": "JO", "Asia/Beirut": "LB",
  "Asia/Tehran": "IR", "Asia/Almaty": "KZ", "Asia/Tashkent": "UZ", "Africa/Casablanca": "MA",
  "Africa/Algiers": "DZ", "Africa/Tunis": "TN", "Africa/Accra": "GH", "Africa/Kampala": "UG",
  "Africa/Dar_es_Salaam": "TZ", "Africa/Lusaka": "ZM", "Africa/Harare": "ZW",
  "America/Mexico_City": "MX", "America/Sao_Paulo": "BR", "America/Bogota": "CO",
  "America/Lima": "PE", "America/Santiago": "CL", "America/Buenos_Aires": "AR",
  "America/Argentina/Buenos_Aires": "AR", "America/Caracas": "VE",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Montreal": "CA",
  "America/Edmonton": "CA", "America/Winnipeg": "CA", "America/Halifax": "CA",
  "America/Regina": "CA", "America/St_Johns": "CA", "America/Ottawa": "CA",
  "America/New_York": "US", "America/Detroit": "US", "America/Chicago": "US",
  "America/Denver": "US", "America/Phoenix": "US", "America/Los_Angeles": "US",
  "America/Anchorage": "US", "Pacific/Honolulu": "US",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Australia/Brisbane": "AU",
  "Australia/Perth": "AU", "Australia/Adelaide": "AU", "Australia/Darwin": "AU",
  "Australia/Hobart": "AU", "Australia/Canberra": "AU",
};
function gtPhoneLocale(){
  try {
    const tz = (typeof Intl !== "undefined" && Intl.DateTimeFormat) ? (Intl.DateTimeFormat().resolvedOptions().timeZone || "") : "";
    if (tz && GT_TZ[tz]) return { cc: GT_TZ[tz], ...GT_DIAL[GT_TZ[tz]] };
    if (tz && tz.indexOf("America/") === 0) return { cc: "US", ...GT_DIAL.US };
    if (tz && tz.indexOf("Australia/") === 0) return { cc: "AU", ...GT_DIAL.AU };
    const lang = (typeof navigator !== "undefined" && navigator.language) || "";
    const region = (lang.split("-")[1] || "").toUpperCase();
    if (region && GT_DIAL[region]) return { cc: region, ...GT_DIAL[region] };
  } catch (e) {}
  return { cc: "PK", ...GT_DIAL.PK };
}
function gtPhonePlaceholder(){ return gtPhoneLocale().ph; }
function gtCountryForPhone(phone){
  const digits = String(phone || "").replace(/[^0-9]/g, "");
  let best = null, bestLen = 0;
  for (const [cc, d] of Object.entries(GT_DIAL)){
    const dd = d.dial.replace("+", "");
    if (digits && digits.indexOf(dd) === 0 && dd.length > bestLen){ best = { cc, ...d }; bestLen = dd.length; }
  }
  return best || gtPhoneLocale();
}
/* Country picker + phone input for sign-in: the detected country is
   preselected; picking another country changes the placeholder. The
   user still types the whole number themselves.
   v17 — flag with the dial code (Adina's screenshot, 27 Nov 2026):
   the closed selector shows flag + code only ("🇵🇰 +92", so it always
   fits), and every option in the open list shows flag + name + code
   ("🇵🇰 Pakistan (+92)"). A native <select> shows the selected
   option's text when closed, so the selected option is rewritten to
   the short form and restored to the long form while the list is open
   (mousedown / focus) and back to short on change / blur. The option
   VALUE is always the ISO code, so picking a country still works
   exactly as before. */
function gtPhoneFlagLong(d){ return `${d.flag || ""} ${d.name} (${d.dial})`.trim(); }
function gtPhoneFlagShort(d){ return `${d.flag || ""} ${d.dial}`.trim(); }
function gtPhoneFieldHTML(inputId, opts){
  const loc = (opts && opts.loc) || gtPhoneLocale();
  const options = Object.entries(GT_DIAL).map(([cc, d]) => `<option value="${cc}"${cc === loc.cc ? " selected" : ""}>${gtPhoneFlagLong(d)}</option>`).join("");
  return `<div class="phone-row"><select id="${inputId}-country" aria-label="Country dial code">${options}</select><input id="${inputId}" type="tel" required autocomplete="tel" placeholder="${loc.ph}"${(opts && opts.value) ? ` value="${opts.value}"` : ""}></div>`;
}
function gtBindPhoneField(inputId){
  const sel = $("#" + inputId + "-country"), inp = $("#" + inputId);
  if (!sel || !inp) return;
  const showLong = () => { Array.from(sel.options).forEach((o) => { const d = GT_DIAL[o.value]; if (d) o.textContent = gtPhoneFlagLong(d); }); };
  const showShort = () => { const d = GT_DIAL[sel.value]; const o = sel.options[sel.selectedIndex]; if (d && o) o.textContent = gtPhoneFlagShort(d); };
  sel.addEventListener("mousedown", showLong);
  sel.addEventListener("focus", showLong);
  sel.addEventListener("change", () => { const d = GT_DIAL[sel.value]; if (d) inp.placeholder = d.ph; showShort(); });
  sel.addEventListener("blur", showShort);
  showShort();
}
const ENGLISH_COUNTRIES = ["United States","United Kingdom","Canada","Australia","New Zealand","Ireland"];
const RELIGIONS = [{ v: "muslim", l: "Muslim" }, { v: "christian", l: "Christian" }, { v: "hindu", l: "Hindu" }, { v: "other", l: "Other" }];
const BUNDLES = {
  muslim: ["Mehndi","Nikah","Baraat","Walima"],
  christian: ["Ceremony","Reception"],
  hindu: ["Haldi","Sangeet","Vivah","Reception"],
  other: ["Ceremony","Reception"],
};
const BUNDLE_LABEL = { muslim: "Wedding Bundle", christian: "Wedding Bundle", hindu: "Vivah Bundle", other: "Celebration Bundle" };
const SINGLES = {
  muslim: ["Birthday","Aqiqah","Engagement","Qawwali Night","Bridal Shower","Anniversary","Corporate","Other"],
  christian: ["Birthday","Engagement","Bridal Shower","Christening","Anniversary","Corporate","Other"],
  hindu: ["Birthday","Engagement","Bridal Shower","Haldi","Sangeet Night","Anniversary","Corporate","Other"],
  other: ["Birthday","Engagement","Bridal Shower","Anniversary","Corporate","Other"],
};
/* v21: Videography was missing from the wizard's category list (only 9
   options), so a vendor could not add a Videography service through the
   UI even though the API and seed data support it. */
const VENDOR_CATS = ["Venue","Catering","Photography","Videography","Decor","Makeup","Mehndi Artist","Music","Car Rental","Wedding Stationery"];
const HOME_CATS = [
  { name: "Venue", img: "/assets/venue-hall.webp", cat: "Venue" },
  { name: "Makeup", img: "/assets/makeup-artist.webp", cat: "Makeup" },
  { name: "Photographers", img: "/assets/photographer.webp", cat: "Photography" },
  { name: "Decor", img: "/assets/decor.webp", cat: "Decor" },
  { name: "Catering", img: "/assets/catering.webp", cat: "Catering" },
  { name: "Henna Artist", img: "/assets/mehndi.webp", cat: "Mehndi Artist" },
  { name: "Car Rental", img: "/assets/car-rental.webp", cat: "Car Rental" },
  { name: "Wedding Stationery", img: "/assets/hero-invite.webp", cat: "Wedding Stationery" },
  { name: "Music", img: "/assets/qawwali.jpg", cat: "Music" },
];
const EVENT_IMGS = { Mehndi:"/assets/mehndi.webp", Nikah:"/assets/nikah.jpg", Baraat:"/assets/couple-shaadi.webp", Walima:"/assets/walima.jpg", Haldi:"/assets/haldi.jpg", Sangeet:"/assets/sangeet.jpg", Vivah:"/assets/vivah.jpg", Ceremony:"/assets/church.webp", Reception:"/assets/hero-couple.jpg", Birthday:"/assets/birthday.webp", Aqiqah:"/assets/aqiqa.webp", Engagement:"/assets/engagement.jpg", "Qawwali Night":"/assets/qawwali.jpg", "Bridal Shower":"/assets/bridal-shower.webp", Anniversary:"/assets/anniversary.png", Corporate:"/assets/corporate.png", Christening:"/assets/church.webp", Other:"/assets/hero-invite.webp", "Sangeet Night":"/assets/sangeet.jpg" };
const CITY_COORDS = { Karachi:[24.86,67.01], Lahore:[31.52,74.36], Islamabad:[33.68,73.05], Hyderabad:[25.4,68.36], Delhi:[28.61,77.21], Dhaka:[23.81,90.41], Dubai:[25.2,55.27], London:[51.5,-0.13], "New York":[40.71,-74.0], Toronto:[43.65,-79.38], Sydney:[-33.87,151.21], Auckland:[-36.85,174.76], Dublin:[53.35,-6.26] };
const SALAMI_PRESETS = [500,1000,2000,5000,10000];
const JOURNEY = ["Create your event","Choose a design","Add guests","Send invitations","Track RSVPs","Celebrate & share photos"];
const PAY_METHODS = { Pakistan:["JazzCash","EasyPaisa","Bank Transfer","Cash"], India:["UPI","Paytm","Bank Transfer","Cash"], Bangladesh:["bKash","Nagad","Bank Transfer","Cash"], "United States":["Venmo","Cash App","Bank Transfer","Cash"] };

/* ---------- state ---------- */
let user = null, adminUnlocked = false, splashDone = false;
/* v21 follow-up: the Create draft is per-account state, like the vendor
   wizard draft (vsSetup). It used to live in the bare module variable
   wiz, which survived sign-out in the same tab — if user A abandoned
   Create mid-way and user B opened Create, B would see A's draft. The
   draft is now owned by a user id: renderCreate re-initialises whenever
   the signed-in user changes, and sign-out / account delete clears it
   outright. Resuming an unfinished draft for the SAME account still
   works, as does resuming a server-side draft (resumeDraft stamps the
   owner) and starting from a template (useTemplateDesign stamps it). */
let wiz = null, wizOwner = null; // create-event wizard state
function clearWiz(){ wiz = null; wizOwner = null; }
let cache = { events: null, drafts: null, vendors: null, themes: {} };

/* ---------- helpers ---------- */
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function money(n, country){
  const c = (COUNTRIES.find(x => x.name === (country || (user && user.country))) || COUNTRIES[0]);
  if (n == null || n === "" || isNaN(+n)) return "—";
  return c.cur + " " + Number(n).toLocaleString("en-US");
}
function userCurrency(){ const c = (COUNTRIES.find(x => x.name === (user && user.country)) || COUNTRIES[0]); return c ? c.cur : "PKR"; }
// A vendor's starting price, shown exactly as listed: the display string
// ("PKR 150,000+", "AED 6,500 / day") when the price is one of those,
// otherwise "from <money>" for a plain number, else "Price on request"
// — never "from —".
function vendorPrice(v){
  if (!v) return "Price on request";
  if (v.priceText) return esc(v.priceText);
  if (v.price != null && !isNaN(+v.price) && +v.price > 0) return "from " + money(v.price, user && user.country);
  return "Price on request";
}
// Numeric starting price comparable in the user's currency, for budget
// bands and sorting. Display-string prices in another currency, or with
// no number at all, are not comparable — those vendors stay visible in
// every band instead of being filtered out on a wrong number.
function comparablePrice(v){
  if (!v) return 0;
  const n = (v.priceNum != null ? +v.priceNum : (v.price != null ? +v.price : 0));
  if (!n || n <= 0) return 0;
  if (v.priceCur && v.priceCur !== userCurrency()) return 0;
  return n;
}
// Cash-only model: payment details exist only so the user knows WHERE to pay.
// No payment is taken inside the app — cash, or the user's own wallet/bank app.
function payMethods(country){ return (PAY_METHODS[country] || ["Bank Transfer","Cash"]); }
function toast(msg){ toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => toastEl.hidden = true, 3200); }
function applyTheme(country){
  const blue = ENGLISH_COUNTRIES.includes(country || "Pakistan");
  document.documentElement.setAttribute("data-theme", blue ? "blue" : "maroon");
  document.querySelector('meta[name="theme-color"]').setAttribute("content", blue ? "#2F7DF6" : "#6d1220");
}

/* Card languages as a list for selectors: GT_CARD_LANGS (premium.js) is an
   object keyed by id ({en:{label,native,rtl,font},...}); each language is
   shown by its own name in its own script. */
const GT_LANG_LIST = (typeof GT_CARD_LANGS !== "undefined")
  ? (Array.isArray(GT_CARD_LANGS)
    ? GT_CARD_LANGS.map((l) => ({ id: l.id, name: l.name || l.native || l.label || l.id }))
    : Object.keys(GT_CARD_LANGS).map((id) => ({ id, name: GT_CARD_LANGS[id].native || GT_CARD_LANGS[id].label || id })))
  : [{ id: "en", name: "English" }];
/* ---------- Public integrations (Maps key, Firebase config, Google Client ID)
   Read from the server (admin Integrations settings) — never hard-coded,
   never invented. ---------- */
let pubInts = null, pubIntsAt = 0;
async function publicIntegrations(){
  if (pubInts && Date.now() - pubIntsAt < 60000) return pubInts;
  try { const d = await apiGet("/api/public/integrations"); pubInts = (d && d.ok) ? d : { mapsKey: "", firebase: null, googleClientId: "" }; }
  catch (e) { pubInts = { mapsKey: "", firebase: null, googleClientId: "" }; }
  pubIntsAt = Date.now();
  return pubInts;
}
/* Google Maps, lazy: only when a map is actually shown. Returns the
   google.maps namespace, or null when no key is configured / load fails. */
let mapsPromise = null;
function ensureGoogleMaps(){
  if (mapsPromise) return mapsPromise;
  mapsPromise = (async () => {
    const ints = await publicIntegrations();
    if (!ints.mapsKey) return null;
    if (window.google && window.google.maps) return window.google.maps;
    return new Promise((resolve) => {
      window.gtMapsReady = () => resolve(window.google && window.google.maps ? window.google.maps : null);
      const s = document.createElement("script");
      s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(ints.mapsKey) + "&callback=gtMapsReady";
      s.async = true; s.defer = true;
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
      setTimeout(() => resolve(window.google && window.google.maps ? window.google.maps : null), 12000);
    });
  })();
  return mapsPromise;
}
/* Swap a pin-list container for the live Google Map when a key is set.
   When there is no key (or the load fails) the honest pin list stays. */
async function tryLiveMap(el, pins){
  if (!el) return;
  const maps = await ensureGoogleMaps();
  if (!maps){ if (!el.innerHTML.trim()) el.innerHTML = `<p class="small muted">The live Google Map needs a Maps key — set it in Dashboard → Integrations.</p>`; return; }
  const pts = (pins || []).filter((p) => p.lat && p.lng);
  el.innerHTML = `<div class="gt-map"></div>`;
  const canvas = el.querySelector(".gt-map");
  if (!canvas) return;
  const center = pts.length ? { lat: pts[0].lat, lng: pts[0].lng } : { lat: 24.86, lng: 67.01 };
  const map = new maps.Map(canvas, { center, zoom: pts.length > 1 ? 6 : 11 });
  const bounds = new maps.LatLngBounds();
  pts.forEach((p) => {
    const m = new maps.Marker({ position: { lat: p.lat, lng: p.lng }, map, title: p.title || "" });
    if (p.title) { const iw = new maps.InfoWindow({ content: "<b>" + esc(p.title) + "</b>" + (p.sub ? "<br>" + esc(p.sub) : "") }); m.addListener("click", () => iw.open(map, m)); }
    bounds.extend(m.getPosition());
  });
  if (pts.length > 1) map.fitBounds(bounds);
}
/* Firebase Auth, lazy: only when Firebase config is saved in Integrations. */
let firebasePromise = null;
function ensureFirebase(){
  if (firebasePromise) return firebasePromise;
  firebasePromise = (async () => {
    const ints = await publicIntegrations();
    const cfg = ints.firebase;
    if (!cfg || !cfg.apiKey || !cfg.projectId) return null;
    if (window.firebase && window.firebase.auth) return window.firebase.auth();
    const load = (src) => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    try {
      await load("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
      await load("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");
      if (!window.firebase.apps.length) window.firebase.initializeApp(cfg);
      return window.firebase.auth();
    } catch (e) { return null; }
  })();
  return firebasePromise;
}
/* Google Identity Services, lazy: only when a Client ID is saved. */
let gisPromise = null;
function ensureGIS(){
  if (gisPromise) return gisPromise;
  gisPromise = (async () => {
    if (window.google && window.google.accounts) return window.google.accounts;
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.defer = true;
      s.onload = () => resolve(window.google && window.google.accounts ? window.google.accounts : null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
      setTimeout(() => resolve(window.google && window.google.accounts ? window.google.accounts : null), 10000);
    });
  })();
  return gisPromise;
}
/* ONE Google button, ONE active path: Firebase Auth when Firebase config is
   saved, otherwise Google Identity Services when a Client ID is saved,
   otherwise an honest notice. */
async function googleSignInMode(){
  const ints = await publicIntegrations();
  if (ints.firebase && ints.firebase.apiKey && ints.firebase.projectId) return "firebase";
  if (ints.googleClientId) return "gis";
  return null;
}
async function googleSignIn(){
  const mode = await googleSignInMode();
  if (!mode){ toast("Google sign-in is not connected yet — the app owner adds the Client ID in Dashboard → Integrations."); return; }
  if (mode === "firebase"){
    const auth = await ensureFirebase();
    if (!auth){ toast("Google sign-in could not start — please try email sign-in."); return; }
    try {
      const provider = new window.firebase.auth.GoogleAuthProvider();
      const cred = await auth.signInWithPopup(provider);
      const idToken = await cred.user.getIdToken();
      afterGoogleAuth(await apiPost("/api/auth/firebase", { idToken }));
    } catch (e) { toast("Google sign-in was cancelled or failed. Please try again."); }
    return;
  }
  const ints = await publicIntegrations();
  const accounts = await ensureGIS();
  if (!accounts){ toast("Google sign-in could not start — please try email sign-in."); return; }
  accounts.id.initialize({ client_id: ints.googleClientId, callback: async (resp) => { afterGoogleAuth(await apiPost("/api/auth/google", { idToken: resp.credential })); } });
  accounts.id.prompt();
}
function afterGoogleAuth(d){
  if (!d || !d.ok){ toast((d && d.error) || "Google sign-in failed."); return; }
  user = d.user; applyTheme(user.country);
  if (d.needsPhone){ renderGoogleComplete(); return; }
  if (!user.onboarded){ startOnboarding(); return; }
  toast("Welcome back, " + (user.name || "") + "!"); cache.events = null; go("#/home");
}
/* Phone step that follows Google sign-in: just the phone number now —
   role and country/city live in the welcome onboarding (Steps 1–2)
   that runs right after. Then the OTP screen. */
function renderGoogleComplete(){
  renderNav();
  app.innerHTML = `<div class="rise">
  <div class="photobanner"><img src="/assets/venue-garden.webp" alt="Guests celebrating outdoors"><span class="cap">Almost there</span></div>
  <h1 class="center" style="margin-top:12px">Finish your account</h1>
  <p class="muted center">You signed in with Google as <b>${esc(user.email || "")}</b>. Add your phone number to finish — the app needs it for your invitations and vendor chats.</p>
  <div class="card"><div id="gc-err"></div>
  <form id="gc-form">
    <label for="gc-phone">Phone</label>${gtPhoneFieldHTML("gc-phone", { loc: gtCountryForPhone(user.phone), value: esc(user.phone || "") })}
    <div class="btn-row"><button class="btn" type="submit">Continue</button></div>
  </form></div>
  <div id="gc-recaptcha"></div></div>`;
  gtBindPhoneField("gc-phone");
  $("#gc-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = $("#gc-phone").value.trim();
    if (!phone){ $("#gc-err").innerHTML = `<div class="err">Please enter your phone number.</div>`; return; }
    const d = await apiPut("/api/me/profile", { phone });
    if (!d.ok){ $("#gc-err").innerHTML = `<div class="err">${esc(d.error || "Could not save.")}</div>`; return; }
    user = d.profile || user;
    renderOtpScreen({ identifier: phone, name: user.name, purpose: "signin", onDone: (r) => { user = r.user || user; if (!user.onboarded) startOnboarding(); else { toast("Welcome to GetTogether, " + (user.name || "") + "!"); cache.events = null; goAfterAuth(); } } });
  });
}
/* ---------- Shared OTP screen (space screen 03) ---------- */
function maskIdentifier(idf){
  const s = String(idf || "");
  if (s.includes("@")){ const parts = s.split("@"); const a = parts[0]; return (a.length > 2 ? a.slice(0, 2) + "***" : a.slice(0, 1) + "***") + "@" + (parts[1] || ""); }
  const d = s.replace(/\D/g, "");
  return d.length > 4 ? s.slice(0, 3) + " ••• ••• " + d.slice(-2) : s;
}
function otpBoxesHTML(){ return `<div class="otp-boxes">${[0, 1, 2, 3, 4, 5].map((i) => `<input class="otp-box" inputmode="numeric" maxlength="1" pattern="[0-9]" autocomplete="one-time-code" aria-label="Digit ${i + 1}" data-i="${i}">`).join("")}</div>`; }
function wireOtpBoxes(scope){
  const boxes = [...scope.querySelectorAll(".otp-box")];
  if (!boxes.length) return () => "";
  boxes.forEach((box, i) => {
    box.addEventListener("input", () => { box.value = box.value.replace(/\D/g, "").slice(0, 1); if (box.value && i < boxes.length - 1) boxes[i + 1].focus(); });
    box.addEventListener("keydown", (e) => { if (e.key === "Backspace" && !box.value && i > 0) boxes[i - 1].focus(); });
    box.addEventListener("paste", (e) => { e.preventDefault(); const digits = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6); digits.split("").forEach((ch, j) => { if (boxes[j]) boxes[j].value = ch; }); if (digits.length) boxes[Math.min(digits.length, 5)].focus(); });
  });
  boxes[0].focus();
  return () => boxes.map((b) => b.value).join("");
}
let _otpConfirm = null, otpTimer = null;
/* Shared OTP screen (space 03): 6 auto-advancing boxes, expiry timer,
   Resend code, "Wrong number? Go back and edit it". opts:
   { identifier, name, purpose ('signin' | 'admin-reset'), needsEmail,
     devCode, onDone(result), onBack }.
   Real SMS only when Firebase is configured (phone numbers only);
   otherwise the honest "No SMS will arrive — type any 6 digits"
   notice, same as sign-up always had. In DEV the server issues a
   real code (shown on screen); in production any 6 digits work. */
async function renderOtpScreen(opts){
  if (otpTimer){ clearInterval(otpTimer); otpTimer = null; }
  renderNav();
  const isAdminReset = opts.purpose === "admin-reset";
  const masked = maskIdentifier(opts.identifier);
  const fb = (!isAdminReset && opts.identifier && !String(opts.identifier).includes("@")) ? await ensureFirebase() : null;
  const real = !!fb;
  app.innerHTML = `<div class="rise">
  <div class="photobanner tall"><img src="/assets/bride-blue-banner.webp" alt="Bride holding a bouquet"><span class="cap">One quick check, then you're in</span></div>
  <h1 class="center" style="margin-top:12px">Enter your code</h1>
  <p class="muted center">We sent a 6-digit code to <b>${esc(masked)}</b>. Type it below — the boxes fill as you go.</p>
  ${real ? `<p class="muted small center">A real code is being sent by SMS.</p>` : `<div class="sms-notice"><b>No SMS will arrive.</b> Real SMS is not set up yet, so just type any 6 digits (for example <b>123456</b>) and press <b>Verify &amp; Continue</b>.</div>`}
  ${opts.devCode ? `<div class="demo-code"><span class="small muted">Demo code (development only):</span><br><b>${esc(opts.devCode)}</b></div>` : ""}
  <div class="card"><div id="otp-err"></div>
  <form id="otp-form">
    ${opts.needsEmail ? `<label for="otp-email">Email (to create your account)</label><input id="otp-email" type="email" required placeholder="you@example.com">` : ""}
    <label>6-digit code</label>
    ${otpBoxesHTML()}
    <div class="otp-meta"><span class="muted small">Code expires in <b id="otp-timer">05:00</b></span><button type="button" class="linklike" id="otp-resend">Resend code</button></div>
    <div class="btn-row"><button class="btn" type="submit" id="otp-go">Verify &amp; Continue</button></div>
  </form>
  <p class="center small" style="margin-top:12px"><a href="#" id="otp-back">Wrong ${String(opts.identifier).includes("@") ? "email" : "number"}? Go back and edit it</a></p>
  </div>
  <div id="otp-recaptcha"></div></div>`;
  const readCode = wireOtpBoxes(app);
  let left = 300;
  const tick = () => { left = Math.max(0, left - 1); const el = $("#otp-timer"); if (el) el.textContent = String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0"); if (!left && otpTimer){ clearInterval(otpTimer); otpTimer = null; } };
  otpTimer = setInterval(tick, 1000);
  if (real){
    try { const verifier = new window.firebase.auth.RecaptchaVerifier("otp-recaptcha", { size: "invisible" }); _otpConfirm = await fb.signInWithPhoneNumber(opts.identifier, verifier); }
    catch (e) { _otpConfirm = null; $("#otp-err").innerHTML = `<div class="err">The SMS code could not be sent (${esc(e.message || "please check the phone number")}). You can still continue with any 6 digits below.</div>`; }
  }
  const doVerify = async (code) => {
    if (real && _otpConfirm){
      try {
        const cred = await _otpConfirm.confirm(code);
        const idToken = await cred.user.getIdToken();
        /* v19: a phone-only Firebase user has no email in the token, so
           the server needs the name (+ email, when the OTP screen asked
           for one) to create the account — same name the login form
           already collected. Without these the server refuses with
           "Please add your name and email", the same missing-name
           failure the admin sign-in had. */
        const fbBody = { idToken };
        if (opts.name) fbBody.name = opts.name;
        if (opts.needsEmail){ const em = $("#otp-email"); if (em && em.value.trim()) fbBody.email = em.value.trim(); }
        const d = await apiPost("/api/auth/firebase", fbBody);
        if (!d.ok){ $("#otp-err").innerHTML = `<div class="err">${esc(d.error || "That code did not work.")}</div>`; return false; }
        user = d.user;
        if (opts.onDone) opts.onDone(d);
        return true;
      } catch (e) { $("#otp-err").innerHTML = `<div class="err">That code did not work. Please try again.</div>`; return false; }
    }
    const body = { identifier: opts.identifier, code, purpose: opts.purpose, name: opts.name };
    if (opts.needsEmail){ const em = $("#otp-email"); if (em) body.email = em.value.trim(); }
    const d = await apiPost("/api/auth/verify-otp", body);
    if (!d.ok){ $("#otp-err").innerHTML = `<div class="err">${esc(d.error || "That code did not work. Please try again.")}</div>`; return false; }
    if (d.user) user = d.user;
    if (opts.onDone) opts.onDone(d);
    return true;
  };
  $("#otp-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = readCode();
    if (code.length !== 6){ $("#otp-err").innerHTML = `<div class="err">Please enter all 6 digits.</div>`; return; }
    $("#otp-go").disabled = true; await doVerify(code); $("#otp-go").disabled = false;
  });
  $("#otp-resend").addEventListener("click", async (e) => {
    e.preventDefault();
    if (real && fb){
      try { const verifier = new window.firebase.auth.RecaptchaVerifier("otp-recaptcha", { size: "invisible" }); _otpConfirm = await fb.signInWithPhoneNumber(opts.identifier, verifier); toast("Code sent again."); left = 300; }
      catch (err) { toast("The code could not be sent again."); }
    } else {
      const d = await apiPost("/api/auth/request-otp", { identifier: opts.identifier, purpose: opts.purpose });
      if (d && d.ok && d.code){ const dc = document.querySelector(".demo-code"); if (dc) dc.innerHTML = `<span class="small muted">Demo code (development only):</span><br><b>${esc(d.code)}</b>`; }
      left = 300;
      toast("No SMS is sent — enter any 6 digits to continue.");
    }
  });
  $("#otp-back").addEventListener("click", (e) => { e.preventDefault(); if (opts.onBack) opts.onBack(); else go("#/login"); });
}
/* ---------- Music (predefined + search, via the server) ---------- */
let musicPredefinedCache = null;
async function musicPredefined(){
  if (musicPredefinedCache) return musicPredefinedCache;
  try { const d = await apiGet("/api/music/predefined"); musicPredefinedCache = (d && d.ok && d.tracks) || []; }
  catch (e) { musicPredefinedCache = []; }
  return musicPredefinedCache;
}
async function musicSearch(q){
  try { const d = await apiGet("/api/music/search?q=" + encodeURIComponent(q)); return { results: (d && d.ok && d.results) || [], error: (d && d.error) || "" }; }
  catch (e) { return { results: [], error: "Music search is unavailable right now — please try again in a moment." }; }
}
/* A fitting predefined track for the event's religion (real tracks only). */
async function musicSuggestionFor(religion){
  const list = await musicPredefined();
  if (!list.length) return null;
  if (religion === "muslim") return list.find((t) => /Mustafa Jaan/i.test(t.title)) || list[0];
  if (religion === "christian") return list.find((t) => /Wedding March/i.test(t.title)) || list[0];
  return list[0];
}
/* Shared music list rows: tap a row to select + play it. */
function bindMusicRows(host, tracks, selectedUrl, onSelect){
  if (!host) return;
  host.innerHTML = tracks.length ? tracks.map((t, i) => `<button type="button" class="music-row${selectedUrl === t.previewUrl ? " on" : ""}" data-i="${i}"><span class="music-note">♪</span><span><b>${esc(t.title)}</b><br><span class="muted small">${esc(t.artist || "")}</span></span><span class="music-play">${selectedUrl === t.previewUrl ? "Selected" : "Select"}</span></button>`).join("") : `<div class="empty">No songs are available right now — please try again in a moment.</div>`;
  host.querySelectorAll(".music-row").forEach((b) => b.addEventListener("click", () => {
    const t = tracks[+b.dataset.i];
    onSelect(t);
    if (typeof gtPlayTrack === "function") gtPlayTrack(t);
  }));
}

/* ---------- Suggestions (per religion + card language) ----------
   Suggestions only — the user can edit or override everything, and can
   type their own text. Personal data stays a placeholder until entered. */
const GT_WORDING_SUGGEST = {
  muslim: {
    en: ["In the name of Allah, the Most Gracious, the Most Merciful", "Bismillah — in the name of Allah", "With the blessings of Allah and our families", "Two souls, one beautiful journey", "Together with their families", "With love, prayers and joy"],
    ur: ["بسم اللہ الرحمن الرحیم", "اللہ کے فضل و کرم سے", "دعاؤں کے ساتھ", "دو دل، ایک سفر", "اپنے خاندانوں کے ساتھ", "محبت، دعاؤں اور خوشی کے ساتھ"],
    hi: ["अल्लाह के नाम से", "अल्लाह की रहमत से", "दुआओं के साथ", "दो दिल, एक सफ़र", "अपने परिवारों के साथ", "प्यार, दुआओं और खुशी के साथ"],
    bn: ["বিসমিল্লাহির রাহমানির রাহিম", "আল্লাহর নামে", "আল্লাহর রহমতে", "দোয়ার সঙ্গে", "দুটি হৃদয়, একটি যাত্রা", "পরিবারের সঙ্গে"],
    ar: ["بسم الله الرحمن الرحيم", "بفضل الله وبركاته", "مع الدعاء", "قلبان في رحلة واحدة", "مع عائلاتنا", "بالحب والدعاء والفرح"],
    ne: ["अल्लाहको नाममा", "अल्लाहको कृपाले", "प्रार्थनासहित", "दुई मन, एउटा यात्रा", "आफ्ना परिवारसँग", "माया, प्रार्थना र खुशीसाथ"],
    pa: ["ਅੱਲ੍ਹਾ ਦੇ ਨਾਂ ਨਾਲ", "ਅੱਲ੍ਹਾ ਦੀ ਰਹਿਮਤ ਨਾਲ", "ਦੁਆਵਾਂ ਨਾਲ", "ਦੋ ਦਿਲ, ਇੱਕ ਸਫ਼ਰ", "ਆਪਣੇ ਪਰਿਵਾਰਾਂ ਨਾਲ", "ਪਿਆਰ, ਦੁਆਵਾਂ ਅਤੇ ਖ਼ੁਸ਼ੀ ਨਾਲ"],
  },
  hindu: {
    en: ["Om Gan Ganapataye Namah", "With the blessings of Lord Ganesha", "Two hearts, one soul", "Together with their families", "With love and blessings", "A sacred union, a joyful celebration"],
    hi: ["ॐ गं गणपतये नमः", "गणेश जी के आशीर्वाद से", "दो दिल, एक जान", "अपने परिवारों के साथ", "प्यार और आशीर्वाद के साथ", "पावन मिलन, खुशियों का उत्सव"],
    bn: ["ওঁ গণেশায় নমঃ", "গণেশের আশীর্বাদে", "দুটি হৃদয়, একটি প্রাণ", "পরিবারের সঙ্গে", "ভালোবাসা ও আশীর্বাদের সঙ্গে", "পবিত্র মিলন, আনন্দের উৎসব"],
    ur: ["گنش جی کے آشرواد سے", "دو دل، ایک جان", "اپنے خاندانوں کے ساتھ"],
    ar: ["ببركات اللورد غانيشا", "قلبان وروح واحدة"],
    ne: ["ॐ गं गणपतये नमः", "गणेशजीको आशीर्वादले", "दुई मन, एउटा आत्मा"],
    pa: ["ਓਮ ਗਣ ਗਣਪਤਯੇ ਨਮਃ", "ਗਣੇਸ਼ ਜੀ ਦੇ ਆਸ਼ੀਰਵਾਦ ਨਾਲ", "ਦੋ ਦਿਲ, ਇੱਕ ਜਾਨ"],
  },
  christian: {
    en: ["For this reason a man will leave his father and mother and be united to his wife", "Two are better than one", "And above all these things put on love", "Together with their families", "With God's blessing", "A celebration of love and faith"],
    ur: ["خداوند کے فضل سے", "محبت اور ایمان کا جشن", "اپنے خاندانوں کے ساتھ", "خدا کی برکت سے"],
    hi: ["परमेश्वर के आशीर्वाद से", "प्रेम और विश्वास का उत्सव", "अपने परिवारों के साथ"],
    bn: ["ঈশ্বরের আশীর্বাদে", "ভালোবাসা ও বিশ্বাসের উদযাপন", "পরিবারের সঙ্গে"],
    ar: ["ببركة الله", "احتفال بالحب والإيمان", "مع عائلاتنا"],
    ne: ["परमेश्वरको आशीर्वादले", "प्रेम र विश्वासको उत्सव", "आफ्ना परिवारसँग"],
    pa: ["ਪਰਮੇਸ਼ਰ ਦੇ ਆਸ਼ੀਰਵਾਦ ਨਾਲ", "ਪਿਆਰ ਅਤੇ ਵਿਸ਼ਵਾਸ ਦਾ ਜਸ਼ਨ", "ਆਪਣੇ ਪਰਿਵਾਰਾਂ ਨਾਲ"],
  },
  other: {
    en: ["Together with their families", "With love and joy", "Two hearts, one celebration", "A day to remember", "With all our love", "Join us as we celebrate"],
    ur: ["اپنے خاندانوں کے ساتھ", "محبت اور خوشی کے ساتھ", "دو دل، ایک جشن"],
    hi: ["अपने परिवारों के साथ", "प्यार और खुशी के साथ", "दो दिल, एक जश्न"],
    bn: ["পরিবারের সঙ্গে", "ভালোবাসা ও আনন্দের সঙ্গে", "দুটি হৃদয়, একটি উৎসব"],
    ar: ["مع عائلاتنا", "بالحب والفرح", "قلبان واحتفال واحد"],
    ne: ["आफ्ना परिवारसँग", "माया र खुशीसाथ", "दुई मन, एउटा उत्सव"],
    pa: ["ਆਪਣੇ ਪਰਿਵਾਰਾਂ ਨਾਲ", "ਪਿਆਰ ਅਤੇ ਖ਼ੁਸ਼ੀ ਨਾਲ", "ਦੋ ਦਿਲ, ਇੱਕ ਜਸ਼ਨ"],
  },
};
const GT_DRESS_SUGGEST = {
  Mehndi: { en: ["Colourful traditional — bright greens, yellows and pinks", "Rang-birangi traditional", "Festive — bright colours"], ur: ["رنگ برنگی روایتی — ہرے، پیلے اور گلابی", "روایتی رنگین لباس"], hi: ["रंग-बिरंगी पारंपरिक — हरा, पीला और गुलाबी", "पारंपरिक रंगीन पोशाक"], bn: ["রঙিন ঐতিহ্যবাহী — সবুজ, হলুদ ও গোলাপি", "ঐতিহ্যবাহী রঙিন পোশাক"], ar: ["تقليدي ملوّن — أخضر وأصفر ووردي", "لباس تقليدي ملوّن"], ne: ["रंगीन परम्परागत — हरियो, पहेंलो र गुलाबी", "परम्परागत रंगीन पोशाक"], pa: ["ਰੰਗ-ਬਿਰੰਗਾ ਪਰੰਪਰਕ — ਹਰਾ, ਪੀਲਾ ਅਤੇ ਗੁਲਾਬੀ", "ਪਰੰਪਰਕ ਰੰਗੀਨ ਪਹਿਰਾਵਾ"] },
  Nikah: { en: ["Formal — sherwani / elegant dress", "Modest formal", "Traditional formal"], ur: ["رسمی — شیروانی / خوبصورت لباس", "شائستہ رسمی لباس"], hi: ["औपचारिक — शेरवानी / सुंदर पोशाक", "शालीन औपचारिक"], bn: ["আনুষ্ঠানিক — শেরওয়ানি / সুন্দর পোশাক", "শালীন আনুষ্ঠানিক"], ar: ["رسمي — شيرواني / فستان أنيق", "لباس رسمي محتشم"], ne: ["औपचारिक — शेरवानी / सुन्दर पोशाक", "शालीन औपचारिक"], pa: ["ਰਸਮੀ — ਸ਼ੇਰਵਾਨੀ / ਸੋਹਣਾ ਪਹਿਰਾਵਾ", "ਸ਼ਾਲੀਨ ਰਸਮੀ"] },
  Baraat: { en: ["Festive formal — lehenga / sherwani", "Bright festive"], ur: ["تہواری رسمی — لہنگا / شیروانی"], hi: ["उत्सव औपचारिक — लहंगा / शेरवानी"], bn: ["উৎসবের আনুষ্ঠানিক — লেহেঙ্গা / শেরওয়ানি"], ar: ["رسمي احتفالي — ليهنغا / شيرواني", "احتفالي زاهٍ"], ne: ["उत्सव औपचारिक — लेहेंगा / शेरवानी", "उज्यालो उत्सव"], pa: ["ਤਿਉਹਾਰੀ ਰਸਮੀ — ਲਹਿੰਗਾ / ਸ਼ੇਰਵਾਨੀ", "ਚਮਕਦਾਰ ਤਿਉਹਾਰੀ"] },
  Walima: { en: ["Formal evening — gown / suit", "Elegant evening wear"], ur: ["رسمی شام — گاؤن / سوٹ", "خوبصورت شام کا لباس"], hi: ["औपचारिक शाम — गाउन / सूट", "शानदार शाम की पोशाक"], bn: ["আনুষ্ঠানিক সন্ধ্যা — গাউন / স্যুট", "মার্জিত সন্ধ্যার পোশাক"], ar: ["رسمي مسائي — فستان / بدلة", "لباس مسائي أنيق"], ne: ["औपचारिक साँझ — गाउन / सुट", "सुरुचिपूर्ण साँझको पोशाक"], pa: ["ਰਸਮੀ ਸ਼ਾਮ — ਗਾਊਨ / ਸੂਟ", "ਸ਼ਾਨਦਾਰ ਸ਼ਾਮ ਦਾ ਪਹਿਰਾਵਾ"] },
  Haldi: { en: ["Yellow traditional", "Bright yellow"], ur: ["پیلی روایتی"], hi: ["पीली पारंपरिक"], bn: ["হলুদ ঐতিহ্যবাহী"], ar: ["تقليدي أصفر", "أصفر زاهٍ"], ne: ["पहेंलो परम्परागत", "उज्यालो पहेंलो"], pa: ["ਪੀਲਾ ਪਰੰਪਰਕ", "ਚਮਕਦਾਰ ਪੀਲਾ"] },
  Sangeet: { en: ["Glittering festive", "Sparkly party wear"], ur: ["چمکیلی تہواری"], hi: ["चमकदार उत्सव पोशाक"], bn: ["ঝলমলে উৎসবের পোশাক"], ar: ["احتفالي لامع", "لباس حفلة برّاق"], ne: ["चम्किलो उत्सव पोशाक", "झिलमिल पार्टी पोशाक"], pa: ["ਚਮਕਦਾਰ ਤਿਉਹਾਰੀ ਪਹਿਰਾਵਾ", "ਚਮਕੀਲਾ ਪਾਰਟੀ ਪਹਿਰਾਵਾ"] },
  Vivah: { en: ["Traditional — lehenga / sherwani", "Festive traditional"], ur: ["روایتی — لہنگا / شیروانی"], hi: ["पारंपरिक — लहंगा / शेरवानी"], bn: ["ঐতিহ্যবাহী — লেহেঙ্গা / শেরওয়ানি"], ar: ["تقليدي — ليهنغا / شيرواني", "تقليدي احتفالي"], ne: ["परम्परागत — लेहेंगा / शेरवानी", "उत्सव परम्परागत"], pa: ["ਪਰੰਪਰਕ — ਲਹਿੰਗਾ / ਸ਼ੇਰਵਾਨੀ", "ਤਿਉਹਾਰੀ ਪਰੰਪਰਕ"] },
  Birthday: { en: ["Party dress — smart casual", "Colourful party wear"], ur: ["پارٹی لباس — سمارٹ کیژول"], hi: ["पार्टी पोशाक — स्मार्ट कैज़ुअल"], bn: ["পার্টির পোশাক — স্মার্ট ক্যাজুয়াল"], ar: ["لباس حفلة — أنيق غير رسمي", "لباس حفلة ملوّن"], ne: ["पार्टी पोशाक — स्मार्ट क्याजुअल", "रंगीन पार्टी पोशाक"], pa: ["ਪਾਰਟੀ ਪਹਿਰਾਵਾ — ਸਮਾਰਟ ਕੈਜ਼ੂਅਲ", "ਰੰਗੀਨ ਪਾਰਟੀ ਪਹਿਰਾਵਾ"] },
  Aqiqah: { en: ["Soft pastels — modest dress", "Light colours"], ur: ["ہلکے رنگ — شائستہ لباس"], hi: ["हल्के रंग — शालीन पोशाक"], bn: ["হালকা রং — শালীন পোশাক"], ar: ["ألوان باستيل هادئة — لباس محتشم", "ألوان فاتحة"], ne: ["हल्का रंग — शालीन पोशाक", "हल्का रंगहरू"], pa: ["ਹਲਕੇ ਰੰਗ — ਸ਼ਾਲੀਨ ਪਹਿਰਾਵਾ", "ਹਲਕੇ ਰੰਗ"] },
  Engagement: { en: ["Smart formal", "Pastel formal"], ur: ["اسمارٹ رسمی"], hi: ["स्मार्ट औपचारिक"], bn: ["স্মার্ট আনুষ্ঠানিক"], ar: ["رسمي أنيق", "رسمي بألوان باستيل"], ne: ["स्मार्ट औपचारिक", "पेस्टल औपचारिक"], pa: ["ਸਮਾਰਟ ਰਸਮੀ", "ਪੇਸਟਲ ਰਸਮੀ"] },
  Corporate: { en: ["Business formal", "Smart business"], ur: ["کاروباری رسمی"], hi: ["व्यावसायिक औपचारिक"], bn: ["ব্যবসায়িক আনুষ্ঠানিক"], ar: ["رسمي للأعمال", "لباس أعمال أنيق"], ne: ["व्यावसायिक औपचारिक", "स्मार्ट व्यवसाय"], pa: ["ਕਾਰੋਬਾਰੀ ਰਸਮੀ", "ਸਮਾਰਟ ਕਾਰੋਬਾਰ"] },
  Ceremony: { en: ["Formal", "Smart formal"], ur: ["رسمی"], hi: ["औपचारिक"], bn: ["আনুষ্ঠানিক"], ar: ["رسمي", "رسمي أنيق"], ne: ["औपचारिक", "स्मार्ट औपचारिक"], pa: ["ਰਸਮੀ", "ਸਮਾਰਟ ਰਸਮੀ"] },
  Reception: { en: ["Formal evening", "Elegant evening wear"], ur: ["رسمی شام"], hi: ["औपचारिक शाम"], bn: ["আনুষ্ঠানিক সন্ধ্যা"], ar: ["رسمي مسائي", "لباس مسائي أنيق"], ne: ["औपचारिक साँझ", "सुरुचिपूर्ण साँझको पोशाक"], pa: ["ਰਸਮੀ ਸ਼ਾਮ", "ਸ਼ਾਨਦਾਰ ਸ਼ਾਮ ਦਾ ਪਹਿਰਾਵਾ"] },
};
const GT_VENUE_TYPES = ["Banquet hall", "Marquee / lawn", "Hotel ballroom", "Community hall", "Home garden", "Restaurant"];
function wordingSuggestions(religion, lang, fnName){
  const list = [...((GT_WORDING_SUGGEST[religion] || GT_WORDING_SUGGEST.other)[lang] || (GT_WORDING_SUGGEST[religion] || GT_WORDING_SUGGEST.other).en || [])];
  if (typeof GT_INVITE_LINES !== "undefined" && lang !== "en" && GT_INVITE_LINES[lang] && GT_INVITE_LINES[lang][fnName]) list.unshift(GT_INVITE_LINES[lang][fnName]);
  /* v8: the list is purely in the chosen card language — no English
     items appended after it. */
  return [...new Set(list)].slice(0, 8);
}
function dressCodeSuggestions(fnName, lang){
  const d = GT_DRESS_SUGGEST[fnName] || GT_DRESS_SUGGEST.Ceremony;
  return (d[lang] || d.en || []).slice(0, 4);
}
function dressCodeSuggestion(fnName, lang){
  const list = dressCodeSuggestions(fnName, lang);
  return list[0] || "";
}
async function venueSuggestions(city, country, lang){
  try {
    const d = await apiGet("/api/vendors?category=Venue&country=" + encodeURIComponent(country || "Pakistan"));
    const list = (d && d.ok && d.vendors) || [];
    const inCity = list.filter((v) => (v.city || "") === city);
    const rest = list.filter((v) => (v.city || "") !== city);
    return [...inCity, ...rest].slice(0, 8).map((v) => {
      const label = v.name + (v.area ? " — " + v.area : "") + " · " + (v.city || "");
      /* The suggestion label is card text: show it in the card language's
         script when one is picked. The stored value stays English — it is
         the venue's real name. */
      const shown = (lang && lang !== "en" && typeof gtTransliterate === "function") ? gtTransliterate(label, lang) : label;
      return { label: shown, value: v.name, address: v.area ? v.area + ", " + (v.city || "") : (v.city || "") };
    });
  } catch (e) { return []; }
}
/* A small "Suggestions" button next to a field: tap it, pick an option,
   and the field fills — the user can always edit or type their own. */
function wireSuggest(input, getOptions){
  if (!input || input._suggestWired) return;
  input._suggestWired = true;
  const wrap = document.createElement("span");
  wrap.className = "suggest-wrap";
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "suggest-btn"; btn.textContent = "✦ Suggestions";
  wrap.appendChild(btn);
  const list = document.createElement("div");
  list.className = "suggest-list"; list.hidden = true;
  wrap.appendChild(list);
  const hide = () => { list.hidden = true; };
  document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) hide(); });
  btn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (!list.hidden){ hide(); return; }
    list.innerHTML = `<div class="suggest-loading">Loading suggestions…</div>`;
    list.hidden = false;
    let opts = [];
    try { opts = await getOptions(); } catch (err) { opts = []; }
    if (!opts || !opts.length){ list.innerHTML = `<div class="suggest-empty">No suggestions for this field yet — type your own.</div>`; return; }
    list.innerHTML = opts.map((o, i) => { const label = typeof o === "string" ? o : (o.label || o.value); return `<button type="button" class="suggest-item" data-i="${i}">${esc(label)}</button>`; }).join("");
    list.querySelectorAll(".suggest-item").forEach((b) => b.addEventListener("click", () => {
      const o = opts[+b.dataset.i];
      const val = typeof o === "string" ? o : (o.value || o.label);
      input.value = val;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      if (o && o.address && input.dataset && input.dataset.addressFor){
        const addr = document.querySelector(`input[data-addr="${CSS.escape(input.dataset.addressFor)}"]`);
        if (addr && !addr.value) addr.value = o.address;
      }
      hide();
    }));
  });
}
/* When a template/design is applied, pre-fill the create form from the
   template's own defaults — wording, dress code, music, countdown — but
   never overwrite something the host already wrote. */
async function applyTemplateDefaults(w, theme, fnName){
  /* Fill EVERY function, not just the one the template was picked for:
     greeting + dress code for each sub-event from its own template
     defaults. Dates, times and venues are deliberately never filled —
     they are the host's own data and must never be invented. */
  const subs = wizardSubEvents(w);
  for (const s of subs){
    if (!s.greeting && typeof gtInviteLine === "function"){
      const line = gtInviteLine(w.religion, s.name, w.language || "en");
      if (line) setSub(w, s.name, { greeting: line });
    }
    if (!s.dressCode){
      const dc = dressCodeSuggestion(s.name, w.language || "en");
      if (dc) setSub(w, s.name, { dressCode: dc });
    }
  }
  if (!w.musicUrl){
    const track = await musicSuggestionFor(w.religion);
    if (track){ w.musicUrl = track.previewUrl; w.musicTitle = track.title; w.musicArtist = track.artist; }
  }
  if (w.countdown === undefined) w.countdown = true;
}
function go(hash){ location.hash = hash; }
function imgFor(name){ return EVENT_IMGS[name] || "/assets/hero-invite.webp"; }
function catImg(cat){ const c = HOME_CATS.find(x => x.cat === cat); return c ? c.img : "/assets/venue.jpg"; }
/* Service photos that never repeat the vendor's hero (category) photo:
   a service's own photo when it has one, otherwise a different photo
   from the same category's pool; "" when there is none — the card then
   shows no image instead of repeating the hero. */
const SERVICE_IMGS = {
  Venue: ["/assets/venue-garden.webp", "/assets/venue.jpg", "/assets/guests-celebration.webp"],
  Makeup: ["/assets/bride-blue.webp", "/assets/couple-pink.webp", "/assets/bridal-shower.webp"],
  Photography: ["/assets/couple-shaadi.webp", "/assets/hero-couple.jpg", "/assets/engagement.jpg"],
  Videography: ["/assets/guests-celebration.webp", "/assets/hero-couple.jpg"],
  Decor: ["/assets/decor-2.webp", "/assets/venue-garden.webp"],
  Catering: ["/assets/catering-2.webp", "/assets/guests-celebration.webp"],
  "Mehndi Artist": ["/assets/mehndi.webp", "/assets/bride-blue.webp"],
  "Car Rental": ["/assets/car-rental-2.webp", "/assets/car-rental-3.webp"],
  "Wedding Stationery": ["/assets/themes.jpg", "/assets/hero-invite.webp"],
  Music: ["/assets/qawwali.jpg", "/assets/sangeet.jpg"],
};
function svcImg(v, s, idx){
  const hero = catImg(v.category);
  if (s.imageUrl && s.imageUrl !== hero) return s.imageUrl;
  const pool = (SERVICE_IMGS[s.category || v.category] || ["/assets/guests-celebration.webp", "/assets/birthday-party.jpg", "/assets/hero-couple.jpg"]).filter(u => u !== hero);
  return pool.length ? pool[(idx || 0) % pool.length] : "";
}
/* Drag to reorder (mouse + touch, one code path via Pointer Events).
   Items need data-k="<key>" and a .drag-handle child. While dragging,
   the item is moved live in the DOM; onDrop fires once with the new key
   order, only when the order actually changed. The handle has
   touch-action:none, so a touch drag reorders instead of scrolling. */
function enableDragSort(container, opts){
  if (!container || container._gtSortBound) return;
  container._gtSortBound = true;
  let dragEl = null, startOrder = null;
  container.addEventListener("pointerdown", (e) => {
    const handle = e.target && e.target.closest ? e.target.closest(".drag-handle") : null;
    if (!handle) return;
    const item = handle.closest("[data-k]");
    if (!item || !container.contains(item)) return;
    e.preventDefault();
    dragEl = item;
    startOrder = Array.from(container.querySelectorAll("[data-k]")).map(x => x.dataset.k);
    dragEl.classList.add("dragging");
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
    /* Horizontal mode (data-horizontal="1"): tab bars reorder left/right
       instead of up/down. Vertical behaviour is unchanged. */
    const horiz = container.dataset.horizontal === "1";
    const onMove = (ev) => {
      if (!dragEl) return;
      ev.preventDefault();
      const rows = Array.from(container.querySelectorAll("[data-k]")).filter(x => x !== dragEl);
      const row = rows.find(x => { const r = x.getBoundingClientRect(); return horiz ? (ev.clientX >= r.left && ev.clientX <= r.right) : (ev.clientY >= r.top && ev.clientY <= r.bottom); });
      if (!row) return;
      const r = row.getBoundingClientRect();
      const before = horiz ? (ev.clientX - r.left) < r.width / 2 : (ev.clientY - r.top) < r.height / 2;
      container.insertBefore(dragEl, before ? row : row.nextSibling);
      container.querySelectorAll(".drag-over").forEach(x => x.classList.remove("drag-over"));
      row.classList.add("drag-over");
    };
    const onUp = () => {
      if (!dragEl) return;
      dragEl.classList.remove("dragging");
      container.querySelectorAll(".drag-over").forEach(x => x.classList.remove("drag-over"));
      const el = dragEl; dragEl = null;
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      const order = Array.from(container.querySelectorAll("[data-k]")).map(x => x.dataset.k);
      if (opts && typeof opts.onDrop === "function" && order.join("|") !== (startOrder || []).join("|")) opts.onDrop(order);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  });
}
/* Budget categories suited to each kind of event — the Budget tab shows
   the categories for the function being budgeted, not one flat list. */
const BUDGET_CATS = {
  wedding: ["Venue", "Catering", "Decor", "Photography", "Makeup", "Mehndi Artist", "Music", "Transport", "Invitations", "Gifts"],
  birthday: ["Cake", "Decor", "Food & Catering", "Photography", "Venue", "Entertainment", "Gifts", "Return Gifts"],
  aqiqah: ["Catering", "Decor", "Venue", "Photography", "Gifts", "Invitations"],
  corporate: ["Venue", "AV & Sound", "Catering", "Decor", "Photography", "Branding", "Gifts"],
  engagement: ["Venue", "Decor", "Catering", "Photography", "Rings & Gifts", "Invitations"],
  other: ["Venue", "Catering", "Decor", "Photography", "Gifts", "Invitations"],
};
function budgetCatsFor(fnName, eventType){
  const n = ((fnName || "") + " " + (eventType || "")).toLowerCase();
  if (/mehndi|nikah|baraat|walima|wedding|vivah|sangeet|haldi|qawwali/.test(n)) return BUDGET_CATS.wedding;
  if (/birthday/.test(n)) return BUDGET_CATS.birthday;
  if (/aqiqah|aqiqa/.test(n)) return BUDGET_CATS.aqiqah;
  if (/corporate|conference|seminar|office/.test(n)) return BUDGET_CATS.corporate;
  if (/engagement/.test(n)) return BUDGET_CATS.engagement;
  return BUDGET_CATS.other;
}

/* ---------- Mini card thumbnails (design picker + templates gallery) ----------
   A proper preview of what the card will look like: the design's own background
   gradient, image, motif, sample names in its font, and its layout. */
const MOTIF_GLYPH = { crescent:"☾", geometric:"◆", bulbs:"✦", mandala:"❀", sparkles:"✦", stars:"★", flowers:"❀", petals:"❋", rings:"◎", music:"♪", dove:"✦", cross:"✝", bells:"♪", hearts:"♥", diya:"✦", confetti:"✦", bubbles:"○", cake:"✦" };
const FONT_CSS = { script:"'Segoe Script','Brush Script MT',cursive", display:"Georgia,'Times New Roman',serif", elegant:"Georgia,serif", modern:"system-ui,-apple-system,sans-serif" };
function sampleNamesFor(cat){
  const c = String(cat || "");
  if (["Birthday"].includes(c)) return "Happy Birthday";
  if (c === "Aqiqah") return "Welcome, Baby";
  if (c === "Anniversary") return "Happy Anniversary";
  if (c === "Corporate") return "Annual Gala Night";
  if (c === "Bridal Shower") return "Bride To Be";
  if (c === "Qawwali Night") return "Qawwali Night";
  if (c === "Christening") return "Blessed Day";
  if (c === "Other") return "You're Invited";
  return "Ayesha & Ahmed";
}
/* Example names for placeholders, matched to the selected religion. */
const TITLE_NAMES = {
  muslim: { first: "Ayesha", second: "Ahmed", pair: "Ayesha & Ahmed" },
  hindu: { first: "Priya", second: "Arjun", pair: "Priya & Arjun" },
  christian: { first: "Mary", second: "John", pair: "Mary & John" },
  other: { first: "Ayesha", second: "Ahmed", pair: "Ayesha & Ahmed" },
};
/* Event title placeholder, dynamic by event type + religion. Placeholder
   only — it never fills the field's value. */
function titlePlaceholder(w){
  const n = TITLE_NAMES[(w && w.religion) || "muslim"] || TITLE_NAMES.muslim;
  const t = (w && w.eventType) || "";
  const ex = "e.g. ";
  switch (t){
    case "Wedding Bundle": return ex + n.pair + " — Wedding";
    case "Vivah Bundle": return ex + n.pair + " — Vivah";
    case "Celebration Bundle": return ex + n.pair + " — Celebration";
    case "Birthday": return ex + n.first + "'s 5th Birthday";
    case "Anniversary": return ex + n.pair + " — 10th Anniversary";
    case "Corporate": return ex + "AppsNation Annual Dinner";
    case "Engagement": return ex + n.pair + " — Engagement";
    case "Aqiqah": return ex + "Baby Ayaan's Aqiqah";
    case "Bridal Shower": return ex + n.first + "'s Bridal Shower";
    case "Mehndi": return ex + n.first + "'s Mehndi";
    case "Nikah": return ex + n.pair + " — Nikah";
    case "Baraat": return ex + n.pair + " — Baraat";
    case "Walima": return ex + n.pair + " — Walima";
    case "Haldi": return ex + n.first + "'s Haldi";
    case "Sangeet": case "Sangeet Night": return ex + n.pair + " — Sangeet Night";
    case "Qawwali Night": return ex + n.pair + " — Qawwali Night";
    case "Christening": return ex + "Baby John's Christening";
    case "Vivah": return ex + n.pair + " — Vivah";
    case "Other": return ex + n.pair + "'s Celebration";
    default: return ex + n.pair + " — Wedding";
  }
}
/* Host name placeholders, same names as the title. Host 2 is a co-host
   (not a partner) for single-person events. */
const SINGLE_HOST_TYPES = ["Birthday", "Aqiqah", "Bridal Shower", "Christening", "Haldi", "Mehndi", "Corporate"];
function hostPlaceholder(w, which){
  const n = TITLE_NAMES[(w && w.religion) || "muslim"] || TITLE_NAMES.muslim;
  if (which === 1) return "e.g. " + n.first;
  return SINGLE_HOST_TYPES.includes((w && w.eventType) || "") ? "Co-host name" : "e.g. " + n.second;
}
/* "About this celebration" placeholder, in the card language's script. */
const ABOUT_PLACEHOLDERS = {
  en: "A few words for your guests…",
  ur: "اپنے مہمانوں کے لیے چند الفاظ…",
  hi: "अपने मेहमानों के लिए कुछ शब्द…",
  bn: "আপনার অতিথিদের জন্য কয়েকটি কথা…",
  ar: "بضع كلمات لضيوفك…",
  ne: "आफ्ना पाहुनाहरूका लागि केही शब्द…",
  pa: "ਆਪਣੇ ਮਹਿਮਾਨਾਂ ਲਈ ਕੁਝ ਸ਼ਬਦ…",
};
/* Greeting placeholder: the first wording suggestion for that function,
   in the card language — so the example matches the language picked. */
function greetingPlaceholder(w, fnName){
  const list = wordingSuggestions(w.religion, w.language || "en", fnName);
  return list[0] ? "e.g. " + list[0] : "e.g. Together with their families…";
}
/* Occasion-aware labels (v8): wedding occasions keep bride/groom
   wording; every other occasion uses its own host/guest words. The
   split model stays for weddings — non-wedding occasions use a single
   guests field (w.guestCount), so saved wedding data never changes. */
function occasionLabels(w){
  const t = (w && w.eventType) || "";
  switch (t){
    case "Aqiqah": case "Christening": return { host1: "Host 1 (e.g. father)", host2: "Host 2 (e.g. mother / co-host)", guests: "Guests", salami: "Fixed gift amounts (optional)", split: false };
    case "Birthday": return { host1: "Host 1 (e.g. birthday person)", host2: "Host 2 (e.g. co-host)", guests: "Guests", salami: "Fixed gift amounts (optional)", split: false };
    case "Corporate": return { host1: "Host 1 (e.g. organiser)", host2: "Host 2 (e.g. co-organiser)", guests: "Guests / Attendees", salami: "Fixed gift amounts (optional)", split: false };
    case "Anniversary": return { host1: "Host 1 (e.g. wife)", host2: "Host 2 (e.g. husband / co-host)", guests: "Guests", salami: "Fixed gift amounts (optional)", split: false };
    case "Bridal Shower": return { host1: "Host 1 (e.g. bride)", host2: "Host 2 (e.g. co-host)", guests: "Guests", salami: "Fixed gift amounts (optional)", split: false };
    case "Other": case "Celebration Bundle": return { host1: "Host 1", host2: "Host 2 (e.g. co-host)", guests: "Guests", salami: "Fixed gift amounts (optional)", split: false };
    default: return { host1: "Host 1 (e.g. bride)", host2: "Host 2 (e.g. groom / co-host)", guests: "Guests", salami: "Fixed Salami / gift amounts (optional)", split: true };
  }
}
function guestTotal(w){
  const L = occasionLabels(w);
  if (L.split) return (+w.brideLimit || 0) + (+w.groomLimit || 0);
  /* Single field: an explicit guestCount wins; otherwise fall back to the
     old bride+groom total so resumed older events keep their 200. */
  if (w.guestCount != null) return +w.guestCount || 0;
  return (+w.brideLimit || 0) + (+w.groomLimit || 0);
}
function themeThumbHTML(t){
  /* Premium thumbnail (monogram, triple frame, washes) — premium.js. */
  if (typeof gtThemeThumbHTML === "function") return gtThemeThumbHTML(t);
  const names = sampleNamesFor(t.category);
  const font = FONT_CSS[t.font] || FONT_CSS.display;
  const fstyle = t.font === "elegant" ? "font-style:italic;" : "";
  const motif = MOTIF_GLYPH[t.motif] || "✦";
  const img = t.img ? `<img class="thumb-img" src="${esc(t.img)}" alt="" loading="lazy">` : "";
  const namesHtml = `<div class="th-names" style="font-family:${font};${fstyle}">${esc(names)}</div>`;
  const catHtml = `<div class="th-cat">${esc(t.category || "")}</div>`;
  const motifHtml = `<div class="th-motif" style="color:${esc(t.accent || "#C9A227")}">${motif}</div>`;
  const subHtml = `<div class="th-sub">Together with their families</div>`;
  let inner = "";
  if (t.layout === "split") inner = `<div class="th-split">${img}<div class="th-side">${motifHtml}${namesHtml}</div></div>`;
  else if (t.layout === "side") inner = `<div class="th-split"><div class="th-side">${motifHtml}${namesHtml}</div>${img}</div>`;
  else if (t.layout === "poster") inner = `${img}<div class="th-overlay"></div><div class="th-poster-text">${motifHtml}${namesHtml}${catHtml}</div>`;
  else if (t.layout === "banner") inner = `${motifHtml}${namesHtml}${img}`;
  else if (t.layout === "minimal") inner = `${motifHtml}${namesHtml}${catHtml}`;
  else inner = `${motifHtml}${namesHtml}${subHtml}${img}`; // classic, arch, frame
  return `<div class="thumb l-${esc(t.layout || "classic")}" style="background:${esc(t.bg || "#f5e6e8")};color:${esc(t.ink || "#111")}">${inner}</div>`;
}
const GALLERY_CATS = {
  muslim: ["Wedding Bundle","Mehndi","Nikah","Baraat","Walima","Qawwali Night","Engagement","Bridal Shower","Birthday","Aqiqah","Anniversary","Corporate","Other"],
  christian: ["Wedding Bundle","Ceremony","Reception","Christening","Engagement","Bridal Shower","Birthday","Anniversary","Corporate","Other"],
  hindu: ["Vivah Bundle","Haldi","Sangeet","Vivah","Reception","Sangeet Night","Engagement","Bridal Shower","Birthday","Anniversary","Corporate","Other"],
  other: ["Celebration Bundle","Ceremony","Reception","Engagement","Bridal Shower","Birthday","Anniversary","Corporate","Other"],
};
function firstDate(ev){
  const se = (ev.subEvents || []).find(s => s.enabled !== false && s.dateText);
  return se ? se.dateText : (ev.details && ev.details.date) || "";
}
function countdownParts(dateText){
  const d = new Date(dateText); if (isNaN(d)) return null;
  let ms = d - Date.now(); if (ms < 0) ms = 0;
  const days = Math.floor(ms / 864e5), hrs = Math.floor(ms % 864e5 / 36e5), min = Math.floor(ms % 36e5 / 6e4);
  return { days, hrs, min };
}
function confetti(){
  const box = $("#confetti"); box.innerHTML = "";
  const colors = ["#6d1220","#C9A227","#2F7DF6","#e8b4b8","#f6d365"];
  for (let i = 0; i < 48; i++){
    const p = document.createElement("i"); p.className = "confetti-piece";
    p.style.left = Math.random() * 100 + "%"; p.style.background = colors[i % colors.length];
    p.style.animationDelay = (Math.random() * 0.7) + "s"; p.style.transform = "rotate(" + (Math.random()*360) + "deg)";
    box.appendChild(p);
  }
  setTimeout(() => box.innerHTML = "", 4200);
}
function recentView(id, title){
  try { const r = JSON.parse(localStorage.getItem("gt_recent") || "[]").filter(x => x.id !== id); r.unshift({ id, title }); localStorage.setItem("gt_recent", JSON.stringify(r.slice(0, 8))); } catch(e){}
}
function getRecent(){ try { return JSON.parse(localStorage.getItem("gt_recent") || "[]"); } catch(e){ return []; } }

/* ---------- API ---------- */
async function api(path, opts){
  let res;
  try {
    res = await fetch(path, { credentials: "include", headers: { "Content-Type": "application/json" }, ...(opts || {}) });
  } catch (e) {
    /* A network failure (offline, Hostinger cold start / restart) must
       NEVER throw: every render awaits api(), and a throw there kills
       the whole page — blank screen on boot, or a permanent
       "Loading…" on Home / Profile / Messages. Callers get a plain
       {ok:false} and show their own honest error / empty state. */
    return { ok: false, error: "Could not reach the server. Please check your connection and try again." };
  }
  let data = null; try { data = await res.json(); } catch(e){ data = { ok: false, error: "Server returned an unexpected response." }; }
  if (!data.ok && res.status === 401) { /* caller decides; auth screens handle */ }
  return data;
}
const apiGet = p => api(p);
const apiPost = (p, body) => api(p, { method: "POST", body: JSON.stringify(body || {}) });
const apiPut = (p, body) => api(p, { method: "PUT", body: JSON.stringify(body || {}) });
const apiDel = (p, body) => api(p, { method: "DELETE", body: body ? JSON.stringify(body) : undefined });

async function loadMe(){
  let d = await apiGet("/api/auth/me");
  /* One retry on a network failure only: on a cold start the first
     request can fail while the server is still waking up, and a single
     retry restores the session instead of throwing the user back to
     the login screen. A real "not signed in" (401) is never retried. */
  if (d && !d.ok && d.error && /could not reach the server/i.test(d.error)) {
    await new Promise((r) => setTimeout(r, 1500));
    d = await apiGet("/api/auth/me");
  }
  user = d && d.ok && d.user ? d.user : null;
  if (user) applyTheme(user.country);
  return user;
}
/* Deep-link landing (Adina, 26 Nov 2026): when a signed-out user opens
   an invite/card/event link, remember the destination and go there after
   sign-in instead of always landing on Home. */
let pendingHash = "";
function goAfterAuth(){
  const dest = pendingHash && pendingHash.startsWith("#/") && !pendingHash.startsWith("#/login") && !pendingHash.startsWith("#/welcome") ? pendingHash : "#/home";
  pendingHash = "";
  go(dest);
}
function rememberHash(){
  const h = location.hash || "";
  if (h.startsWith("#/") && !h.startsWith("#/login") && !h.startsWith("#/welcome")) pendingHash = h;
}
function requireAuth(){
  if (!user){ rememberHash(); go("#/login"); return false; } return true;
}

/* ---------- shell: bottom nav ---------- */
/* Bottom nav is exactly 5 icons per role (Adina, 26 Nov 2026):
   Host:    Home / Create / Card / Plan / Profile.
   Provider: Home / Jobs / Orders / Messages / Profile.
   Guest:   Home / Card / Profile only — no Create, no Plan (v14).
   Dashboard goes to /admin (onboarding Dashboard card). */
const NAV_HOST = [
  { h: "#/home", ico: "⌂", l: "Home" }, { h: "#/create", ico: "＋", l: "Create" },
  { h: "#/card", ico: "✉", l: "Card" }, { h: "#/plan", ico: "✓", l: "Plan" }, { h: "#/profile", ico: "○", l: "Profile" },
];
const NAV_PROVIDER = [
  { h: "#/home", ico: "⌂", l: "Home" }, { h: "#/jobs", ico: "▤", l: "Jobs" },
  { h: "#/orders", ico: "▣", l: "Orders" }, { h: "#/messages", ico: "✉", l: "Messages" }, { h: "#/profile", ico: "○", l: "Profile" },
];
/* v14: guests get their own nav — Home, Card (invitation), Profile only.
   No Create, no Plan: guests may not create or plan events. */
const NAV_GUEST = [
  { h: "#/home", ico: "⌂", l: "Home" },
  { h: "#/card", ico: "✉", l: "Card" }, { h: "#/profile", ico: "○", l: "Profile" },
];
function renderNav(active){
  if (IS_ADMIN_PATH || !user){ nav.hidden = true; nav.innerHTML = ""; return; }
  const hash = location.hash || "#/home";
  if (hash.startsWith("#/invite") || hash.startsWith("#/login") || hash.startsWith("#/welcome") || hash.startsWith("#/onboarding") || hash.startsWith("#/story")){ nav.hidden = true; return; }
  nav.hidden = false;
  const NAV_ITEMS = user.role === "provider" ? NAV_PROVIDER : (user.role === "guest" ? NAV_GUEST : NAV_HOST);
  nav.innerHTML = NAV_ITEMS.map(n => {
    let h = n.h;
    /* v16: with no events the nav used to point Card/Plan at #/home, so
       tapping either looked dead — the page stayed on Home with no
       message. Both routes already render a proper empty state
       ("Create an event first…"), so point at them directly. */
    if (n.h === "#/card") h = cache.events && cache.events[0] ? "#/card/" + cache.events[0].id : "#/card";
    if (n.h === "#/plan") h = cache.events && cache.events[0] ? "#/plan/" + cache.events[0].id : "#/plan";
    const on = active === n.l || hash.startsWith(n.h) ? "on" : "";
    return `<a href="${h}" class="${on}"><span class="ico">${n.ico}</span>${n.l}</a>`;
  }).join("");
}

/* ---------- router ---------- */
window.addEventListener("hashchange", route);
function route(){
  const raw = ((location.hash || "").replace(/^#/, "").split("?")[0]) || "/home";
  const parts = raw.split("/").filter(Boolean);
  const seg = parts[0] || "home";
  window.scrollTo(0, 0);
  if (IS_ADMIN_PATH){ renderAdmin(); return; }
  if (seg === "invite"){ renderInvite(parts[1] || ""); return; }
  if (!user && seg !== "login" && seg !== "welcome"){ rememberHash(); renderWelcome(); return; }
  if (seg === "welcome") return renderWelcome();
  if (seg === "login") return renderAuth();
  if (seg === "onboarding") return renderOnboarding(parts[1] || 1);
  // Signed-in but never finished the welcome steps: nudge them once
  // when they land on Home (skippable, re-runnable from Profile).
  if (user && !user.onboarded && seg === "home") return renderOnboarding(1);
  // Role gating (Adina, 26 Nov 2026): providers never see the host
  // Create/Card/Plan flows; Jobs/Orders/Campaigns/vendor-setup are
  // provider-only. Invite/story links stay open to every role.
  if (user){
    if (user.role === "provider" && ["create", "card", "plan", "guests", "templates"].includes(seg)){ toast("Providers use Jobs and Orders — event planning lives in the Host view."); go("#/home"); return; }
    if (user.role !== "provider" && ["jobs", "orders", "vendor-setup", "campaigns"].includes(seg)){ go("#/home"); return; }
    if (user.role === "guest" && ["create", "plan", "guests", "templates"].includes(seg)){ toast("Guests can't create events — join with an invite code instead."); go("#/home"); return; }
  }
  if (seg === "home") return renderHome();
  if (seg === "jobs") return renderJobs();
  if (seg === "orders") return renderOrders();
  if (seg === "vendor-setup") return renderVendorSetup();
  if (seg === "campaigns") return renderCampaigns();
  if (seg === "greetings") return renderGreetings();
  if (seg === "print") return renderPrint(parts[1] || "");
  if (seg === "create") return renderCreate();
  if (seg === "templates") return renderTemplates();
  if (seg === "event") return renderCard(parts[1] || ""); // deep-link alias for #/event/:id
  if (seg === "card") return renderCard(parts[1] || "");
  if (seg === "story") return renderStory(parts[1] || "");
  if (seg === "guests") return renderGuests(parts[1] || "");
  if (seg === "vendors"){
    if (parts[1] && parts[2] === "payments") return renderVendorPayments(parts[1]);
    return parts[1] ? renderVendorProfile(parts[1]) : renderVendors();
  }
  if (seg === "payments"){
    if (parts[1]) return renderAdminUserPayments(parts[1]);
    return renderMyPayments();
  }
  if (seg === "plan") return renderPlan(parts[1] || "");
  if (seg === "messages") return renderMessages(parts[1] || "");
  /* v15: fresh navigation to #/profile always lands on Details — the
     module-level profileTab used to survive navigation, so the page
     showed Details while the pill still highlighted the old tab. */
  if (seg === "profile"){ profileTab = "details"; return renderProfile(); }
  if (seg === "deals") return renderDeals();
  renderHome();
}

/* ---------- Welcome, OTP login, onboarding (space screens 01–06) ---------- */
let onb = null; // onboarding answers, kept across the two steps
function startOnboarding(){
  if (!user) return;
  onb = { role: user.role || "host", country: user.country || "Pakistan", city: user.city || "Karachi", voiceLang: user.voiceLang || "english", goAdmin: false };
  go("#/onboarding/1");
}
/* Splash / Welcome (space 01): GetTogether logo + "Every Celebration,
   Together", real celebration photo banner, Get Started + "I already
   have an account", dots. Shown to signed-out first-time visitors;
   skipped when signed in. */
function renderWelcome(){
  renderNav();
  app.innerHTML = `<div class="rise">
  <div class="center" style="margin-top:26px">
    <img class="welcome-logo" src="/assets/gettogether-logo.png" alt="GetTogether — Every Celebration, Together">
    <p class="muted" style="max-width:280px;margin:10px auto 0">Beautiful digital invitations, guests, gifts and vendors — planned together, in one place.</p>
    <div class="photobanner"><img src="/assets/couple-shaadi.webp" alt="Couple celebrating at a wedding"><span class="cap">Mehndi · Shaadi · Walima</span></div>
    <div style="margin-top:22px;display:flex;flex-direction:column;gap:10px">
      <button class="btn" type="button" onclick="go('#/login')">Get Started</button>
      <button class="btn ghost" type="button" onclick="go('#/login')">I already have an account</button>
      <div class="dots"><i></i><i class="on"></i><i></i></div>
    </div>
  </div></div>`;
}
/* Login (space 02): photo banner, Continue with Google FIRST, phone +
   name, Continue, Terms & Privacy line, "No password needed". There is
   NO password field anywhere in app login — sign-in is OTP-only
   (Adina's decision, 26 Nov 2026). */
function renderAuth(){
  renderNav();
  app.innerHTML = `<div class="rise">
  <div class="photobanner"><img src="/assets/venue-hall.webp" alt="Decorated wedding hall"><span class="cap">Welcome to GetTogether</span></div>
  <div class="center" style="margin-top:12px">
    <img class="logo-mark" src="/assets/icon-192.png" alt="GetTogether" style="width:34px;height:34px">
    <h1 class="center" style="font-size:23px">Welcome back</h1>
    <p class="muted center">Sign in to plan, share and celebrate.</p>
  </div>
  <div class="card">
    <div id="google-box"></div>
    <div class="auth-divider"><span>or with your number</span></div>
    <div id="auth-err"></div>
    <form id="login-form">
      <div id="li-id-wrap">
        <label for="li-phone">Phone number</label>
        ${gtPhoneFieldHTML("li-phone")}
      </div>
      <p class="center small"><a href="#" id="li-use-email">Use email instead</a></p>
      <label for="li-name">Your name</label>
      <input id="li-name" required autocomplete="name" placeholder="e.g. Aisha Khan">
      <p class="muted small">We will send a 6-digit code to verify. New here? Your account is created from the name above.</p>
      <div class="btn-row"><button class="btn" type="submit">Continue</button></div>
    </form>
    <p class="muted center small" style="margin-top:12px">By continuing you agree to the <a href="/terms" target="_blank" rel="noopener">Terms &amp; Conditions</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>
  </div>
  <div class="card" style="background:var(--blush);border:none"><p class="small" style="color:var(--maroon);margin:0"><b>No password needed.</b> Google sign-in or a one-time code — nothing to remember.</p></div>
  </div>`;
  gtBindPhoneField("li-phone");
  let useEmail = false;
  $("#li-use-email").addEventListener("click", (e) => {
    e.preventDefault();
    useEmail = !useEmail;
    $("#li-id-wrap").innerHTML = useEmail
      ? `<label for="li-email">Email</label><input id="li-email" type="email" required autocomplete="email" placeholder="you@example.com">`
      : `<label for="li-phone">Phone number</label>${gtPhoneFieldHTML("li-phone")}`;
    if (!useEmail) gtBindPhoneField("li-phone");
    $("#li-use-email").textContent = useEmail ? "Use phone instead" : "Use email instead";
  });
  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const identifier = useEmail ? $("#li-email").value.trim() : $("#li-phone").value.trim();
    const name = $("#li-name").value.trim();
    if (!identifier || !name){ $("#auth-err").innerHTML = `<div class="err">Please enter your ${useEmail ? "email" : "phone number"} and your name.</div>`; return; }
    const d = await apiPost("/api/auth/request-otp", { identifier, purpose: "signin" });
    if (!d.ok){ $("#auth-err").innerHTML = `<div class="err">${esc(d.error || "Could not start sign-in. Please try again.")}</div>`; return; }
    renderOtpScreen({ identifier, name, purpose: "signin", needsEmail: !!d.needsEmail, devCode: d.code || null, onDone: (r) => { user = r.user || user; applyTheme(user.country); if (!user.onboarded) startOnboarding(); else { toast("Welcome back, " + (user.name || "") + "!"); cache.events = null; goAfterAuth(); } } });
  });
  (async () => {
    if (integrationConfig("google_signin").configured){
      try {
        await loadGoogleScript();
        window.google.accounts.id.initialize({ client_id: integrationConfig("google_signin").config.clientId, callback: async (resp) => {
          const d = await apiPost("/api/auth/google", { idToken: resp.credential });
          afterGoogleAuth(d);
        }});
        window.google.accounts.id.renderButton($("#google-box"), { theme: "outline", size: "large", text: "continue_with", width: "320" });
      } catch (e) { $("#google-box").innerHTML = `<div class="not-connected">Google sign-in could not be loaded. You can still sign in with a code below.</div>`; }
    } else {
      $("#google-box").innerHTML = `<div class="not-connected">Google sign-in is not connected yet — the app owner adds the Client ID in Dashboard → Integrations. You can still sign in with a code below.</div>`;
    }
  })();
}
/* Onboarding (space screens 04–05): Role → Country/City/Voice.
   Shown once after sign-up / Google-complete, stored per user
   (onboarded flag), skippable at every step, re-runnable from Profile.
   The answers are wired: role → home/nav, country → theme +
   venues/cities, voice → story-voice default. Religion is NOT asked
   here (Adina, 26 Nov 2026) — it is chosen per event at Create time. */
function renderOnboarding(step){
  if (!requireAuth()) return;
  if (!onb) onb = { role: user.role || "host", country: user.country || "Pakistan", city: user.city || "Karachi", voiceLang: user.voiceLang || "english" };
  step = Math.min(2, Math.max(1, Number(step) || 1));
  renderNav();
  const pct = step === 1 ? 50 : 100;
  const head = `<div class="onb-progress"><div class="onb-bar" style="width:${pct}%"></div></div><div class="dots onb-dots">${[1, 2].map((i) => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</div>`;
  const finish = async (skipped) => {
    const d = await apiPut("/api/me/profile", { role: onb.role, country: onb.country, city: onb.city, voiceLang: onb.voiceLang, onboarded: true });
    if (d.ok && d.profile) user = d.profile;
    applyTheme(onb.country);
    toast(skipped ? "No problem — you can change these any time from Profile." : "You're all set!");
    cache.events = null; goAfterAuth();
  };
  const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="26" height="26" aria-hidden="true">${inner}</svg>`;
  if (step === 1){
    /* v14: exactly three roles — Host, Guest, Provider. "Dashboard" is
       a view (reached at /admin), not a role, so it is no longer offered
       here; it used to share the "host" value and light up together with
       Host. */
    const roles = [
      { r: "host", t: "Host", s: "Plan and send invitations", icon: '<path d="M12 20.5C7 16.5 3 13.3 3 9.3 3 6.4 5.2 4.5 7.7 4.5c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.5 0 4.7 1.9 4.7 4.8 0 4-4 7.2-9 11.2z"/>' },
      { r: "guest", t: "Guest", s: "RSVP and send gifts", icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>' },
      { r: "provider", t: "Provider", s: "Offer services and get jobs", icon: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18"/>' },
    ];
    app.innerHTML = `<div class="rise">
    <div class="photobanner"><img src="/assets/guests-celebration.webp" alt="Guests celebrating together"><span class="cap">How will you use GetTogether?</span></div>
    ${head}
    <h1 class="center" style="margin-top:12px">What brings you here?</h1>
    <p class="muted center">Step 1 of 2 — pick the one that fits you best.</p>
    <div class="onb-grid">${roles.map((r) => `<button type="button" class="onb-card ${onb.role === r.r ? "on" : ""}" data-r="${r.r}"><span class="onb-ic">${svg(r.icon)}</span><b>${r.t}</b><span class="muted small">${r.s}</span></button>`).join("")}</div>
    <div class="btn-row"><button class="btn" type="button" id="onb-next">Continue</button></div>
    <div class="btn-row" style="margin-top:10px"><button class="btn ghost" type="button" id="onb-skip">Skip for now</button></div>
    </div>`;
    $$(".onb-card").forEach((b) => b.addEventListener("click", () => { onb.role = b.dataset.r; $$(".onb-card").forEach((x) => x.classList.toggle("on", x === b)); }));
    $("#onb-next").addEventListener("click", () => go("#/onboarding/2"));
    $("#onb-skip").addEventListener("click", () => finish(true));
  } else {
    const country = COUNTRIES.find((c) => c.name === onb.country) || COUNTRIES[0];
    app.innerHTML = `<div class="rise">
    <div class="photobanner"><img src="/assets/venue-hall.webp" alt="Decorated hall"><span class="cap">Where you celebrate</span></div>
    ${head}
    <h1 class="center" style="margin-top:12px">Where do you celebrate?</h1>
    <p class="muted center">Step 2 of 2 — this sets your theme, venues and cities.</p>
    <div class="card"><div id="onb-err"></div>
      <div class="btn-row"><button class="btn gold" type="button" id="onb-loc">Use my current location</button></div>
      <label for="onb-country">Country</label><select id="onb-country">${COUNTRIES.map((c) => `<option ${c.name === onb.country ? "selected" : ""}>${c.name}</option>`).join("")}</select>
      <label for="onb-city">City</label><select id="onb-city">${country.cities.map((c) => `<option ${c === onb.city ? "selected" : ""}>${c}</option>`).join("")}</select>
      <label>Story voice</label>
      <div class="chip-row" id="onb-voice">${[["english", "English voice"], ["urdu", "Urdu voice"], ["hindi", "Hindi voice"]].map(([v, t]) => `<button type="button" class="chip ${onb.voiceLang === v ? "on" : ""}" data-v="${v}">${t}</button>`).join("")}</div>
      <div class="btn-row"><button class="btn" type="button" id="onb-finish">Finish setup</button></div>
      <div class="btn-row" style="margin-top:10px"><button class="btn ghost" type="button" id="onb-back">Back</button><button class="btn ghost" type="button" id="onb-skip">Skip for now</button></div>
    </div></div>`;
    $("#onb-country").addEventListener("change", (e) => { const c = COUNTRIES.find((x) => x.name === e.target.value); onb.country = c.name; $("#onb-city").innerHTML = c.cities.map((x) => `<option>${x}</option>`).join(""); onb.city = c.cities[0]; });
    $("#onb-city").addEventListener("change", (e) => { onb.city = e.target.value; });
    $$("#onb-voice .chip").forEach((b) => b.addEventListener("click", () => { onb.voiceLang = b.dataset.v; $$("#onb-voice .chip").forEach((x) => x.classList.toggle("on", x === b)); }));
    $("#onb-loc").addEventListener("click", () => {
      if (!navigator.geolocation){ $("#onb-err").innerHTML = `<div class="err">Your device does not share its location. Please pick your city below.</div>`; return; }
      navigator.geolocation.getCurrentPosition((pos) => {
        let best = null, bestD = Infinity;
        for (const [city, lat, lng] of CITY_COORDS){ const d = Math.hypot(lat - pos.coords.latitude, lng - pos.coords.longitude); if (d < bestD){ bestD = d; best = city; } }
        if (best){ onb.city = best; const c = COUNTRIES.find((x) => x.cities.includes(best)); if (c){ onb.country = c.name; $("#onb-country").value = c.name; $("#onb-city").innerHTML = c.cities.map((x) => `<option ${x === best ? "selected" : ""}>${x}</option>`).join(""); } toast("Location set to " + best + "."); }
        else $("#onb-err").innerHTML = `<div class="err">Could not find a nearby city. Please pick your city below.</div>`;
      }, () => { $("#onb-err").innerHTML = `<div class="err">Location was not shared. Please pick your city below.</div>`; });
    });
    $("#onb-finish").addEventListener("click", () => finish(false));
    $("#onb-back").addEventListener("click", () => go("#/onboarding/1"));
    $("#onb-skip").addEventListener("click", () => finish(true));
  }
}
/* ---------- Home ---------- */
async function fetchEvents(force){
  if (!force && cache.events) return cache.events;
  const d = await apiGet("/api/events");
  cache.events = d && d.ok && Array.isArray(d.events) ? d.events : [];
  return cache.events;
}
async function fetchDrafts(force){
  if (!force && cache.drafts) return cache.drafts;
  const d = await apiGet("/api/drafts");
  cache.drafts = d && d.ok && Array.isArray(d.drafts) ? d.drafts : [];
  return cache.drafts;
}
function journeyDone(ev){
  const done = [!!ev, false, (ev && (ev.guestCount || 0)) > 0, (ev && (ev.confirmedCount || 0)) > 0, false, (ev && (ev.photoCount || 0)) > 0];
  return done;
}
async function renderHome(){
  if (!requireAuth()) return;
  if (user.role === "provider") return renderProviderHome();
  if (user.role === "guest") return renderGuestHome();
  renderNav("Home");
  app.innerHTML = `<div class="topbar"><img src="/assets/icon-192.png" alt=""><div class="brand">GetTogether<small>Every Celebration, Together</small></div><div class="avatar">${esc((user.name || "G")[0].toUpperCase())}</div></div>
  <div id="home-body"><div class="card">Loading your celebrations…</div></div>`;
  const [events, drafts] = await (async () => {
    /* Never leave "Loading your celebrations…" up forever: if the data
       calls fail, render the journey + Create with empty lists instead
       of a blank page. */
    try { return await Promise.all([fetchEvents(true), fetchDrafts(true)]); }
    catch (e) { return [[], []]; }
  })();
  let vendors = cache.vendors;
  if (!vendors){ const v = await apiGet("/api/vendors"); vendors = v && v.ok ? v.vendors : []; cache.vendors = vendors; }
  const invited = events.filter(e => e.role === "guest" || e.invited);
  const mine = events.filter(e => !invited.includes(e));
  const upNext = mine[0] || events[0];
  const jd = upNext ? journeyDone(upNext) : JOURNEY.map(() => false);
  const budgetFriendly = (vendors || []).filter(v => comparablePrice(v) > 0).sort((a, b) => comparablePrice(a) - comparablePrice(b)).slice(0, 6);
  /* Recently Viewed is local-only and never pruned: drop entries whose
     event no longer exists, so a deleted event never opens a dead card. */
  const recent = getRecent().filter(r => events.some(e => String(e.id) === String(r.id)));
  let ads = []; try { const a = await apiGet("/api/ads"); ads = a && a.ok ? a.ads : []; } catch(e){}
  const deals = (ads || []).slice(0, 4);
  const q = "";
  $("#home-body").innerHTML = `
  <h1>Hello, ${esc(user.name ? user.name.split(" ")[0] : "there")} 👋</h1>
  <p class="muted">Plan it, invite them, celebrate together.</p>
  <input id="home-search" type="search" placeholder="Search events, vendors, designs…" aria-label="Search">
  ${upNext ? `<div class="card upnext"><span class="pill upnext-pill">Up Next</span>
    <div class="upnext-row"><img src="${esc(upNext.cardImageUrl || imgFor(upNext.eventType))}" alt=""><div><div class="upnext-title">${esc(upNext.title)}</div>
    <div class="upnext-meta">${esc(fmtDate(firstDate(upNext)) || "Date to be set")} · ${esc(upNext.city || "")} ${esc(upNext.country || "")}</div></div></div>
    ${countdownParts(firstDate(upNext)) ? `<div class="countdown upnext-countdown"><div><b>${countdownParts(firstDate(upNext)).days}</b>days</div><div><b>${countdownParts(firstDate(upNext)).hrs}</b>hours</div><div><b>${countdownParts(firstDate(upNext)).min}</b>mins</div></div>` : ""}
    <div class="btn-row"><button class="btn upnext-open" onclick="go('#/card/${esc(upNext.id)}')">Open card</button><button class="btn ghost upnext-ghost" onclick="go('#/plan/${esc(upNext.id)}')">Plan</button></div></div>` : ""}
  <div class="card"><h2 style="margin-top:0">Your celebration journey</h2>
    <ul class="checklist">${JOURNEY.map((s, i) => `<li class="${jd[i] ? "done" : ""}"><span class="tick">${jd[i] ? "✓" : (i + 1)}</span><span><b>Step ${i + 1}:</b> ${esc(s)}</span></li>`).join("")}</ul>
    ${upNext ? "" : `<button class="btn" onclick="go('#/create')">Start your first event</button>`}
  </div>
  ${drafts.length ? `<div class="card"><h2 style="margin-top:0">Drafts</h2>${drafts.map(d => `<div class="event-row"><div style="flex:1"><div class="t">${esc(d.title || "Untitled draft")}</div><span class="muted small">Step ${d.step || 1} of ${d.totalSteps || 6} · ${esc(d.kind || "event")}</span></div><button class="btn small-btn" onclick="resumeDraft('${esc(d.id)}')">Resume</button><button class="btn ghost small-btn" onclick="deleteDraft('${esc(d.id)}')">Delete</button></div>`).join("")}</div>` : ""}
  <div class="card"><h2 style="margin-top:0">My Events</h2>
    ${mine.length ? mine.map(evCardRow).join("") : `<div class="empty">No events yet.<br><button class="btn small-btn" style="margin-top:10px" onclick="go('#/create')">Create an event</button></div>`}
  </div>
  <div class="card"><h2 style="margin-top:0">Events I'm Invited To</h2>
    ${invited.length ? invited.map(evCardRow).join("") : `<div class="empty">No invitations yet. When someone invites you, their event will appear here. You can also join with an invite code below.</div>
    <div class="btn-row"><button class="btn ghost" onclick="joinByCode()">Join with invite code</button></div>`}
  </div>
  <h2>Browse by category</h2>
  <div class="cat-grid">${HOME_CATS.map(c => `<a class="cat-circle" href="#/vendors?category=${encodeURIComponent(c.cat)}"><img src="${c.img}" alt="${esc(c.name)}" loading="lazy"><span>${esc(c.name)}</span></a>`).join("")}</div>
  <div class="card"><h2 style="margin-top:0">Card designs</h2>
  <p class="muted">100 ready-made card designs for every event — Mehndi, Nikah, Baraat, Walima, Birthday, Aqiqah and more. Look through them and start your event with the one you like.</p>
  <div class="btn-row"><button class="btn" onclick="go('#/templates')">Browse templates</button></div></div>
  <h2>Budget Friendly</h2>
  ${budgetFriendly.length ? `<div class="hscroll">${budgetFriendly.map(v => `<div class="tile" onclick="go('#/vendors/${esc(v.id)}')"><img src="${esc(v.services && v.services[0] && v.services[0].imageUrl || catImg(v.category))}" alt="" loading="lazy"><p>${esc(v.name)}</p><p class="muted small">${esc(v.city || "")} · ${vendorPrice(v)}</p></div>`).join("")}</div>` : `<div class="empty">No budget-friendly vendors listed yet. Check the vendor directory.</div>`}
  ${recent.length ? `<h2>Recently Viewed</h2><div class="hscroll">${recent.map(r => `<div class="tile" onclick="go('#/card/${esc(r.id)}')"><img src="/assets/hero-invite.webp" alt="" loading="lazy"><p>${esc(r.title)}</p></div>`).join("")}</div>` : ""}
  <h2>Deals</h2>
  ${deals.length ? `<div class="hscroll">${deals.map(a => `<div class="tile" onclick="adClick('${esc(String(a.id))}','${esc(a.vendor_id || "")}')"><img src="/assets/themes.jpg" alt="" loading="lazy"><p>${esc(a.headline || a.title || "Special offer")}</p><p class="muted small">${esc(a.city || "")}</p></div>`).join("")}</div><button class="btn ghost" onclick="go('#/deals')">See all deals</button>` : `<div class="empty">No deals right now. <a href="#/deals">Browse deals</a></div>`}
  <div class="btn-row"><button class="btn" onclick="go('#/create')">＋ Create an event</button><button class="btn ghost" onclick="go('#/vendors')">Find vendors</button><button class="btn ghost" onclick="go('#/templates')">Browse templates</button><button class="btn ghost" onclick="go('#/greetings')">Greeting cards</button><button class="btn ghost" onclick="go('#/messages')">Messages</button></div>
  <div class="page-end"></div>`;
  const hs = $("#home-search");
  if (hs) hs.addEventListener("change", () => { const v = hs.value.trim(); if (v) go("#/vendors?q=" + encodeURIComponent(v)); });
}
function evCardRow(e){
  const img = (e.subEvents && e.subEvents[0] && e.subEvents[0].cardImageUrl) || imgFor((e.subEvents && e.subEvents[0] && e.subEvents[0].name) || e.eventType || "");
  return `<div class="event-row" onclick="go('#/card/${esc(e.id)}')"><img src="${esc(img)}" alt="" loading="lazy"><div style="flex:1"><div class="t">${esc(e.title)}</div><span class="muted small">${esc(e.eventType || e.kind || "")} · ${esc(fmtDate(firstDate(e)) || "Date to be set")} · ${esc(e.city || "")}</span><br><span class="pill">${esc(String(e.guestCount || 0))} guests</span> <span class="pill gold">${esc(String(e.confirmedCount || 0))} confirmed</span></div><span aria-hidden="true">›</span></div>`;
}
async function resumeDraft(id){
  const drafts = await fetchDrafts(true);
  const d = drafts.find(x => String(x.id) === String(id));
  if (!d){ toast("Draft not found."); return; }
  if (d.kind === "signup"){ toast("That is a sign-up draft — please sign up again to continue it."); return; }
  try { wiz = JSON.parse(JSON.stringify(d.payload || {})); wiz.step = d.step || 1; wiz.draftId = d.id; wizOwner = user && user.id; } catch(e){ wiz = null; wizOwner = null; }
  if (!wiz){ toast("Could not open that draft."); return; }
  go("#/create");
}
async function deleteDraft(id){
  const d = await apiDel("/api/drafts/" + encodeURIComponent(id));
  /* v16: re-render the current view, not always Home — Delete is now also
     offered on the Profile → Drafts tab. */
  if (d.ok){ cache.drafts = null; toast("Draft deleted."); route(); } else toast(d.error || "Could not delete the draft.");
}
/* v15: in-app Join dialog. The native prompt() was fragile / blocked
   in cloud and headless browsers, so the "Join with invite code"
   button did nothing there. This dialog is plain HTML: a visible
   input + Join button, wired to the same /api/invite/join endpoint. */
async function joinByCode(){
  closeJoinDialog();
  const wrap = document.createElement("div");
  wrap.id = "gt-join-dialog";
  wrap.className = "gt-dialog-overlay";
  wrap.innerHTML = `<div class="gt-dialog card" role="dialog" aria-label="Join with invite code">
    <h2 style="margin-top:0">Join with invite code</h2>
    <p class="muted small">Enter the invite code from your invitation (for example GT-ABC123).</p>
    <form id="gt-join-form"><label for="gt-join-code">Invite code</label>
    <input id="gt-join-code" placeholder="GT-XXXXXX" autocomplete="off" required>
    <div class="btn-row"><button class="btn" type="submit">Join</button>
    <button class="btn ghost" type="button" id="gt-join-cancel">Cancel</button></div>
    <div id="gt-join-note"></div></form></div>`;
  document.body.appendChild(wrap);
  const input = wrap.querySelector("#gt-join-code");
  if (input) input.focus();
  wrap.querySelector("#gt-join-cancel").addEventListener("click", closeJoinDialog);
  wrap.addEventListener("click", (e) => { if (e.target === wrap) closeJoinDialog(); });
  wrap.addEventListener("keydown", (e) => { if (e.key === "Escape") closeJoinDialog(); });
  wrap.querySelector("#gt-join-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = input.value.trim().toUpperCase();
    if (!code) return;
    const d = await apiPost("/api/invite/join", { code });
    const note = wrap.querySelector("#gt-join-note");
    if (!d.ok){ if (note) note.innerHTML = `<div class="err">${esc(d.error || "That invite code was not recognised.")}</div>`; return; }
    /* v16: the join is persisted server-side now — drop the cached event
       list so Home re-fetches and the joined event appears under
       "Events I'm Invited To" without re-entering the code. */
    cache.events = null;
    toast("Invitation found: " + (d.title || ""));
    closeJoinDialog();
    if (d.token) go("#/invite/" + d.token);
  });
}
function closeJoinDialog(){
  const old = document.getElementById("gt-join-dialog");
  if (old) old.remove();
}

/* ---------- Role homes, Jobs & Orders (Adina, 26 Nov 2026) ----------
   Providers never see the host Create/Card/Plan flows: their home is
   jobs, orders, messages and their own services. Guests see only the
   events they are invited to. Hosts keep the existing home below. */
async function renderProviderHome(){
  renderNav("Home");
  app.innerHTML = `<div class="topbar"><img src="/assets/icon-192.png" alt=""><div class="brand">GetTogether<small>Every Celebration, Together</small></div><div class="avatar">${esc((user.name || "G")[0].toUpperCase())}</div></div>
  <div id="home-body"><div class="card">Loading your work…</div></div>`;
  const [jobsRes, appsRes, bookRes, vpRes] = await (async () => {
    try { return await Promise.all([apiGet("/api/jobs"), apiGet("/api/jobs/mine"), apiGet("/api/bookings"), apiGet("/api/vendor/profile")]); }
    catch (e) { return [{ ok: false }, { ok: false }, { ok: false }, { ok: false }]; }
  })();
  const jobs = jobsRes.ok ? (jobsRes.jobs || []) : [];
  const apps = appsRes.ok ? (appsRes.applications || []) : [];
  const bookings = bookRes.ok ? (bookRes.bookings || []) : [];
  const vp = vpRes.ok ? vpRes.profile : null;
  const openJobs = jobs.filter(j => j.status === "open");
  const hired = apps.filter(a => a.status === "hired");
  const confirmed = bookings.filter(b => b.status === "confirmed");
  $("#home-body").innerHTML = `
  <h1>Hello, ${esc(user.name ? user.name.split(" ")[0] : "there")}</h1>
  <p class="muted">Jobs, orders and messages — your work, in one place.</p>
  <div class="card"><h2 style="margin-top:0">Your services</h2>
    ${vp ? `<p><b>${esc(vp.businessName)}</b> ${vp.verified ? '<span class="pill">Verified</span>' : '<span class="pill gold">Pending verification</span>'}</p>
    <p class="muted small">${esc(vp.category || "")} · ${esc(vp.city || "")}${vp.tagline ? " · " + esc(vp.tagline) : ""}</p>
    ${vp.verified ? "" : `<p class="muted small">The Super Admin reviews new provider profiles before they go public.</p>`}
    <div class="btn-row"><button class="btn" onclick="go('#/vendor-setup')">Edit your services</button>${vp.verified ? `<button class="btn ghost" onclick="go('#/vendors/${esc(vp.vendorId)}')">View public profile</button>` : ``}</div>`
    : `<p class="muted">You have not set up your services yet. Add your business, services and prices so hosts can find and hire you.</p>
    <div class="btn-row"><button class="btn" onclick="go('#/vendor-setup')">Become a provider</button></div>`}
  </div>
  <div class="card"><h2 style="margin-top:0">Open jobs · ${openJobs.length}</h2>
    ${openJobs.length ? openJobs.slice(0, 3).map(j => `<div class="event-row"><div style="flex:1"><div class="t">${esc(j.title)}</div><span class="muted small">${esc(j.eventTitle || "")} · ${esc(j.city || "")}${j.budgetText ? " · " + esc(j.budgetText) : ""}</span></div><button class="btn small-btn" onclick="go('#/jobs')">View</button></div>`).join("") : `<div class="empty">No open jobs right now. New jobs from hosts will appear here.</div>`}
    <div class="btn-row"><button class="btn" onclick="go('#/jobs')">See all jobs</button></div>
  </div>
  <div class="card"><h2 style="margin-top:0">Orders</h2>
    <p class="muted">${confirmed.length} confirmed order${confirmed.length === 1 ? "" : "s"} · ${hired.length} job${hired.length === 1 ? "" : "s"} hired · ${apps.length} application${apps.length === 1 ? "" : "s"} sent</p>
    <div class="btn-row"><button class="btn" onclick="go('#/orders')">See orders</button><button class="btn ghost" onclick="go('#/messages')">Messages</button></div>
  </div>
  <div class="card"><h2 style="margin-top:0">Grow your business</h2>
    <p class="muted small">Run an ad campaign to reach more hosts in your city — from PKR 300 a day.</p>
    <div class="btn-row"><button class="btn" onclick="go('#/campaigns')">My campaigns</button></div>
  </div>
  <div class="page-end"></div>`;
}
async function renderGuestHome(){
  renderNav("Home");
  app.innerHTML = `<div class="topbar"><img src="/assets/icon-192.png" alt=""><div class="brand">GetTogether<small>Every Celebration, Together</small></div><div class="avatar">${esc((user.name || "G")[0].toUpperCase())}</div></div>
  <div id="home-body"><div class="card">Loading your invitations…</div></div>`;
  let events = [];
  try { events = await fetchEvents(true); } catch (e) { events = []; }
  const invited = events.filter(e => e.role === "guest" || e.invited);
  $("#home-body").innerHTML = `
  <h1>Hello, ${esc(user.name ? user.name.split(" ")[0] : "there")}</h1>
  <p class="muted">Events you are invited to — RSVP, send gifts and share photos.</p>
  <div class="card"><h2 style="margin-top:0">Events I'm Invited To</h2>
    ${invited.length ? invited.map(evCardRow).join("") : `<div class="empty">No invitations yet. When someone invites you, their event will appear here. You can also join with an invite code below.</div>
    <div class="btn-row"><button class="btn ghost" onclick="joinByCode()">Join with invite code</button></div>`}
  </div>
  <div class="card"><h2 style="margin-top:0">Browse</h2>
    <p class="muted small">Look through vendors and deals for ideas for your own celebrations.</p>
    <div class="btn-row"><button class="btn ghost" onclick="go('#/vendors')">Find vendors</button><button class="btn ghost" onclick="go('#/deals')">Deals</button><button class="btn ghost" onclick="go('#/greetings')">Greeting cards</button></div>
  </div>
  <div class="page-end"></div>`;
}
let jobPage = 1;
async function renderJobs(){
  if (!requireAuth()) return;
  renderNav("Jobs");
  app.innerHTML = `<h1>Jobs</h1><p class="muted">Open jobs from hosts — apply with your price. Hosts hire from the applications they get.</p><div class="card">Loading jobs…</div>`;
  const d = await apiGet("/api/jobs");
  const jobs = d.ok ? (d.jobs || []).filter(j => j.status === "open") : [];
  const per = 12, pages = Math.max(1, Math.ceil(jobs.length / per));
  if (jobPage > pages) jobPage = pages;
  const slice = jobs.slice((jobPage - 1) * per, jobPage * per);
  app.innerHTML = `<h1>Jobs</h1><p class="muted">${jobs.length} open job${jobs.length === 1 ? "" : "s"} · Page ${jobPage} of ${pages}</p>
  ${slice.length ? slice.map(j => `<div class="card"><b>${esc(j.title)}</b> <span class="pill">${esc(j.category || "")}</span>
    <p class="muted small">${esc(j.eventTitle || "")} · ${esc(j.city || "")}${j.budgetText ? " · Budget: " + esc(j.budgetText) : ""}</p>
    ${j.description ? `<p>${esc(j.description)}</p>` : ""}
    <div id="job-apply-${esc(String(j.id))}"></div>
    <div class="btn-row"><button class="btn small-btn" data-apply="${esc(String(j.id))}" type="button">Apply for this job</button></div></div>`).join("") : `<div class="empty">No open jobs right now. Check back soon — new jobs from hosts appear here.</div>`}
  ${pages > 1 ? `<div class="pager"><button class="btn ghost small-btn" id="job-prev" ${jobPage <= 1 ? "disabled" : ""}>‹ Prev</button><span class="small">Page ${jobPage} of ${pages}</span><button class="btn ghost small-btn" id="job-next" ${jobPage >= pages ? "disabled" : ""}>Next ›</button></div>` : ""}
  <div class="page-end"></div>`;
  const pv = $("#job-prev"), nx = $("#job-next");
  if (pv) pv.addEventListener("click", () => { jobPage = Math.max(1, jobPage - 1); renderJobs(); });
  if (nx) nx.addEventListener("click", () => { jobPage = jobPage + 1; renderJobs(); });
  $$("[data-apply]").forEach(b => b.addEventListener("click", () => {
    const host = $("#job-apply-" + b.dataset.apply);
    if (!host || host.innerHTML) return;
    host.innerHTML = `<label>Your pitch (optional)</label><textarea id="job-pitch-${esc(b.dataset.apply)}" rows="2" placeholder="A short note to the host — experience, what you offer"></textarea>
    <label>Your price</label><input id="job-price-${esc(b.dataset.apply)}" placeholder="e.g. PKR 50,000">
    <div class="btn-row"><button class="btn small-btn" type="button" id="job-send-${esc(b.dataset.apply)}">Send application</button></div><div id="job-note-${esc(b.dataset.apply)}"></div>`;
    $("#job-send-" + b.dataset.apply).addEventListener("click", async () => {
      const pitch = ($("#job-pitch-" + b.dataset.apply) || {}).value || "";
      const priceText = ($("#job-price-" + b.dataset.apply) || {}).value || "";
      const r = await apiPost("/api/jobs/" + encodeURIComponent(b.dataset.apply) + "/apply", { pitch, priceText });
      const note = $("#job-note-" + b.dataset.apply);
      if (r.ok){ if (note) note.innerHTML = `<div class="ok-note">Application sent — the host will review it.</div>`; b.disabled = true; b.textContent = "Applied"; toast("Application sent."); }
      else if (note) note.innerHTML = `<div class="err">${esc(r.error || "Could not send the application.")}</div>`;
    });
  }));
}
let orderTab = "applications";
async function renderOrders(){
  if (!requireAuth()) return;
  renderNav("Orders");
  app.innerHTML = `<h1>Orders</h1><div class="card">Loading orders…</div>`;
  const [appsRes, bookRes] = await (async () => {
    try { return await Promise.all([apiGet("/api/jobs/mine"), apiGet("/api/bookings")]); }
    catch (e) { return [{ ok: false }, { ok: false }]; }
  })();
  const apps = appsRes.ok ? (appsRes.applications || []) : [];
  const bookings = bookRes.ok ? (bookRes.bookings || []) : [];
  const pill = (st) => `<span class="pill ${st === "hired" || st === "confirmed" ? "gold" : ""}">${esc(st || "")}</span>`;
  app.innerHTML = `<h1>Orders</h1>
  <p class="muted small">Payments happen in cash, outside the app — the host pays you directly (cash, JazzCash, EasyPaisa or bank). No commission is taken.</p>
  <div class="fn-tabs">${[["applications", "My applications"], ["confirmed", "Confirmed orders"]].map(([k, l]) => `<button type="button" class="fn-tab${orderTab === k ? " on" : ""}" data-ot="${k}">${l}</button>`).join("")}</div>
  <div class="pf-panel" data-ot="applications" ${orderTab === "applications" ? "" : "hidden"}>
    ${apps.length ? apps.map(a => `<div class="card"><b>${esc(a.jobTitle || "Job")}</b> ${pill(a.status)}
    <p class="muted small">${esc(a.eventTitle || "")} · ${esc(a.eventCity || a.city || "")} · ${esc(a.category || "")}</p>
    ${a.priceText ? `<p>Your price: <b>${esc(a.priceText)}</b></p>` : ""}
    ${a.pitch ? `<p class="muted small">“${esc(a.pitch)}”</p>` : ""}
    <p class="muted small">Job ${esc(a.jobStatus || "")} · Applied ${a.createdAt ? esc(fmtDate(a.createdAt)) : ""}</p></div>`).join("") : `<div class="empty">No applications yet. Apply for an open job from the Jobs tab.</div>`}
  </div>
  <div class="pf-panel" data-ot="confirmed" ${orderTab === "confirmed" ? "" : "hidden"}>
    ${bookings.length ? bookings.map(b => `<div class="card"><b>${esc(b.vendor_name || "")}</b> ${pill(b.status)}
    <p class="muted small">${esc(b.category || "")} · ${esc(b.city || "")} · ${esc(b.price || "")}</p></div>`).join("") : `<div class="empty">No confirmed orders yet. When a host hires you, the order appears here.</div>`}
  </div>
  <div class="page-end"></div>`;
  $$("[data-ot]").forEach(b => b.addEventListener("click", () => {
    orderTab = b.dataset.ot;
    $$("[data-ot]").forEach(x => x.classList.toggle("on", x === b));
    $$(".pf-panel[data-ot]").forEach(x => { x.hidden = x.dataset.ot !== orderTab; });
  }));
}
/* ---------- Templates gallery ---------- */
let gal = null; // { religion, category, query, page, detail }
function useTemplateDesign(t){
  // Start Create with this design pre-selected for its function.
  wiz = newWizard();
  wizOwner = user && user.id;
  wiz.religion = t.religion || (user && user.religion) || "muslim";
  const bundleFns = BUNDLES[wiz.religion] || BUNDLES.muslim;
  const isBundleCat = /Bundle$/.test(t.category || "");
  if (isBundleCat || bundleFns.includes(t.category)){
    wiz.kind = "bundle"; wiz.eventType = BUNDLE_LABEL[wiz.religion] || "Wedding Bundle";
  } else {
    wiz.kind = "single"; wiz.eventType = t.category || "Birthday";
  }
  wiz.title = (t.category || "Celebration") + " Celebration";
  wiz.subEvents = wizardSubEvents(wiz);
  const targetFn = isBundleCat ? bundleFns[0] : (t.category || "Birthday");
  wiz.perTheme[targetFn] = t.id;
  /* Store the design's own colours on the function so the card renders
     in its true palette (not the flat beige fallback). */
  setSub(wiz, targetFn, { themeId: t.id, cardBg: t.bg, cardAccent: t.accent, cardInk: t.ink });
  /* The template's own defaults pre-fill the empty fields — wording,
     dress code, music, countdown — so the form is ready, not empty. */
  applyTemplateDefaults(wiz, t, targetFn);
  wiz.step = 5; wiz.themeFilter = targetFn; wiz.themePage = 1;
  toast("Design selected — finish the details and create your event.");
  go("#/create");
}
async function renderTemplates(){
  if (!requireAuth()) return;
  renderNav("Home");
  if (!gal) gal = { religion: (user && user.religion) || "muslim", category: "", query: "", page: 1, detail: null };
  const g = gal;
  const cats = GALLERY_CATS[g.religion] || GALLERY_CATS.muslim;
  if (!g.category) g.category = cats[0];
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back to Home</button>
  <h1>Card designs</h1>
  <p class="muted">Ready-made templates — 100 designs for every event. Tap one to see it, then use it for your event.</p>
  <div id="gal-body"><div class="card">Loading designs…</div></div>`;
  const draw = async () => {
    const key = g.religion + "|" + g.category;
    if (!cache.themes[key]){
      const d = await apiGet("/api/themes?religion=" + encodeURIComponent(g.religion) + "&category=" + encodeURIComponent(g.category));
      cache.themes[key] = d && d.ok ? d.themes : [];
    }
    let list = cache.themes[key] || [];
    if (g.query) list = list.filter(t => (t.name + " " + (t.desc || "")).toLowerCase().includes(g.query.toLowerCase()));
    const body = $("#gal-body"); if (!body) return;
    if (g.detail){
      const t = g.detail;
      body.innerHTML = `
      <div class="theme-card big">${themeThumbHTML(t)}</div>
      <div class="card"><h2 style="margin-top:0">${esc(t.name)}</h2>
      <p class="muted">${esc(t.desc || "")}</p>
      <p><span class="pill">${esc(t.religion || "")}</span> <span class="pill">${esc(t.category || "")}</span> <span class="pill">${esc(t.variant || t.layout || "")}</span>${t.familyLabel ? ` <span class="pill gold">${esc(t.familyLabel)}</span>` : ""}${t.premium ? ' <span class="pill gold">Premium</span>' : ""}</p>
      <div class="btn-row"><button class="btn" id="gal-use">Use this design</button><button class="btn ghost" id="gal-back">Back to templates</button></div></div>`;
      $("#gal-use").addEventListener("click", () => useTemplateDesign(t));
      $("#gal-back").addEventListener("click", () => { g.detail = null; draw(); });
      return;
    }
    const per = 12, pages = Math.max(1, Math.ceil(list.length / per));
    const page = Math.min(g.page, pages);
    const slice = list.slice((page - 1) * per, page * per);
    body.innerHTML = `
    <label>Religion</label>
    <div class="chip-row" id="gal-rel">${RELIGIONS.map(r => `<button type="button" class="chip ${g.religion === r.v ? "on" : ""}" data-v="${r.v}">${r.l}</button>`).join("")}</div>
    <label>Event</label>
    <div class="cat-list" id="gal-cat" role="listbox" aria-label="Categories">${cats.map(c => `<button type="button" class="cat-row ${g.category === c ? "on" : ""}" data-v="${esc(c)}" role="option"><span>${esc(c)}</span><span class="cnt">100 designs</span><span class="arr">›</span></button>`).join("")}</div>
    <input id="gal-q" type="search" placeholder="Search designs…" value="${esc(g.query)}">
    ${list.length ? `
      <p class="small muted" style="margin-top:10px">${list.length} designs · Page ${page} of ${pages}</p>
      <div class="theme-grid">${slice.map(t => `<button type="button" class="theme-card" data-tid="${esc(t.id)}">${themeThumbHTML(t)}<div class="tb"><b>${esc(t.name)}</b><span class="muted small">${esc(t.desc || t.motif || "")}</span><br><span class="pill">${esc(t.variant || t.layout || "")}</span>${t.familyLabel ? ` <span class="pill gold">${esc(t.familyLabel)}</span>` : ""}${t.premium ? ' <span class="pill gold">Premium</span>' : ""}</div></button>`).join("")}</div>
      <div class="pager"><button class="btn ghost small-btn" id="gal-prev" ${page <= 1 ? "disabled" : ""}>‹ Prev</button><span class="small">Page ${page} / ${pages}</span><button class="btn ghost small-btn" id="gal-next" ${page >= pages ? "disabled" : ""}>Next ›</button></div><div class="page-end"></div>`
      : `<div class="empty">No designs found for this search. Try a different word or event.</div>`}`;
    $$("#gal-rel .chip").forEach(b => b.addEventListener("click", () => { g.religion = b.dataset.v; g.category = ""; g.page = 1; g.detail = null; renderTemplates(); }));
    $$("#gal-cat .cat-row").forEach(b => b.addEventListener("click", () => { g.category = b.dataset.v; g.page = 1; g.detail = null; draw(); }));
    let galQTimer = null;
    $("#gal-q").addEventListener("input", () => { clearTimeout(galQTimer); galQTimer = setTimeout(() => { g.query = $("#gal-q").value; g.page = 1; draw(); /* draw() rebuilds the search box — hand focus back so typing continues */ const q = $("#gal-q"); if (q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 180); });
    const pv = $("#gal-prev"), nx = $("#gal-next");
    if (pv) pv.addEventListener("click", () => { g.page = Math.max(1, page - 1); draw(); });
    if (nx) nx.addEventListener("click", () => { g.page = page + 1; draw(); });
    $$("#gal-body .theme-card").forEach(c => c.addEventListener("click", () => {
      const t = (cache.themes[g.religion + "|" + g.category] || []).find(x => x.id === c.dataset.tid);
      if (!t) return;
      g.detail = t; draw();
    }));
  };
  draw();
}

/* ---------- Create event wizard ---------- */
const CREATE_STEPS = ["Event","Details","Hosts & Guests","Wording","Design","Preview"];
function newWizard(){
  /* v8: city starts EMPTY — no profile/city default pre-fills the venue
     step. guestCount is the single guests field for non-wedding
     occasions; brideLimit/groomLimit stay for weddings. */
  /* v14: kind defaults to "bundle", so the bundle type is the default
     choice too — the chip used to look selected while eventType was
     empty, so Next failed until the card below was also tapped. */
  const rel = (user && user.religion) || "muslim";
  return { step: 1, kind: "bundle", religion: rel, eventType: BUNDLE_LABEL[rel] || "Wedding Bundle", title: "", city: "", country: (user && user.country) || "Pakistan", host1: (user && user.name) || "", host2: "", host1Card: "", host2Card: "", language: "en", musicUrl: "", musicTitle: "", musicArtist: "", countdown: true, description: "", brideLimit: 100, groomLimit: 100, guestCount: null, salami: [], subEvents: [], themePage: 1, themeQuery: "", themeFilter: "", draftId: null, perTheme: {} };
}
function wizardSubEvents(w){
  const names = w.kind === "bundle" ? (BUNDLES[w.religion] || BUNDLES.muslim) : (w.eventType ? [w.eventType] : []);
  const fresh = (n) => ({ name: n, dateText: "", timeText: "", venue: "", venueAddress: "", venueLat: null, venueLng: null, themeId: "", greeting: "", enabled: true });
  /* Keep the host's own order (drag to reorder in the Functions step):
     saved functions first, in saved order, then any new ones. */
  const saved = (w.subEvents || []).filter(s => names.includes(s.name));
  const have = new Set(saved.map(s => s.name));
  return [...saved, ...names.filter(n => !have.has(n)).map(fresh)];
}
function setSub(w, name, patch){
  const list = wizardSubEvents(w);
  const i = list.findIndex(s => s.name === name);
  if (i >= 0) list[i] = { ...list[i], ...patch };
  w.subEvents = list;
}
function renderCreate(){
  if (!requireAuth()) return;
  renderNav("Create");
  /* v21 follow-up: re-initialise whenever the signed-in user changes, so
     a fresh account's wizard never inherits the previous account's draft. */
  if (!wiz || wizOwner !== (user && user.id)){ wiz = newWizard(); wizOwner = user && user.id; }
  const w = wiz, step = w.step;
  const subs = wizardSubEvents(w);
  app.innerHTML = `
  <button class="backlink" onclick="go('#/home')">‹ Back to Home</button>
  <h1>Create an event</h1>
  <p class="step-label">Step ${step} of 6 — ${CREATE_STEPS[step - 1]}</p>
  <div class="progress"><i style="width:${Math.round(step / 6 * 100)}%"></i></div>
  <div id="wiz-err"></div><div id="wiz-note"></div>
  <div class="card" id="wiz-body"></div>
  <div class="btn-row">
    ${step > 1 ? `<button class="btn ghost" id="wiz-back">Back</button>` : `<button class="btn ghost" onclick="go('#/home')">Cancel</button>`}
    <button class="btn ghost" id="wiz-skip" type="button">Skip</button>
    ${step < 6 ? `<button class="btn" id="wiz-next">Next</button>` : `<button class="btn gold" id="wiz-create">Create event</button>`}
  </div>
  <button class="btn ghost" id="wiz-save" style="margin-top:10px">Save Draft — Step ${step} of 6</button>
  <div class="page-end"></div>`;
  const body = $("#wiz-body");
  const err = m => { $("#wiz-err").innerHTML = m ? `<div class="err">${esc(m)}</div>` : ""; };

  if (step === 1){
    body.innerHTML = `
    <label>Religion</label>
    <div class="chip-row" id="w-rel">${RELIGIONS.map(r => `<button type="button" class="chip ${w.religion === r.v ? "on" : ""}" data-v="${r.v}">${r.l}</button>`).join("")}</div>
    <label>Card language</label>
    <p class="muted small">The card and story will be written in this language. The app itself stays in English.</p>
    <div class="chip-row" id="w-lang">${GT_LANG_LIST.map(l => `<button type="button" class="chip ${w.language === l.id ? "on" : ""}" data-v="${l.id}">${esc(l.name)}</button>`).join("")}</div>
    <label>What are you celebrating?</label>
    <div class="chip-row" id="w-kind"><button type="button" class="chip ${w.kind === "bundle" ? "on" : ""}" data-v="bundle">${esc(BUNDLE_LABEL[w.religion] || "Wedding Bundle")}</button><button type="button" class="chip ${w.kind === "single" ? "on" : ""}" data-v="single">Single event</button></div>
    <div id="w-types" class="opt-grid">
      ${(w.kind === "bundle" ? [{ n: BUNDLE_LABEL[w.religion], img: imgFor(BUNDLES[w.religion][0]) }] : SINGLES[w.religion].map(n => ({ n, img: imgFor(n) }))).map(t => `<button type="button" class="opt ${w.eventType === t.n ? "on" : ""}" data-t="${esc(t.n)}"><img src="${t.img}" alt="" loading="lazy"><b>${esc(t.n)}</b>${w.kind === "bundle" ? `<span class="muted small">${esc(BUNDLES[w.religion].join(" · "))}</span>` : ""}</button>`).join("")}
    </div>
    <label for="w-title">Event title</label><input id="w-title" value="${esc(w.title)}" placeholder="${esc(titlePlaceholder(w))}">`;
    $$("#w-rel .chip").forEach(b => b.addEventListener("click", () => { w.religion = b.dataset.v; /* v14: keep the bundle choice in step with the religion — the bundle chip stays the single selection. */ w.eventType = w.kind === "bundle" ? (BUNDLE_LABEL[w.religion] || "Wedding Bundle") : ""; w.subEvents = []; renderCreate(); }));
    $$("#w-lang .chip").forEach(b => b.addEventListener("click", () => { w.language = b.dataset.v; $$("#w-lang .chip").forEach(x => x.classList.toggle("on", x === b)); }));
    $$("#w-kind .chip").forEach(b => b.addEventListener("click", () => { w.kind = b.dataset.v; /* v14: tapping "Wedding Bundle" IS the choice — the bundle type is selected at once, not only when the card below is also tapped. */ w.eventType = b.dataset.v === "bundle" ? (BUNDLE_LABEL[w.religion] || "Wedding Bundle") : ""; w.subEvents = []; renderCreate(); }));
    $$("#w-types .opt").forEach(b => b.addEventListener("click", () => { w.eventType = b.dataset.t; $$("#w-types .opt").forEach(x => x.classList.toggle("on", x === b)); const ti = $("#w-title"); if (ti) ti.placeholder = titlePlaceholder(w); }));
    $("#wiz-next").addEventListener("click", () => {
      w.title = $("#w-title").value.trim();
      if (!w.eventType){ err("Please choose what you are celebrating."); return; }
      /* v8: the title is never auto-filled from the selection — the
         placeholder is only an example. If it is empty, say so plainly
         instead of inventing a title. */
      if (!w.title){ err("Please type an event title — for example: " + titlePlaceholder(w).replace(/^e\.g\. /, "")); return; }
      w.subEvents = wizardSubEvents(w); w.step = 2; renderCreate();
    });
  }
  if (step === 2){
    /* v14: Step 2 is split into two sub-tabs — Functions | City & About —
       so each tab fits its screen instead of one long scroll. City and
       About are saved to the wizard as soon as they change, so switching
       tabs never loses them. */
    const s2tab = w._step2Tab || "functions";
    body.innerHTML = `
    <div class="fn-tabs" id="w-s2-tabs">${[["functions", "Functions"], ["place", "City & About"]].map(([k, l]) => `<button type="button" class="fn-tab${s2tab === k ? " on" : ""}" data-s2="${k}">${l}</button>`).join("")}</div>
    ${s2tab === "functions" ? `
    <p class="muted">Add a date, time and venue for each function. Switch a function off if you are not holding it.</p>
    <p class="muted small">One tab per function — drag a tab by its handle to change the order, the cards follow this order.</p>
    ${(() => { const fnTab = subs.find(s => s.name === w._fnTab) || subs[0]; return fnTab ? `
    <div class="fn-tabs" id="w-fn-tabs" data-horizontal="1">${subs.map(s => `<button type="button" class="fn-tab drag-item${s.name === fnTab.name ? " on" : ""}${s.enabled === false ? " off" : ""}" data-k="${esc(s.name)}"><span class="drag-handle" title="Drag to reorder" aria-label="Drag to reorder">⠿</span>${esc(s.name)}<span class="fn-tab-state">${s.enabled !== false ? "On" : "Off"}</span></button>`).join("")}</div>
    <div id="w-fn-panel"><div class="card soft" style="margin:10px 0">
      <div class="switch-row"><b>${esc(fnTab.name)}</b><label class="switch"><input type="checkbox" data-sub="${esc(fnTab.name)}" data-f="enabled" ${fnTab.enabled !== false ? "checked" : ""}><span class="sl"></span></label></div>
      <label>Date</label><input type="date" data-sub="${esc(fnTab.name)}" data-f="dateText" value="${esc(fnTab.dateText || "")}">
      <label>Time</label><input type="time" data-sub="${esc(fnTab.name)}" data-f="timeText" value="${esc(fnTab.timeText || "")}">
      <label>Venue</label><input data-sub="${esc(fnTab.name)}" data-f="venue" value="${esc(fnTab.venue || "")}" placeholder="Venue name">
      <label>Venue address</label><input data-sub="${esc(fnTab.name)}" data-f="venueAddress" data-addr="${esc(fnTab.name)}" value="${esc(fnTab.venueAddress || "")}" placeholder="Street address">
      <div class="btn-row"><button type="button" class="btn ghost small-btn" data-geo="${esc(fnTab.name)}">Use my location</button><button type="button" class="btn ghost small-btn" data-venue="${esc(fnTab.name)}">Choose a venue</button></div>
      <p class="small muted" data-loc-note="${esc(fnTab.name)}">${fnTab.venueLat ? "Location set: " + esc(String(fnTab.venueLat)) + ", " + esc(String(fnTab.venueLng)) : "Tip: tap the pin on the venue map, or use your current location."}</p>
    </div></div>` : `<div class="empty">No functions yet — go back and choose what you are celebrating.</div>`; })()}` : `
    <p class="muted">Where is the celebration, and what should guests know about it?</p>
    <label for="w-city">City</label><select id="w-city">${w.city ? "" : `<option value="" disabled selected>Select a city</option>`}${(COUNTRIES.find(c => c.name === w.country) || COUNTRIES[0]).cities.map(c => `<option ${w.city === c ? "selected" : ""}>${c}</option>`).join("")}</select>
    <label for="w-desc">About this celebration (optional)</label><textarea id="w-desc" rows="3" placeholder="${esc(ABOUT_PLACEHOLDERS[w.language] || ABOUT_PLACEHOLDERS.en)}">${esc(w.description)}</textarea>`}
    ${s2tab === "functions" ? `<p class="muted small center">City &amp; About are on the next tab.</p>` : ""}`;
    $$("#w-s2-tabs .fn-tab").forEach(b => b.addEventListener("click", () => { w._step2Tab = b.dataset.s2; renderCreate(); }));
    const citySel = $("#w-city");
    if (citySel) citySel.addEventListener("change", () => { w.city = citySel.value; });
    const descEl = $("#w-desc");
    if (descEl) descEl.addEventListener("input", () => { w.description = descEl.value.trim(); });
    $$("input[data-sub],select[data-sub]").forEach(inp => inp.addEventListener("change", () => {
      const patch = {}; patch[inp.dataset.f] = inp.type === "checkbox" ? inp.checked : inp.value;
      setSub(w, inp.dataset.sub, patch);
      if (inp.dataset.f === "enabled"){ const tab = document.querySelector(`#w-fn-tabs .fn-tab[data-k="${CSS.escape(inp.dataset.sub)}"]`); if (tab){ tab.classList.toggle("off", !inp.checked); const st = tab.querySelector(".fn-tab-state"); if (st) st.textContent = inp.checked ? "On" : "Off"; } }
    }));
    /* Venue suggestions come from the venue directory (your city first);
       picking one fills the venue name and its address. The suggestion
       labels show in the card language's script. */
    $$("#w-fn-panel input[data-f='venue']").forEach(inp => {
      inp.dataset.addressFor = inp.dataset.sub;
      wireSuggest(inp, () => venueSuggestions(w.city, w.country, w.language || "en"));
    });
    $$("[data-geo]").forEach(b => b.addEventListener("click", async () => {
      const note = $(`[data-loc-note="${CSS.escape(b.dataset.geo)}"]`);
      if (!navigator.geolocation){ if (note) note.textContent = "Geolocation is not available in this browser. Please type the venue address instead."; return; }
      if (note) note.textContent = "Finding your location…";
      navigator.geolocation.getCurrentPosition(async pos => {
        const lat = pos.coords.latitude, lng = pos.coords.longitude;
        let addr = "";
        try { const r = await fetch("https://nominatim.openstreetmap.org/reverse?format=json&lat=" + lat + "&lon=" + lng); const j = await r.json(); addr = j.display_name || ""; } catch(e){}
        /* v8: ask first — "Use my location" never fills or saves
           anything silently, never invents a venue name, and never
           shows a "Location saved" toast without the user's tap. */
        if (note){
          note.innerHTML = "";
          const found = document.createElement("span");
          found.textContent = "Found: " + (addr || (lat.toFixed(4) + ", " + lng.toFixed(4))) + " ";
          const useBtn = document.createElement("button");
          useBtn.type = "button"; useBtn.className = "btn small-btn"; useBtn.textContent = "Use this location";
          const cancelBtn = document.createElement("button");
          cancelBtn.type = "button"; cancelBtn.className = "btn ghost small-btn"; cancelBtn.textContent = "Cancel";
          note.append(found, useBtn, cancelBtn);
          useBtn.addEventListener("click", () => {
            setSub(w, b.dataset.geo, { venueLat: lat, venueLng: lng });
            if (addr){
              setSub(w, b.dataset.geo, { venueAddress: addr });
              const addrInput = document.querySelector(`input[data-addr="${CSS.escape(b.dataset.geo)}"]`);
              if (addrInput) addrInput.value = addr;
            }
            note.textContent = "Location set: " + lat.toFixed(4) + ", " + lng.toFixed(4) + (addr ? " — " + addr : "");
          });
          cancelBtn.addEventListener("click", () => { note.textContent = "Tip: tap the pin on the venue map, or use your current location."; });
        }
      }, () => { if (note) note.textContent = "Could not get your location. Please type the venue address instead."; });
    }));
    $$("[data-venue]").forEach(b => b.addEventListener("click", () => { sessionStorage.setItem("gt_pick_venue_for", b.dataset.venue); go("#/vendors?category=Venue&pick=1"); }));
    enableDragSort($("#w-fn-tabs"), { onDrop: (order) => {
      /* Harvest any half-typed values first, so re-rendering keeps them. */
      $$("#w-fn-panel input[data-sub]").forEach(inp => { const patch = {}; patch[inp.dataset.f] = inp.type === "checkbox" ? inp.checked : inp.value; setSub(w, inp.dataset.sub, patch); });
      const all = wizardSubEvents(w);
      const byName = new Map(all.map(s => [s.name, s]));
      w.subEvents = [...order.map(n => byName.get(n)).filter(Boolean), ...all.filter(s => !order.includes(s.name))];
      renderCreate();
    }});
    $$("#w-fn-tabs .fn-tab").forEach(b => b.addEventListener("click", (e) => {
      if (e.target.closest(".drag-handle")) return;
      $$("#w-fn-panel input[data-sub]").forEach(inp => { const patch = {}; patch[inp.dataset.f] = inp.type === "checkbox" ? inp.checked : inp.value; setSub(w, inp.dataset.sub, patch); });
      w._fnTab = b.dataset.k; renderCreate();
    }));
    $("#wiz-next").addEventListener("click", () => {
      /* City/About are harvested on change (they live on the other tab),
         but pick up anything still in the fields as a fallback. */
      const cEl = $("#w-city"), dEl = $("#w-desc");
      if (cEl) w.city = cEl.value;
      if (dEl) w.description = dEl.value.trim();
      /* v8: the city is never defaulted from the profile — the host picks
         it, so the venue step never shows a city they did not choose. */
      if (!w.city){ w._step2Tab = "place"; renderCreate(); err("Please choose a city."); return; }
      w.step = 3; renderCreate();
    });
  }
  if (step === 3){
    const L = occasionLabels(w);
    const total = guestTotal(w);
    body.innerHTML = `
    <label for="w-h1">${esc(L.host1)}</label><input id="w-h1" value="${esc(w.host1)}" placeholder="${esc(hostPlaceholder(w, 1))}">
    <label for="w-h1card">Name on the card — Host 1</label>
    <p class="muted small">As it will appear on the card: <b id="w-h1-live"></b> <span class="small">(auto-translated into the card language — edit the field below if it is wrong)</span></p>
    <input id="w-h1card" value="${esc(w.host1Card || "")}" placeholder="Leave empty to use the auto translation">
    <label for="w-h2">${esc(L.host2)}</label><input id="w-h2" value="${esc(w.host2)}" placeholder="${esc(hostPlaceholder(w, 2))}">
    <label for="w-h2card">Name on the card — Host 2</label>
    <p class="muted small">As it will appear on the card: <b id="w-h2-live"></b></p>
    <input id="w-h2card" value="${esc(w.host2Card || "")}" placeholder="Leave empty to use the auto translation">
    ${L.split ? `
    <label for="w-bride">Bride Side guests</label><input id="w-bride" type="number" min="0" value="${esc(w.brideLimit)}">
    <label for="w-groom">Groom Side guests</label><input id="w-groom" type="number" min="0" value="${esc(w.groomLimit)}">
    <p><b>Total guests: ${total}</b> <span class="muted small">(Bride Side + Groom Side)</span></p>` : `
    <label for="w-guests">${esc(L.guests)}</label><input id="w-guests" type="number" min="0" value="${esc(total)}">
    <p><b>Total guests: ${total}</b></p>`}
    <label>${esc(L.salami)}</label>
    <div class="chip-row" id="w-salami">${SALAMI_PRESETS.map(a => `<button type="button" class="chip ${w.salami.includes(a) ? "on" : ""}" data-a="${a}">${money(a, w.country)}</button>`).join("")}</div>
    <label for="w-custom-salami">Custom amount (${esc((COUNTRIES.find(c => c.name === w.country) || {}).cur || "PKR")})</label>
    <div class="chat-input"><input id="w-custom-salami" type="number" min="0" placeholder="e.g. 3000"><button type="button" class="btn small-btn" id="w-add-salami">Add</button></div>
    <p class="muted small">Selected: ${w.salami.length ? w.salami.map(a => money(a, w.country)).join(", ") : "None — guests can enter any amount."}</p>`;
    const updateCardNamePreview = () => {
      if (typeof gtTransliterate !== "function") return;
      const lang = w.language || "en";
      const h1 = $("#w-h1").value.trim(), h2 = $("#w-h2").value.trim();
      const c1 = $("#w-h1card").value.trim(), c2 = $("#w-h2card").value.trim();
      $("#w-h1-live").textContent = c1 || (h1 ? gtTransliterate(h1, lang) : "—");
      $("#w-h2-live").textContent = c2 || (h2 ? gtTransliterate(h2, lang) : "—");
    };
    $("#w-h1").addEventListener("input", updateCardNamePreview);
    $("#w-h2").addEventListener("input", updateCardNamePreview);
    $("#w-h1card").addEventListener("input", updateCardNamePreview);
    $("#w-h2card").addEventListener("input", updateCardNamePreview);
    updateCardNamePreview();
    $$("#w-salami .chip").forEach(b => b.addEventListener("click", () => {
      const a = +b.dataset.a;
      w.salami = w.salami.includes(a) ? w.salami.filter(x => x !== a) : [...w.salami, a];
      renderCreate();
    }));
    $("#w-add-salami").addEventListener("click", () => {
      const v = +$("#w-custom-salami").value; if (v > 0 && !w.salami.includes(v)) w.salami.push(v);
      renderCreate();
    });
    $("#wiz-next").addEventListener("click", () => {
      w.host1 = $("#w-h1").value.trim(); w.host2 = $("#w-h2").value.trim();
      w.host1Card = $("#w-h1card").value.trim(); w.host2Card = $("#w-h2card").value.trim();
      if (L.split){ w.brideLimit = +$("#w-bride").value || 0; w.groomLimit = +$("#w-groom").value || 0; w.guestCount = null; }
      else { w.guestCount = +$("#w-guests").value || 0; w.brideLimit = 0; w.groomLimit = 0; }
      w.step = 4; renderCreate();
    });
  }
  if (step === 4){
    body.innerHTML = `
    <p class="muted">Write the words your guests will see on each invitation. Tap "Suggestions" for wording that fits your religion and card language — you can edit or type your own.</p>
    ${(() => { const fns = subs.filter(s => s.enabled !== false); const fnTab = fns.find(s => s.name === w._fn4Tab) || fns[0]; return fns.length ? `<div class="fn-tabs" id="w-fn4-tabs">${fns.map(s => `<button type="button" class="fn-tab${s.name === fnTab.name ? " on" : ""}" data-fn="${esc(s.name)}">${esc(s.name)}</button>`).join("")}</div>
    <label>Greeting — ${esc(fnTab.name)}</label><textarea rows="2" data-greet="${esc(fnTab.name)}" placeholder="${esc(greetingPlaceholder(w, fnTab.name))}">${esc(fnTab.greeting || "")}</textarea>
    <label>Dress code — ${esc(fnTab.name)}</label><input data-dress="${esc(fnTab.name)}" value="${esc(fnTab.dressCode || "")}" placeholder="${esc(dressCodeSuggestion(fnTab.name, w.language || "en") || "Colourful traditional")}">` : `<div class="empty">All functions are switched off. Go back and switch at least one on.</div>`; })()}
    <label for="w-font">Card font style</label>
    <select id="w-font"><option value="">Classic serif</option><option value="elegant">Elegant script</option><option value="modern">Modern clean</option></select>`;
    $$("[data-greet]").forEach(t => t.addEventListener("change", () => setSub(w, t.dataset.greet, { greeting: t.value })));
    $$("[data-greet]").forEach(t => wireSuggest(t, () => wordingSuggestions(w.religion, w.language || "en", t.dataset.greet)));
    $$("[data-dress]").forEach(inp => { inp.addEventListener("change", () => setSub(w, inp.dataset.dress, { dressCode: inp.value })); wireSuggest(inp, () => dressCodeSuggestions(inp.dataset.dress, w.language || "en")); });
    $$("#w-fn4-tabs .fn-tab").forEach(b => b.addEventListener("click", () => { w._fn4Tab = b.dataset.fn; renderCreate(); }));
    $("#wiz-next").addEventListener("click", () => { w.step = 5; renderCreate(); });
  }
  if (step === 5){
    body.innerHTML = `<p class="muted">Choose a design for each function. Designs come from the server — 100 per religion and category.</p>
    <div class="fn-tabs" id="w-design-tabs">${[["designs", "Designs"], ["sections", "Card sections"], ["photo", "Photo & Music"]].map(([k, l]) => `<button type="button" class="fn-tab${(w._designTab || "designs") === k ? " on" : ""}" data-dt="${k}">${l}</button>`).join("")}</div>
    <div id="w-design-panel-designs" ${(w._designTab || "designs") === "designs" ? "" : "hidden"}>
    <input id="th-q" type="search" placeholder="Search designs…" value="${esc(w.themeQuery)}">
    <div class="cat-list" id="th-f" role="listbox" aria-label="Functions">${["", ...new Set(subs.map(s => s.name))].map(f => `<button type="button" class="cat-row ${w.themeFilter === f ? "on" : ""}" data-f="${esc(f)}" role="option"><span>${f ? esc(f) : "All functions"}</span><span class="cnt">${f ? "100 designs" : (subs.length * 100) + " designs"}</span><span class="arr">›</span></button>`).join("")}</div>
    <div id="th-list"><div class="empty">Loading designs…</div></div>
    </div>
    <div id="w-design-panel-sections" ${(w._designTab || "designs") === "sections" ? "" : "hidden"}>
    <div class="card"><h3 style="margin-top:0">Card sections — drag to rearrange</h3>
    <p class="muted small">Pick a function, then drag its card blocks into the order you want them on the card. The preview on the next step shows the new order.</p>
    <label for="th-sec-fn">Function</label><select id="th-sec-fn">${subs.filter(s => s.enabled !== false).map(s => `<option>${esc(s.name)}</option>`).join("")}</select>
    <div id="th-sections"></div></div>
    </div>
    <div id="w-design-panel-photo" ${(w._designTab || "designs") === "photo" ? "" : "hidden"}>
    <label>Upload your own photo (optional)</label>
    <input type="file" id="w-photo" accept="image/*">
    <p class="small muted" id="w-photo-note">${w.photoUrl ? "Photo uploaded." : "Your photo is uploaded to the server (up to 12 MB) and used on the card."}</p>
    <div class="card" id="w-music-card"><h3 style="margin-top:0">Music (optional)</h3>
    <p class="muted small">Pick a song for your story and card. It plays when a guest taps to open the invitation.</p>
    <div id="w-music-now" class="small">${w.musicUrl ? `Now: <b>${esc(w.musicTitle || "Selected song")}</b>${w.musicArtist ? " — " + esc(w.musicArtist) : ""}` : "No music chosen yet."}</div>
    <div class="btn-row"><button type="button" class="btn ghost small-btn" id="w-music-play">${w.musicUrl ? "Play" : "Play a sample"}</button></div>
    <div id="w-music-list"><div class="empty">Loading songs…</div></div>
    <label for="w-music-q">Search any song from the net</label>
    <div class="chat-input"><input id="w-music-q" type="search" placeholder="Type a song name…"><button type="button" class="btn small-btn" id="w-music-search">Search</button></div>
    <div id="w-music-results"></div></div></div>`;
    $$("#w-design-tabs .fn-tab").forEach(b => b.addEventListener("click", () => { w._designTab = b.dataset.dt; renderCreate(); }));
    const loadThemes = async () => {
      const rel = w.religion, cat = w.themeFilter || subs[0]?.name || "";
      const key = rel + "|" + cat;
      if (!cache.themes[key]){
        const d = await apiGet("/api/themes?religion=" + encodeURIComponent(rel) + "&category=" + encodeURIComponent(cat));
        cache.themes[key] = d && d.ok ? d.themes : [];
      }
      let list = cache.themes[key] || [];
      if (w.themeQuery) list = list.filter(t => (t.name + " " + (t.desc || "")).toLowerCase().includes(w.themeQuery.toLowerCase()));
      const per = 6, pages = Math.max(1, Math.ceil(list.length / per));
      const page = Math.min(w.themePage, pages);
      const slice = list.slice((page - 1) * per, page * per);
      const chosenFor = (name) => (w.perTheme[name] || subs.find(s => s.name === name)?.themeId || "");
      const appliedIds = subs.map(s => s.themeId).filter(Boolean);
      $("#th-list").innerHTML = list.length ? `
        <p class="small muted">${list.length} designs · Page ${page} of ${pages}</p>
        <div class="theme-grid">${slice.map(t => `<button type="button" class="theme-card${appliedIds.includes(t.id) ? " on" : ""}" data-tid="${esc(t.id)}">${themeThumbHTML(t)}<div class="tb"><b>${esc(t.name)}</b><span class="muted small">${esc(t.desc || t.motif || "")}</span><br><span class="pill">${esc(t.variant || t.layout || "")}</span>${t.premium ? ' <span class="pill gold">Premium</span>' : ""}</div></button>`).join("")}</div>
        <div class="pager"><button class="btn ghost small-btn" id="th-prev" ${page <= 1 ? "disabled" : ""}>‹ Prev</button><span class="small">Page ${page} / ${pages}</span><button class="btn ghost small-btn" id="th-next" ${page >= pages ? "disabled" : ""}>Next ›</button></div>
        <label>Apply the chosen design to</label>
        <select id="th-apply">${subs.filter(s => s.enabled !== false).map(s => `<option>${esc(s.name)}</option>`).join("")}</select>
        <p class="small muted">Tap a design, then it is applied to the function above. Each function keeps its own design.</p>`
        : `<div class="empty">No designs found for this search. Try a different word or function.</div>`;
      $$("#th-list .theme-card").forEach(c => c.addEventListener("click", async () => {
        const fn = ($("#th-apply") || {}).value || subs[0]?.name;
        if (!fn) return;
        w.perTheme[fn] = c.dataset.tid;
        const picked = list.find(x => x.id === c.dataset.tid);
        setSub(w, fn, { themeId: c.dataset.tid, cardBg: picked ? picked.bg : "", cardAccent: picked ? picked.accent : "", cardInk: picked ? picked.ink : "" });
        /* The template's own defaults pre-fill the empty fields — wording,
           dress code, music, countdown — nothing already written is lost. */
        await applyTemplateDefaults(w, picked, fn);
        $$("#th-list .theme-card").forEach(x => x.classList.toggle("on", x === c));
        toast("Design applied to " + fn + ".");
      }));
      const pv = $("#th-prev"), nx = $("#th-next");
      if (pv) pv.addEventListener("click", () => { w.themePage = Math.max(1, page - 1); loadThemes(); });
      if (nx) nx.addEventListener("click", () => { w.themePage = page + 1; loadThemes(); });
    };
    let thQTimer = null;
    $("#th-q").addEventListener("input", () => { clearTimeout(thQTimer); thQTimer = setTimeout(() => { w.themeQuery = $("#th-q").value; w.themePage = 1; loadThemes(); }, 180); });
    $$("#th-f .cat-row").forEach(b => b.addEventListener("click", () => { w.themeFilter = b.dataset.f; w.themePage = 1; renderCreate(); }));
    /* Card sections for the picked function — drag to reorder; the order
       is saved on the function and the step-6 preview renders it. */
    const drawThSections = () => {
      const host = $("#th-sections"); if (!host) return;
      const fn = ($("#th-sec-fn") || {}).value || subs[0]?.name;
      const sub = wizardSubEvents(w).find(s => s.name === fn) || {};
      const theme = (cache.themes[(w.religion + "|" + fn)] || []).find(t => t.id === (w.perTheme[fn] || sub.themeId));
      const order = (typeof gtCardSectionOrder === "function") ? gtCardSectionOrder(sub) : [];
      const visible = order.filter(id => {
        if (id === "monogram" && theme && theme.mono === false) return false;
        if (id === "salami" && !(w.salami || []).length) return false;
        if (id === "portraits") return false; /* no bride/groom photos in the wizard yet */
        if (id === "strip" && !sub.dateText && !sub.timeText && !sub.venue) return false;
        return true;
      });
      const labels = (typeof GT_CARD_SECTIONS !== "undefined") ? GT_CARD_SECTIONS : [];
      host.innerHTML = visible.length ? visible.map(id => { const l = (labels.find(x => x.id === id) || {}).label || id; return `<div class="drag-item card soft" data-k="${esc(id)}" style="margin:8px 0;display:flex;align-items:center;gap:10px"><span class="drag-handle" title="Drag to reorder" aria-label="Drag to reorder">⠿</span><b>${esc(l)}</b></div>`; }).join("") : `<div class="empty">No sections to arrange yet.</div>`;
      enableDragSort(host, { onDrop: (newOrder) => {
        const hidden = order.filter(id => !visible.includes(id));
        setSub(w, fn, { cardSections: [...newOrder, ...hidden] });
        drawThSections();
      }});
    };
    $("#th-sec-fn").addEventListener("change", drawThSections);
    drawThSections();
    $("#w-photo").addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return;
      const b64 = await new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(f); });
      const d = await apiPost("/api/uploads", { dataBase64: b64, mimeType: f.type });
      if (d.ok){ w.photoUrl = d.url; $("#w-photo-note").textContent = "Photo uploaded."; toast("Photo uploaded."); }
      else { $("#w-photo-note").textContent = "Upload failed: " + (d.error || "please try a smaller image (up to 12 MB)."); }
    });
    /* Music picker: predefined songs that really play + search any song
       from the net (iTunes / Deezer / Internet Archive, via the server). */
    const renderWizMusic = async () => {
      const list = await musicPredefined();
      const host = $("#w-music-list"); if (!host) return;
      host.innerHTML = list.length ? list.map((t, i) => `<button type="button" class="music-row${w.musicUrl === t.previewUrl ? " on" : ""}" data-i="${i}"><span class="music-note">♪</span><span><b>${esc(t.title)}</b><br><span class="muted small">${esc(t.artist || "")}</span></span><span class="music-play">${w.musicUrl === t.previewUrl ? "Selected" : "Select"}</span></button>`).join("") : `<div class="empty">No songs are available right now — please try again in a moment.</div>`;
      host.querySelectorAll(".music-row").forEach(b => b.addEventListener("click", () => {
        const t = list[+b.dataset.i];
        w.musicUrl = t.previewUrl; w.musicTitle = t.title; w.musicArtist = t.artist;
        $("#w-music-now").innerHTML = `Now: <b>${esc(t.title)}</b>${t.artist ? " — " + esc(t.artist) : ""}`;
        renderWizMusic();
        if (typeof gtPlayTrack === "function") gtPlayTrack(t);
      }));
    };
    renderWizMusic();
    /* The Play button used to never change its label, so a tap gave no
       feedback at all — and it awaited a fetch before playing, which
       can lose the tap. It now plays from the already-loaded list
       synchronously, toggles to Pause while playing, and shows a clear
       state while a track loads or fails. */
    const syncPlayBtn = () => {
      const b = $("#w-music-play"); if (!b) return;
      const playing = (typeof GT_MUSIC !== "undefined" && GT_MUSIC.playing);
      b.textContent = playing ? "⏸ Pause" : (w.musicUrl ? "Play" : "Play a sample");
    };
    if (typeof GT_MUSIC !== "undefined") {
      const prevOnChange = GT_MUSIC.onChange;
      GT_MUSIC.onChange = () => { if (typeof prevOnChange === "function") prevOnChange(); syncPlayBtn(); };
    }
    $("#w-music-play").addEventListener("click", async () => {
      if (typeof GT_MUSIC !== "undefined" && GT_MUSIC.playing){ gtPauseMusic(); return; }
      const btn = $("#w-music-play");
      if (w.musicUrl && typeof gtPlayTrack === "function"){ if (btn) btn.textContent = "Playing…"; gtPlayTrack({ previewUrl: w.musicUrl, title: w.musicTitle, artist: w.musicArtist }); return; }
      if (musicPredefinedCache && musicPredefinedCache.length && typeof gtPlayTrack === "function"){ if (btn) btn.textContent = "Playing…"; gtPlayTrack(musicPredefinedCache[0]); return; }
      if (btn) btn.textContent = "Loading…";
      const list = await musicPredefined();
      if (list[0] && typeof gtPlayTrack === "function") gtPlayTrack(list[0]);
      else { toast("No songs are available right now."); syncPlayBtn(); }
    });
    $("#w-music-search").addEventListener("click", async () => {
      const q = $("#w-music-q").value.trim(); if (!q) return;
      const box = $("#w-music-results"); box.innerHTML = `<div class="empty">Searching…</div>`;
      const { results, error } = await musicSearch(q);
      if (!results.length){ box.innerHTML = `<div class="empty">${esc(error || "No songs found for that search. Try another name.")}</div>`; return; }
      box.innerHTML = results.map((t, i) => `<button type="button" class="music-row" data-i="${i}"><span class="music-note">♪</span><span><b>${esc(t.title)}</b><br><span class="muted small">${esc(t.artist || "")}</span></span><span class="music-play">Select</span></button>`).join("");
      box.querySelectorAll(".music-row").forEach(b => b.addEventListener("click", () => {
        const t = results[+b.dataset.i];
        w.musicUrl = t.previewUrl; w.musicTitle = t.title; w.musicArtist = t.artist;
        $("#w-music-now").innerHTML = `Now: <b>${esc(t.title)}</b>${t.artist ? " — " + esc(t.artist) : ""}`;
        renderWizMusic();
        if (typeof gtPlayTrack === "function") gtPlayTrack(t);
        toast("Song added to your event.");
      }));
    });
    loadThemes();
    $("#wiz-next").addEventListener("click", () => { w.step = 6; renderCreate(); });
  }
  if (step === 6){
    const total = guestTotal(w);
    const L6 = occasionLabels(w);
    body.innerHTML = `
    <h2 style="margin-top:0">${esc(w.title)}</h2>
    <p class="muted">${esc(w.eventType)} · ${esc([w.city, w.country].filter(Boolean).join(", "))}</p>
    ${(() => { const fns = subs.filter(s => s.enabled !== false); const fnTab = fns.find(s => s.name === w._fn6Tab) || fns[0]; return fns.length ? `<div class="fn-tabs" id="w-pv-tabs">${fns.map(s => `<button type="button" class="fn-tab${s.name === fnTab.name ? " on" : ""}" data-fn="${esc(s.name)}">${esc(s.name)}</button>`).join("")}</div>
    <div class="story-slide" style="background:${esc("#fdf6f0")};padding:18px"><div class="names">${esc(w.host1)}${w.host2 ? " & " + esc(w.host2) : ""}</div><p><b>${esc(fnTab.name)}</b> — ${esc(fmtDate(fnTab.dateText) || "Date to be set")} ${esc(fnTab.timeText || "")}</p><p class="muted small">${esc(fnTab.venue || "Venue to be set")}${fnTab.venueAddress ? " · " + esc(fnTab.venueAddress) : ""}</p>${fnTab.greeting ? `<p><i>“${esc(fnTab.greeting)}”</i></p>` : ""}<span class="pill">On</span></div>` : `<div class="empty">All functions are switched off. Go back and switch at least one on.</div>`; })()}
    <div class="kv"><span>Guests</span><b>${L6.split ? `${total} (Bride ${esc(w.brideLimit)} + Groom ${esc(w.groomLimit)})` : `${total}`}</b></div>
    <div class="kv"><span>${L6.split ? "Salami amounts" : "Gift amounts"}</span><b>${w.salami.length ? w.salami.map(a => money(a, w.country)).join(", ") : "Any amount"}</b></div>
    <p class="muted small">Creating the event generates your invite link and invite code (GT-XXXXXX).</p>
    <div class="btn-row"><button class="btn gold" id="w-play-story" type="button">▶ Play the animated story</button></div>
    <div id="w-preview-card"></div>`;
    /* The card preview must look exactly like the final card — render the
       premium card for the first function here, in its picked design. */
    const pev = { title: w.title, religion: w.religion, host1: w.host1, host2: w.host2, host1Card: w.host1Card, host2Card: w.host2Card, language: w.language || "en", musicUrl: w.musicUrl, musicTitle: w.musicTitle, musicArtist: w.musicArtist, city: w.city, country: w.country, salamiAmounts: w.salami, subEvents: subs.filter(s => s.enabled !== false).map(s => ({ ...s })) };
    /* Step 6 had no way to open the swipeable story player at all — the
       preview was a single static card. This button opens the real
       player (swipe / drag / dots / music toggle) for this event. */
    $$("#w-pv-tabs .fn-tab").forEach(b => b.addEventListener("click", () => { w._fn6Tab = b.dataset.fn; renderCreate(); }));
    $("#w-play-story").addEventListener("click", async () => {
      if (typeof gtOpenStoryPlayer !== "function") return;
      if (typeof gtResolveThemes === "function") await gtResolveThemes(pev);
      gtOpenStoryPlayer(pev);
    });
    (async () => {
      const host = document.getElementById("w-preview-card"); if (!host) return;
      if (typeof gtPremiumCardHTML !== "function" || typeof gtResolveThemes !== "function") { host.innerHTML = ""; return; }
      await gtResolveThemes(pev);
      const first = pev.subEvents[0];
      if (!first) { host.innerHTML = ""; return; }
      host.innerHTML = `<div class="card"><div class="sub-head">Card preview — exactly how it will look</div>${gtPremiumCardHTML(pev, first, gtThemeForSub(pev, first) || {})}</div>`;
    })();
    $("#wiz-create").addEventListener("click", async () => {
      $("#wiz-create").disabled = true; $("#wiz-create").textContent = "Creating…";
      const payload = { title: w.title, religion: w.religion, kind: w.kind, eventType: w.eventType, host1: w.host1, host2: w.host2, host1Card: w.host1Card, host2Card: w.host2Card, language: w.language || "en", musicUrl: w.musicUrl, musicTitle: w.musicTitle, musicArtist: w.musicArtist, voiceLang: user && user.voiceLang ? user.voiceLang : "english", storySettings: { countdown: w.countdown !== false }, city: w.city, country: w.country, description: w.description, guestLimit: guestTotal(w), brideLimit: w.brideLimit, groomLimit: w.groomLimit, salamiAmounts: w.salami, subEvents: subs.filter(s => s.enabled !== false).map(s => ({ name: s.name, dateText: s.dateText, timeText: s.timeText, venue: s.venue, venueAddress: s.venueAddress, venueLat: s.venueLat, venueLng: s.venueLng, themeId: s.themeId, greeting: s.greeting, dressCode: s.dressCode || "", enabled: true, cardBg: s.cardBg, cardAccent: s.cardAccent, cardInk: s.cardInk, cardSections: s.cardSections || [] })) };
      const d = await apiPost("/api/events", payload);
      if (!d.ok){ err(d.error || "Could not create the event."); $("#wiz-create").disabled = false; $("#wiz-create").textContent = "Create event"; return; }
      cache.events = null; wiz = null; confetti(); toast("Your event is ready!");
      go("#/card/" + d.event.id);
    });
  }
  const back = $("#wiz-back");
  if (back) back.addEventListener("click", () => { w.step = Math.max(1, step - 1); renderCreate(); });
  /* v14: Skip on EVERY step (standing rule — Skip AND Save Draft). Steps
     1–5 move on without validating this step's fields; on Step 6 Skip
     creates the event, same as the Create button. */
  const skipBtn = $("#wiz-skip");
  if (skipBtn) skipBtn.addEventListener("click", () => {
    if (step >= 6){ const c = $("#wiz-create"); if (c) c.click(); return; }
    w.step = step + 1; renderCreate();
  });
  const next = $("#wiz-next");
  if (next && step !== 1 && step !== 2 && step !== 3 && step !== 4 && step !== 5){ next.addEventListener("click", () => { w.step = Math.min(6, step + 1); renderCreate(); }); }
  $("#wiz-save").addEventListener("click", async () => {
    /* v16: Save Draft updates ONE draft per in-progress event instead of
       spawning a new draft per step. The Step 1 title input is only copied
       into w when Next is tapped, so sync it here first — otherwise every
       draft was titled after the event type ("Wedding Bundle"). */
    const ti = $("#w-title"); if (ti) w.title = ti.value.trim();
    const body = { kind: "event", title: w.title || (w.eventType || "Untitled event"), step: w.step, totalSteps: 6, payload: w };
    let d = w.draftId ? await apiPut("/api/drafts/" + encodeURIComponent(w.draftId), body) : await apiPost("/api/drafts", body);
    if (!d.ok && w.draftId){ /* draft was deleted elsewhere — start a fresh one rather than failing */ w.draftId = null; d = await apiPost("/api/drafts", body); }
    /* v16: confirm with a toast on EVERY step, not just an inline note at
       the top of the page — on long steps the note sat above the viewport
       and Steps 1–4 looked like nothing had happened. */
    if (d.ok){ w.draftId = d.draft && d.draft.id; $("#wiz-note").innerHTML = `<div class="ok-note">Draft saved — you are on Step ${w.step} of 6. Resume it from Home any time.</div>`; toast(`Draft saved — Step ${w.step} of 6.`); cache.drafts = null; }
    else $("#wiz-err").innerHTML = `<div class="err">${esc(d.error || "Could not save the draft.")}</div>`;
  });
}

/* ---------- Vendor onboarding wizard + Campaigns + Greetings + Wishes + Print (v13) ---------- */
async function gtUploadFile(file){
  const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(file); });
  const d = await apiPost("/api/uploads", { dataBase64: b64, mimeType: file.type });
  if (!d.ok) throw new Error(d.error || "Upload failed.");
  return d.url;
}
/* Vendor onboarding wizard: 4 skippable steps — Contact Person + CNIC
   photo → Business + documents → Services → Payment & Verification.
   Re-runnable as the profile edit screen (prefilled when a profile
   already exists). Plan limits are enforced server-side (Basic 2, Pro 5,
   Premium 8 services). */
/* v21: the vendor wizard draft is per-account state. It used to live in the
   bare module variable vsSetup, which survived sign-out in the same tab —
   vendor 2's wizard opened pre-filled with vendor 1's contact, business,
   city and services. The draft is now owned by a user id: renderVendorSetup
   re-initialises whenever the signed-in user changes, and sign-out /
   account delete clears it outright. Resuming an unfinished draft for the
   SAME account (leave the wizard, come back) still works. */
let vsSetup = null, vsSetupOwner = null;
function clearVsSetup(){ vsSetup = null; vsSetupOwner = null; }
async function renderVendorSetup(){
  if (!requireAuth()) return;
  renderNav("Profile");
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Become a provider</h1><div class="card">Loading…</div>`;
  /* v21: re-initialise whenever the signed-in user changes, so a fresh
     account's wizard never inherits the previous account's draft. */
  if (!vsSetup || vsSetupOwner !== (user && user.id)){
    clearVsSetup();
    const [vpRes, payRes] = await (async () => {
      try { return await Promise.all([apiGet("/api/vendor/profile"), apiGet("/api/me/payment-settings")]); }
      catch (e) { return [{ ok: false }, { ok: false }]; }
    })();
    const vp = vpRes.ok ? vpRes.profile : null;
    const pay = payRes.ok ? payRes.settings : {};
    vsSetup = {
      step: 1, contactName: (vp && vp.contactName) || user.name || "", phone: (vp && vp.phone) || user.phone || "",
      cnicUrl: (vp && vp.cnicUrl) || "", businessName: (vp && vp.businessName) || "", category: (vp && vp.category) || "Venue",
      city: (vp && vp.city) || user.city || "Karachi", area: (vp && vp.area) || "", tagline: (vp && vp.tagline) || "",
      docs: (vp && vp.docs) || [], services: (vp && vp.services && vp.services.length ? vp.services.map((s) => ({ category: s.category || "Venue", price: s.price || "" })) : [{ category: "Venue", price: "" }]),
      walletName: pay.walletName || "", walletNumber: pay.walletNumber || "", bankAccount: pay.bankAccount || "",
      verified: !!(vp && vp.verified),
    };
    vsSetupOwner = user && user.id;
  }
  const v = vsSetup, step = v.step;
  const head = `<div class="onb-progress"><div class="onb-bar" style="width:${step * 25}%"></div></div><p class="step-label">Step ${step} of 4 — ${["Contact person", "Business", "Services", "Payment & Verification"][step - 1]}</p>`;
  const navBtns = `<div class="btn-row">${step > 1 ? `<button class="btn ghost" id="vs-back" type="button">Back</button>` : ""}<button class="btn" id="vs-next" type="button">${step === 4 ? "Save & finish" : "Continue"}</button><button class="btn ghost" id="vs-skip" type="button">Skip for now</button></div><div id="vs-note"></div>`;
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Become a provider</h1>${head}<div class="card" id="vs-body"></div>${navBtns}`;
  const body = $("#vs-body");
  const note = (m, ok) => { $("#vs-note").innerHTML = m ? `<div class="${ok ? "ok-note" : "err"}">${esc(m)}</div>` : ""; };
  const bindUpload = (inputId, onUrl) => {
    const inp = $(inputId); if (!inp) return;
    inp.addEventListener("change", async () => {
      const f = inp.files[0]; if (!f) return;
      try { const url = await gtUploadFile(f); onUrl(url); toast("Uploaded."); renderVendorSetup(); }
      catch (e) { note(e.message || "Upload failed."); }
    });
  };
  if (step === 1){
    body.innerHTML = `
    <p class="muted">Who runs this business? Your CNIC photo stays private — only the Super Admin sees it during verification.</p>
    <label for="vs-contact">Contact person</label><input id="vs-contact" value="${esc(v.contactName)}" placeholder="Your full name">
    <label for="vs-phone">Phone</label><input id="vs-phone" type="tel" value="${esc(v.phone)}" placeholder="${gtPhonePlaceholder()}">
    <label>CNIC photo</label>
    ${v.cnicUrl ? `<p><img src="${esc(v.cnicUrl)}" alt="CNIC" style="max-width:220px;border-radius:8px"><br><span class="pill gold">Uploaded</span></p>` : `<p class="muted small">No CNIC photo uploaded yet.</p>`}
    <input type="file" id="vs-cnic" accept="image/*">
    <p class="muted small">Take a clear photo of your CNIC (front side is enough).</p>`;
    bindUpload("#vs-cnic", (url) => { v.cnicUrl = url; });
  }
  if (step === 2){
    body.innerHTML = `
    <label for="vs-biz">Business name</label><input id="vs-biz" value="${esc(v.businessName)}" placeholder="e.g. Noor Caterers">
    <label for="vs-cat">Main service</label><select id="vs-cat">${(typeof VENDOR_CATS !== "undefined" ? VENDOR_CATS : ["Venue"]).map((c) => `<option ${v.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <label for="vs-city">City</label><select id="vs-city">${(COUNTRIES.find((c) => c.name === (user && user.country)) || COUNTRIES[0]).cities.map((c) => `<option ${v.city === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <label for="vs-area">Area (optional)</label><input id="vs-area" value="${esc(v.area)}" placeholder="e.g. Gulshan-e-Iqbal">
    <label for="vs-tag">Short description</label><input id="vs-tag" value="${esc(v.tagline)}" placeholder="What makes your service special?">
    <label>Business documents (optional, up to 3)</label>
    ${v.docs.length ? v.docs.map((u) => `<p><a href="${esc(u)}" target="_blank" rel="noopener">Document ↗</a></p>`).join("") : `<p class="muted small">No documents uploaded yet.</p>`}
    <input type="file" id="vs-doc" accept="image/*,.pdf">
    <p class="muted small">Registration, licence or any proof of business — helps verification go faster.</p>`;
    bindUpload("#vs-doc", (url) => { if (v.docs.length < 3) v.docs.push(url); });
  }
  if (step === 3){
    body.innerHTML = `
    <p class="muted">List the services you offer, with a price each. Plan limits (Basic 2 · Pro 5 · Premium 8) are checked when you save.</p>
    <div id="vs-svcs">${v.services.map((sv, i) => `<div class="card soft" style="margin:8px 0"><label>Service ${i + 1}</label><select data-svc-cat="${i}">${(typeof VENDOR_CATS !== "undefined" ? VENDOR_CATS : ["Venue"]).map((c) => `<option ${sv.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select><label>Price</label><input data-svc-price="${i}" value="${esc(sv.price || "")}" placeholder="e.g. PKR 50,000">${v.services.length > 1 ? `<div class="btn-row"><button class="btn ghost small-btn" type="button" data-svc-del="${i}">Remove</button></div>` : ""}</div>`).join("")}</div>
    ${v.services.length < 8 ? `<div class="btn-row"><button class="btn ghost" id="vs-add-svc" type="button">+ Add another service</button></div>` : ""}`;
    $$("[data-svc-cat]").forEach((el) => el.addEventListener("change", () => { v.services[+el.dataset.svcCat].category = el.value; }));
    $$("[data-svc-price]").forEach((el) => el.addEventListener("change", () => { v.services[+el.dataset.svcPrice].price = el.value; }));
    $$("[data-svc-del]").forEach((b) => b.addEventListener("click", () => { v.services.splice(+b.dataset.svcDel, 1); renderVendorSetup(); }));
    const add = $("#vs-add-svc");
    if (add) add.addEventListener("click", () => { v.services.push({ category: "Venue", price: "" }); renderVendorSetup(); });
  }
  if (step === 4){
    body.innerHTML = `
    <p class="muted">Guests and hosts pay you in cash, outside the app — these details only tell them where to pay. GetTogether never takes a payment inside the app.</p>
    <label for="vs-wallet">Wallet name</label><input id="vs-wallet" value="${esc(v.walletName)}" placeholder="e.g. JazzCash">
    <label for="vs-wnum">Wallet number</label><input id="vs-wnum" value="${esc(v.walletNumber)}">
    <label for="vs-bank">Bank account (optional)</label><input id="vs-bank" value="${esc(v.bankAccount)}">
    ${v.verified ? `<p><span class="pill">Verified provider</span></p>` : `<p class="muted small">After you save, the Super Admin reviews your profile and CNIC. Until then your profile shows as “Pending verification” and is not listed publicly.</p>`}`;
  }
  const harvest = () => {
    const g = (id) => { const el = $(id); return el ? el.value.trim() : ""; };
    if (step === 1){ v.contactName = g("#vs-contact"); v.phone = g("#vs-phone"); }
    if (step === 2){ v.businessName = g("#vs-biz"); v.category = g("#vs-cat"); v.city = g("#vs-city"); v.area = g("#vs-area"); v.tagline = g("#vs-tag"); }
    if (step === 4){ v.walletName = g("#vs-wallet"); v.walletNumber = g("#vs-wnum"); v.bankAccount = g("#vs-bank"); }
  };
  const saveAll = async () => {
    harvest();
    if (!v.businessName){ note("Please enter your business name (step 2)."); return false; }
    const d = await apiPut("/api/vendor/profile", { businessName: v.businessName, category: v.category, city: v.city, area: v.area, tagline: v.tagline, phone: v.phone, contactName: v.contactName, cnicUrl: v.cnicUrl, docs: v.docs, services: v.services.filter((sv) => sv.category).map((sv) => ({ category: sv.category, price: sv.price })) });
    if (!d.ok){ note(d.error || "Could not save your profile."); return false; }
    const pay = await apiPut("/api/me/payment-settings", { walletName: v.walletName, walletNumber: v.walletNumber, bankAccount: v.bankAccount, cardHolder: "" });
    if (!pay.ok){ note("Profile saved, but payment settings could not be saved."); return false; }
    return true;
  };
  /* v20: #vs-back is only rendered on steps 2–4 — binding it unconditionally
     threw on step 1 (null.addEventListener) and aborted this function before
     #vs-skip / #vs-next were bound, so both Step 1 buttons were dead. */
  const backBtn = $("#vs-back");
  if (backBtn) backBtn.addEventListener("click", () => { harvest(); v.step = Math.max(1, step - 1); renderVendorSetup(); });
  $("#vs-skip").addEventListener("click", async () => {
    if (step < 4){ harvest(); v.step = step + 1; renderVendorSetup(); return; }
    toast("You can finish your provider setup any time from Home.");
    vsSetup = null; go("#/home");
  });
  $("#vs-next").addEventListener("click", async () => {
    harvest();
    if (step === 1 && !v.contactName){ note("Please enter the contact person's name."); return; }
    if (step === 2 && !v.businessName){ note("Please enter your business name."); return; }
    if (step < 4){ v.step = step + 1; renderVendorSetup(); return; }
    const ok = await saveAll();
    if (ok){ toast("Your provider profile is saved."); vsSetup = null; go("#/home"); }
  });
}
/* ---------- Vendor campaigns ---------- */
let campTab = "list", campEdit = null;
async function renderCampaigns(){
  if (!requireAuth()) return;
  renderNav("Home");
  app.innerHTML = `<h1>My campaigns</h1><p class="muted">Advertise your services to hosts — from PKR 300 a day, PKR 25 per click. Payments are handled outside the app; this page only reports reach.</p><div class="card">Loading campaigns…</div>`;
  const d = await apiGet("/api/campaigns");
  const camps = d.ok ? (d.campaigns || []) : [];
  const form = (c) => {
    const x = c || {};
    return `<div class="card"><h3 style="margin-top:0">${c ? "Edit campaign" : "New campaign"}</h3>
    <label for="cp-head">Headline</label><input id="cp-head" value="${esc(x.headline || "")}" placeholder="e.g. Winter wedding catering — 20% off">
    <label for="cp-body">Description</label><textarea id="cp-body" rows="2" placeholder="What should hosts know?">${esc(x.body || "")}</textarea>
    <label for="cp-cat">Service</label><select id="cp-cat">${(typeof VENDOR_CATS !== "undefined" ? VENDOR_CATS : ["Venue"]).map((cc) => `<option ${x.category === cc ? "selected" : ""}>${esc(cc)}</option>`).join("")}</select>
    <label for="cp-city">City</label><input id="cp-city" value="${esc(x.city || user.city || "Karachi")}">
    <div class="btn-row"><div style="flex:1"><label for="cp-radius">Radius (km)</label><input id="cp-radius" type="number" min="1" value="${esc(String(x.radius_km ?? x.radiusKm ?? 25))}"></div><div style="flex:1"><label for="cp-target">Audience</label><select id="cp-target">${["Everyone", "Wedding", "Birthday", "Corporate"].map((t) => `<option ${x.target === t ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
    <div class="btn-row"><div style="flex:1"><label for="cp-start">Start date</label><input id="cp-start" type="date" value="${esc(x.start_date || x.startDate || "")}"></div><div style="flex:1"><label for="cp-end">End date</label><input id="cp-end" type="date" value="${esc(x.end_date || x.endDate || "")}"></div></div>
    <div class="btn-row"><div style="flex:1"><label for="cp-place">Placement</label><select id="cp-place">${["Home feed", "Vendor search", "Card designs", "Deals"].map((pl) => `<option ${x.placement === pl ? "selected" : ""}>${pl}</option>`).join("")}</select></div><div style="flex:1"><label for="cp-ppc">Cost per click (PKR)</label><input id="cp-ppc" type="number" min="1" value="${esc(String(x.ppc ?? 25))}"></div></div>
    <div class="btn-row"><div style="flex:1"><label for="cp-daily">Daily budget (PKR, min 300)</label><input id="cp-daily" type="number" min="300" value="${esc(String(x.daily_budget ?? x.dailyBudget ?? 300))}"></div><div style="flex:1"><label for="cp-total">Total budget (PKR)</label><input id="cp-total" type="number" min="300" value="${esc(String(x.total_budget ?? x.totalBudget ?? 3000))}"></div></div>
    <div class="btn-row"><button class="btn" id="cp-save" type="button">${c ? "Save changes" : "Create campaign"}</button>${c ? `<button class="btn ghost" id="cp-cancel" type="button">Cancel</button>` : ""}</div><div id="cp-note"></div></div>`;
  };
  const row = (c) => `<div class="card"><b>${esc(c.headline || "Untitled campaign")}</b> <span class="pill ${c.status === "active" ? "gold" : ""}">${esc(c.status || "draft")}</span>
    <p class="muted small">${esc(c.category || "")} · ${esc(c.city || "")} · ${esc(c.placement || "Home feed")} · PKR ${esc(String(c.daily_budget || 300))}/day · ${esc(String(c.ppc ?? 25))}/click${c.start_date ? " · " + esc(fmtDate(c.start_date)) : ""}${c.end_date ? " → " + esc(fmtDate(c.end_date)) : ""}</p>
    <p><b>Report:</b> ${esc(String(c.views ?? 0))} views · ${esc(String(c.clicks ?? 0))} clicks · ${esc(String(c.messages ?? 0))} messages · ${esc(String(c.leads ?? 0))} leads</p>
    <div class="btn-row">
      ${c.status !== "active" ? `<button class="btn small-btn" data-cp-go="active" data-id="${c.id}" type="button">Launch</button>` : `<button class="btn ghost small-btn" data-cp-go="paused" data-id="${c.id}" type="button">Pause</button>`}
      ${c.status !== "ended" ? `<button class="btn ghost small-btn" data-cp-go="ended" data-id="${c.id}" type="button">End</button>` : ""}
      <button class="btn ghost small-btn" data-cp-edit="${c.id}" type="button">Edit</button>
      <button class="btn ghost small-btn" data-cp-del="${c.id}" type="button">Delete</button>
    </div></div>`;
  const csv = () => {
    const head = "id,headline,status,placement,city,daily_budget,total_budget,ppc,views,clicks,messages,leads,start_date,end_date";
    const lines = camps.map((c) => [c.id, `"${String(c.headline || "").replace(/"/g, '""')}"`, c.status, c.placement, c.city, c.daily_budget, c.total_budget, c.ppc, c.views ?? 0, c.clicks ?? 0, c.messages ?? 0, c.leads ?? 0, c.start_date || "", c.end_date || ""].join(","));
    const blob = new Blob([[head, ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "gettogether-campaigns.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  app.innerHTML = `<h1>My campaigns</h1>
  <p class="muted">Advertise your services to hosts — from PKR 300 a day, PKR 25 per click.</p>
  <div class="fn-tabs">${[["list", "My campaigns"], ["new", campEdit ? "Edit campaign" : "New campaign"]].map(([k, l]) => `<button type="button" class="fn-tab${campTab === k ? " on" : ""}" data-ct="${k}">${l}</button>`).join("")}</div>
  <div class="pf-panel" data-ct="list" ${campTab === "list" ? "" : "hidden"}>
    <div class="btn-row"><button class="btn ghost" id="cp-csv" type="button">Download report (CSV)</button><button class="btn ghost" onclick="window.print()" type="button">Print report (PDF)</button></div>
    ${camps.length ? camps.map(row).join("") : `<div class="empty">No campaigns yet. Create your first one — it starts as a draft, and you launch it when you are ready.</div>`}
  </div>
  <div class="pf-panel" data-ct="new" ${campTab === "new" ? "" : "hidden"}>${form(campEdit)}</div>
  <div class="page-end"></div>`;
  $$("[data-ct]").forEach((b) => b.addEventListener("click", () => { campTab = b.dataset.ct; if (campTab === "list") campEdit = null; renderCampaigns(); }));
  const csvBtn = $("#cp-csv");
  if (csvBtn) csvBtn.addEventListener("click", csv);
  $$("[data-cp-go]").forEach((b) => b.addEventListener("click", async () => {
    const r = await apiPut("/api/campaigns/" + encodeURIComponent(b.dataset.id), { status: b.dataset.cpGo });
    if (r.ok){ toast("Campaign " + b.dataset.cpGo + "."); renderCampaigns(); } else toast(r.error || "Could not update the campaign.");
  }));
  $$("[data-cp-edit]").forEach((b) => b.addEventListener("click", () => { campEdit = camps.find((c) => String(c.id) === b.dataset.cpEdit) || null; campTab = "new"; renderCampaigns(); }));
  $$("[data-cp-del]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Delete this campaign?")) return;
    await apiDel("/api/campaigns/" + encodeURIComponent(b.dataset.cpDel));
    renderCampaigns();
  }));
  const save = $("#cp-save");
  if (save) save.addEventListener("click", async () => {
    const payload = {
      headline: $("#cp-head").value.trim(), body: $("#cp-body").value.trim(), category: $("#cp-cat").value,
      city: $("#cp-city").value.trim(), radiusKm: +$("#cp-radius").value || 25, target: $("#cp-target").value,
      startDate: $("#cp-start").value, endDate: $("#cp-end").value, placement: $("#cp-place").value,
      ppc: +$("#cp-ppc").value || 25, dailyBudget: +$("#cp-daily").value || 300, totalBudget: +$("#cp-total").value || 3000,
    };
    const note = $("#cp-note");
    const r = campEdit ? await apiPut("/api/campaigns/" + encodeURIComponent(campEdit.id), payload) : await apiPost("/api/campaigns", payload);
    if (r.ok){ toast(campEdit ? "Campaign saved." : "Campaign created as a draft — launch it when you are ready."); campEdit = null; campTab = "list"; renderCampaigns(); }
    else if (note) note.innerHTML = `<div class="err">${esc(r.error || "Could not save the campaign.")}</div>`;
  });
  const cancel = $("#cp-cancel");
  if (cancel) cancel.addEventListener("click", () => { campEdit = null; campTab = "list"; renderCampaigns(); });
}
/* ---------- Greeting cards: 7 types, full-size PNG download/share ---------- */
const GT_GREETINGS = [
  { id: "birthday", name: "Birthday", bg: "#fdf0f3", ink: "#6d1220", accent: "#c19a4b", img: "/assets/birthday.webp", label: "Happy Birthday", msg: "Wishing you a day full of laughter, cake and the people you love most." },
  { id: "wedding", name: "Wedding", bg: "#fdf6ec", ink: "#3d2b12", accent: "#c19a4b", img: "/assets/couple-shaadi.webp", label: "Happy Wedding", msg: "Two hearts, one beautiful journey — wishing you a lifetime of love and happiness." },
  { id: "nikah", name: "Nikah", bg: "#f3fbf3", ink: "#14532d", accent: "#c19a4b", img: "/assets/nikah.jpg", label: "Nikah Mubarak", msg: "May your Nikah be blessed with love, peace and countless happy moments together." },
  { id: "eid", name: "Eid", bg: "#eef7f0", ink: "#14532d", accent: "#c19a4b", img: "/assets/eid.webp", label: "Eid Mubarak", msg: "Eid Mubarak! May this Eid bring joy, blessings and sweet moments to your family." },
  { id: "anniversary", name: "Anniversary", bg: "#fdf0f3", ink: "#6d1220", accent: "#c19a4b", img: "/assets/anniversary.png", label: "Happy Anniversary", msg: "Another year of love, laughter and beautiful memories — happy anniversary!" },
  { id: "aqiqa", name: "Aqiqa", bg: "#f0f7fd", ink: "#1e3a5f", accent: "#c19a4b", img: "/assets/aqiqa.webp", label: "Aqiqa Mubarak", msg: "Welcome to the world, little one — may your life be blessed with health and happiness." },
  { id: "thankyou", name: "Thank You", bg: "#fdf6ec", ink: "#3d2b12", accent: "#6d1220", img: "/assets/guests-celebration.webp", label: "Thank You", msg: "Thank you for being part of our celebration — your presence meant the world to us." },
];
let greetType = "birthday";
async function renderGreetings(){
  if (!requireAuth()) return;
  renderNav("Home");
  const g = GT_GREETINGS.find((x) => x.id === greetType) || GT_GREETINGS[0];
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Greeting cards</h1>
  <p class="muted">Seven greeting cards — pick one, write your words, download it as a full-size PNG or share it.</p>
  <div class="chip-row">${GT_GREETINGS.map((x) => `<button type="button" class="chip ${x.id === g.id ? "on" : ""}" data-gt="${x.id}">${x.name}</button>`).join("")}</div>
  <div class="card" id="gt-card-preview" style="background:${g.bg};color:${g.ink};text-align:center;padding:0;overflow:hidden">
    <img src="${g.img}" alt="" style="width:100%;height:220px;object-fit:cover;display:block">
    <div style="padding:22px 18px 26px">
      <p style="letter-spacing:.25em;text-transform:uppercase;color:${g.accent};font-weight:700;margin:0">${esc(g.label)}</p>
      <h2 style="font-family:Georgia,serif;margin:10px 0" id="gt-to-line">To: <span id="gt-to-name">Someone special</span></h2>
      <p id="gt-msg-line" style="font-size:17px;line-height:1.6">${esc(g.msg)}</p>
      <p class="muted small" id="gt-from-line">— ${esc(user.name || "GetTogether")}</p>
      <p class="muted small">GetTogether · Every Celebration, Together</p>
    </div>
  </div>
  <div class="card"><h3 style="margin-top:0">Your words</h3>
  <label for="gt-to">To (name)</label><input id="gt-to" value="Someone special">
  <label for="gt-msg">Message</label><textarea id="gt-msg" rows="3">${esc(g.msg)}</textarea>
  <label for="gt-from">From</label><input id="gt-from" value="${esc(user.name || "")}">
  <div class="btn-row"><button class="btn" id="gt-download" type="button">Download PNG</button><button class="btn gold" id="gt-share" type="button">Share</button></div>
  <div id="gt-note"></div></div>`;
  $$("[data-gt]").forEach((b) => b.addEventListener("click", () => { greetType = b.dataset.gt; renderGreetings(); }));
  const sync = () => {
    $("#gt-to-name").textContent = $("#gt-to").value.trim() || "Someone special";
    $("#gt-msg-line").textContent = $("#gt-msg").value.trim() || g.msg;
    $("#gt-from-line").textContent = "— " + ($("#gt-from").value.trim() || "GetTogether");
  };
  ["gt-to", "gt-msg", "gt-from"].forEach((id) => $("#" + id).addEventListener("input", sync));
  const drawPNG = () => new Promise((resolve) => {
    const cv = document.createElement("canvas");
    cv.width = 1080; cv.height = 1350;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = g.bg; ctx.fillRect(0, 0, 1080, 1350);
    const finish = (img) => {
      if (img){
        const iw = img.naturalWidth, ih = img.naturalHeight, scale = Math.max(1080 / iw, 520 / ih);
        const w = iw * scale, h = ih * scale;
        ctx.drawImage(img, (1080 - w) / 2, (520 - h) / 2, w, h);
      } else { ctx.fillStyle = g.accent; ctx.fillRect(0, 0, 1080, 520); }
      ctx.fillStyle = g.accent; ctx.fillRect(90, 560, 900, 4);
      ctx.fillStyle = g.accent; ctx.textAlign = "center";
      ctx.font = "700 34px Georgia, serif"; ctx.fillText(g.label.toUpperCase(), 540, 640);
      const to = $("#gt-to").value.trim() || "Someone special";
      ctx.fillStyle = g.ink; ctx.font = "700 64px Georgia, serif";
      ctx.fillText("To: " + to, 540, 740, 960);
      ctx.font = "30px Georgia, serif";
      const words = ($("#gt-msg").value.trim() || g.msg).split(/\s+/);
      const lines = []; let line = "";
      for (const w of words){ const t = line ? line + " " + w : w; if (ctx.measureText(t).width > 880){ lines.push(line); line = w; } else line = t; }
      if (line) lines.push(line);
      lines.slice(0, 6).forEach((l, i) => ctx.fillText(l, 540, 830 + i * 48));
      ctx.font = "italic 32px Georgia, serif";
      ctx.fillText("— " + ($("#gt-from").value.trim() || "GetTogether"), 540, 830 + Math.min(lines.length, 6) * 48 + 60);
      ctx.fillStyle = g.accent; ctx.font = "700 26px Arial, sans-serif";
      ctx.fillText("GetTogether · Every Celebration, Together", 540, 1290);
      resolve(cv);
    };
    const img = new Image();
    img.onload = () => finish(img); img.onerror = () => finish(null);
    img.src = g.img;
  });
  $("#gt-download").addEventListener("click", async () => {
    const cv = await drawPNG();
    cv.toBlob((blob) => {
      if (!blob){ toast("Could not make the PNG."); return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "gettogether-greeting-" + g.id + ".png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast("Greeting card downloaded.");
    }, "image/png");
  });
  $("#gt-share").addEventListener("click", async () => {
    const cv = await drawPNG();
    cv.toBlob(async (blob) => {
      if (!blob){ toast("Could not make the PNG."); return; }
      const file = new File([blob], "gettogether-greeting-" + g.id + ".png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })){
        try { await navigator.share({ files: [file], title: g.label }); return; } catch (e) {}
      }
      toast("Sharing is not available here — please download the PNG first.");
    }, "image/png");
  });
}
/* ---------- Wishes wall (host approval / moderation) ---------- */
async function loadWishesPanel(ev){
  const host = $("#gt-wishes-body"); if (!host) return;
  const d = await apiGet("/api/events/" + encodeURIComponent(ev.id) + "/wishes");
  const wishes = d.ok ? (d.wishes || []) : [];
  const isHost = wishes.some((w) => w.status === "pending" || w.status === "rejected");
  host.innerHTML = `
  ${wishes.length ? wishes.map((w) => `<div class="card soft" style="margin:8px 0"><b>${esc(w.guestName || "A guest")}</b> ${w.status && w.status !== "approved" ? `<span class="pill gold">${esc(w.status)}</span>` : ""}<p style="margin:6px 0 0">${esc(w.message)}</p>
  ${isHost ? `<div class="btn-row">${w.status === "pending" ? `<button class="btn small-btn" data-wish-ok="${w.id}" type="button">Approve</button><button class="btn ghost small-btn" data-wish-no="${w.id}" type="button">Reject</button>` : ""}<button class="btn ghost small-btn" data-wish-del="${w.id}" type="button">Delete</button></div>` : ""}</div>`).join("") : `<div class="empty">No wishes yet — be the first to leave one for the hosts.</div>`}
  <form id="wish-form"><label for="wish-name">Your name</label><input id="wish-name" value="${esc(user && user.name ? user.name : "")}" placeholder="Your name">
  <label for="wish-msg">Your wish</label><textarea id="wish-msg" rows="2" placeholder="Write a warm wish for the hosts…"></textarea>
  <div class="btn-row"><button class="btn" type="submit">Post wish</button></div><div id="wish-note"></div></form>`;
  $$("[data-wish-ok]").forEach((b) => b.addEventListener("click", async () => { await apiPut("/api/events/" + encodeURIComponent(ev.id) + "/wishes/" + encodeURIComponent(b.dataset.wishOk), { status: "approved" }); loadWishesPanel(ev); }));
  $$("[data-wish-no]").forEach((b) => b.addEventListener("click", async () => { await apiPut("/api/events/" + encodeURIComponent(ev.id) + "/wishes/" + encodeURIComponent(b.dataset.wishNo), { status: "rejected" }); loadWishesPanel(ev); }));
  $$("[data-wish-del]").forEach((b) => b.addEventListener("click", async () => { await apiDel("/api/events/" + encodeURIComponent(ev.id) + "/wishes/" + encodeURIComponent(b.dataset.wishDel)); loadWishesPanel(ev); }));
  $("#wish-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await apiPost("/api/events/" + encodeURIComponent(ev.id) + "/wishes", { guestName: $("#wish-name").value.trim(), message: $("#wish-msg").value.trim() });
    const note = $("#wish-note");
    if (r.ok){ if (note) note.innerHTML = `<div class="ok-note">Your wish is waiting for the host's approval.</div>`; loadWishesPanel(ev); }
    else if (note) note.innerHTML = `<div class="err">${esc(r.error || "Could not post your wish.")}</div>`;
  });
}
async function loadInviteWishes(token){
  const host = $("#invite-wishes"); if (!host) return;
  const d = await apiGet("/api/invite/" + encodeURIComponent(token) + "/wishes");
  const wishes = d.ok ? (d.wishes || []) : [];
  host.innerHTML = `
  ${wishes.length ? wishes.map((w) => `<div class="card soft" style="margin:8px 0"><b>${esc(w.guestName || "A guest")}</b><p style="margin:6px 0 0">${esc(w.message)}</p></div>`).join("") : `<div class="empty">No wishes yet — be the first to leave one.</div>`}
  <form id="iwish-form"><label for="iwish-name">Your name</label><input id="iwish-name" placeholder="Your name">
  <label for="iwish-msg">Your wish</label><textarea id="iwish-msg" rows="2" placeholder="Write a warm wish for the hosts…"></textarea>
  <div class="btn-row"><button class="btn" type="submit">Post wish</button></div><div id="iwish-note"></div></form>`;
  $("#iwish-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const r = await apiPost("/api/invite/" + encodeURIComponent(token) + "/wishes", { guestName: $("#iwish-name").value.trim(), message: $("#iwish-msg").value.trim() });
    const note = $("#iwish-note");
    if (r.ok){ if (note) note.innerHTML = `<div class="ok-note">Your wish is waiting for the host's approval.</div>`; loadInviteWishes(token); }
    else if (note) note.innerHTML = `<div class="err">${esc(r.error || "Could not post your wish.")}</div>`;
  });
}
/* ---------- Print: invitation card per religion + Nikah Nama ---------- */
async function renderPrint(id){
  if (!requireAuth()) return;
  renderNav("Card");
  app.innerHTML = `<button class="backlink print-hide" onclick="go('#/card/${esc(id)}')">‹ Back to card</button><div class="card">Loading print view…</div>`;
  const ev = await loadEvent(id);
  if (!ev){ app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><div class="empty">This event could not be found.</div>`; return; }
  if (typeof gtResolveThemes === "function") await gtResolveThemes(ev);
  const subs = (ev.subEvents || []).filter((s) => s.enabled !== false);
  const isNikah = ev.religion === "muslim" && /nikah|wedding|baraat|walima|mehndi/i.test((ev.eventType || "") + " " + subs.map((s) => s.name).join(" "));
  /* v14: the certificate uses the NIKAH function's own date/venue — it
     used to silently reuse the first function (Mehndi). If the Nikah
     function has no date/venue yet, say so — never borrow another
     function's details. */
  const nikahSub = subs.find((s) => /nikah/i.test(s.name || "")) || null;
  const nikahDate = nikahSub && nikahSub.dateText ? fmtDate(nikahSub.dateText) : "Date to be set";
  const nikahVenue = nikahSub && nikahSub.venue ? nikahSub.venue + (nikahSub.venueAddress ? ", " + nikahSub.venueAddress : "") : "Venue to be set";
  app.innerHTML = `<button class="backlink print-hide" onclick="go('#/card/${esc(ev.id)}')">‹ Back to card</button>
  <h1 class="print-hide">Print — ${esc(ev.title)}</h1>
  <p class="muted print-hide">Print the invitation card${isNikah ? " and the Nikah Nama" : ""}, or save them as PDF from the print dialog.</p>
  <div class="btn-row print-hide"><button class="btn" onclick="window.print()" type="button">Print / Save as PDF</button></div>
  <div id="print-area">
    <div class="print-card">
      <h2 style="text-align:center">${esc(ev.title)}</h2>
      <p style="text-align:center" class="muted">${esc(ev.eventType || "")} · ${esc(ev.city || "")}, ${esc(ev.country || "")}</p>
      ${(() => { const withDetails = subs.filter((s) => s.dateText || s.venue); const toPrint = withDetails.length ? withDetails : subs.slice(0, 1); return toPrint.map((s) => (typeof gtPremiumCardHTML === "function" ? gtPremiumCardHTML(ev, s, (typeof gtThemeForSub === "function" ? gtThemeForSub(ev, s) : {}) || {}) : "")).join(""); })()}
      ${subs.map((s) => `<p><b>${esc(s.name)}</b> — ${esc(fmtDate(s.dateText) || "Date to be announced")} ${esc(s.timeText || "")} · ${esc(s.venue || "Venue to be set")}${s.venueAddress ? " · " + esc(s.venueAddress) : ""}</p>`).join("")}
    </div>
    ${isNikah ? `<div class="print-card nikah-nama">
      <h2 style="text-align:center">Nikah Nama</h2>
      <p style="text-align:center" class="muted">Marriage Certificate</p>
      <p>This is to certify that the Nikah of</p>
      <p style="text-align:center;font-size:20px"><b>${esc(ev.host1 || "")}</b> &nbsp;and&nbsp; <b>${esc(ev.host2 || "")}</b></p>
      <p>was solemnised on <b>${esc(nikahDate)}</b> at <b>${esc(nikahVenue)}</b>, ${esc(ev.city || "")}, ${esc(ev.country || "")}.</p>
      <p class="muted small">Event: ${esc(ev.title)} · Invite code: ${esc(ev.inviteCode || "—")}</p>
      <div style="display:flex;justify-content:space-between;margin-top:48px;gap:24px">
        <div style="flex:1;text-align:center;border-top:1px solid #111;padding-top:6px">Bride</div>
        <div style="flex:1;text-align:center;border-top:1px solid #111;padding-top:6px">Groom</div>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:40px;gap:24px">
        <div style="flex:1;text-align:center;border-top:1px solid #111;padding-top:6px">Witness 1</div>
        <div style="flex:1;text-align:center;border-top:1px solid #111;padding-top:6px">Witness 2</div>
        <div style="flex:1;text-align:center;border-top:1px solid #111;padding-top:6px">Nikah Khawan</div>
      </div>
    </div>` : ""}
  </div>
  <div class="page-end print-hide"></div>`;
}
/* ---------- Card + story ---------- */
async function loadEvent(id){
  const d = await apiGet("/api/events/" + encodeURIComponent(id));
  return d && d.ok ? d.event : null;
}
function storySlides(ev){
  /* Premium story slides (hero → invited → functions → Save the Date →
     thank-you, in the picked story style's palette) — premium.js. */
  if (typeof gtStorySlidesHTML === "function") return gtStorySlidesHTML(ev);
  const subs = (ev.subEvents || []).filter(s => s.enabled !== false);
  return subs.map(s => {
    const bg = s.cardBg || "#fdf6f0", ink = s.cardInk || "#111", acc = s.cardAccent || "#7F1D2E";
    const img = s.cardImageUrl || imgFor(s.name);
    const maps = s.venueAddress ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.venueAddress + (s.venue ? ", " + s.venue : "")) : (s.venueLat ? "https://www.google.com/maps?q=" + s.venueLat + "," + s.venueLng : "");
    return `<section class="story-slide" style="background:${esc(bg)};color:${esc(ink)}">
      <p class="small" style="letter-spacing:.2em;text-transform:uppercase;color:${esc(acc)};font-weight:700">${esc(s.name)}</p>
      <img src="${esc(img)}" alt="${esc(s.name)}" loading="lazy">
      <div class="names">${esc(ev.host1 || "")}${ev.host2 ? " & " + esc(ev.host2) : ""}</div>
      <p><b>${esc(fmtDate(s.dateText) || "Date to be set")}</b> ${esc(s.timeText || "")}</p>
      ${s.greeting ? `<p><i>“${esc(s.greeting)}”</i></p>` : ""}
      <div class="venue-block"><b>${esc(s.venue || "Venue to be set")}</b><br><span class="muted small">${esc(s.venueAddress || "")}</span>
      ${maps ? `<br><a href="${esc(maps)}" target="_blank" rel="noopener">Get Directions ↗</a>` : ""}${maps && typeof GTQR !== "undefined" ? `<div class="story-qr">${(() => { try { return GTQR.svg(maps, { size: 120 }); } catch (e) { return ""; } })()}</div>` : ""}</div>
    </section>`;
  }).join("");
}
function rsvpFormHTML(ev, token){
  const fns = (ev.subEvents || []).filter(s => s.enabled !== false).map(s => s.name);
  return `<form id="rsvp-form"><label for="rsvp-name">Your name</label><input id="rsvp-name" required placeholder="Your full name">
  <label for="rsvp-phone">Phone (optional)</label><input id="rsvp-phone" type="tel" placeholder="${gtPhonePlaceholder()}">
  <div class="btn-row"><div style="flex:1"><label for="rsvp-adults">Adults</label><input id="rsvp-adults" type="number" min="0" value="1"></div><div style="flex:1"><label for="rsvp-kids">Children</label><input id="rsvp-kids" type="number" min="0" value="0"></div></div>
  ${fns.length ? `<label>Which functions will you attend?</label><div class="chip-row" id="rsvp-fns">${fns.map(f => `<button type="button" class="chip on" data-f="${esc(f)}">${esc(f)}</button>`).join("")}</div>` : ""}
  <div class="btn-row"><button class="btn" type="submit" data-status="confirmed">Confirm — I'll be there</button><button class="btn ghost" type="button" id="rsvp-maybe">Can still come</button><button class="btn ghost" type="button" id="rsvp-decline">Can't make it</button></div>
  <div id="rsvp-note"></div></form>`;
}
function bindRsvp(ev, token){
  const form = $("#rsvp-form"); if (!form) return;
  $$("#rsvp-fns .chip").forEach(b => b.addEventListener("click", () => b.classList.toggle("on")));
  const send = async status => {
    const fns = $$("#rsvp-fns .chip.on").map(b => b.dataset.f);
    const d = await apiPost("/api/invite/" + encodeURIComponent(token) + "/rsvp", { name: $("#rsvp-name").value.trim(), phone: $("#rsvp-phone").value.trim(), adults: +$("#rsvp-adults").value || 0, kids: +$("#rsvp-kids").value || 0, functions: fns, status });
    const note = $("#rsvp-note");
    if (d.ok){ if (note) note.innerHTML = `<div class="ok-note">${status === "confirmed" ? "Thank you! Your RSVP is confirmed." : status === "maybe" ? "Thanks! We've noted you might come." : "Thanks for letting us know."}</div>`; }
    else if (note) note.innerHTML = `<div class="err">${esc(d.error || "Could not send your RSVP. Please try again.")}</div>`;
  };
  form.addEventListener("submit", e => { e.preventDefault(); if (!$("#rsvp-name").value.trim()){ toast("Please enter your name."); return; } send("confirmed"); });
  const dec = $("#rsvp-decline");
  if (dec) dec.addEventListener("click", () => { if (!$("#rsvp-name").value.trim()){ toast("Please enter your name first."); return; } send("declined"); });
  const may = $("#rsvp-maybe");
  if (may) may.addEventListener("click", () => { if (!$("#rsvp-name").value.trim()){ toast("Please enter your name first."); return; } send("maybe"); });
}
function giftFormHTML(ev, token){
  const amounts = (ev.salamiAmounts && ev.salamiAmounts.length ? ev.salamiAmounts : SALAMI_PRESETS);
  const methods = payMethods(ev.country || (user && user.country) || "Pakistan");
  return `<div class="card"><h3 style="margin-top:0">Send a Gift <span class="pill gold">Cash — pay outside the app</span></h3>
  <p class="muted small">There is no payment inside the app. Pay the host in cash — JazzCash, EasyPaisa, bank transfer or cash — using the details below, then record your gift here with a payment-proof screenshot so the host can track it.</p>
  <div class="chip-row" id="gift-amounts">${amounts.map(a => `<button type="button" class="chip" data-a="${a}">${money(a, ev.country)}</button>`).join("")}</div>
  <form id="gift-form">
    <label for="gift-name">Your name</label><input id="gift-name" required placeholder="Your full name">
    <label for="gift-amt">Amount (${esc((COUNTRIES.find(c => c.name === ev.country) || {}).cur || "PKR")})</label><input id="gift-amt" type="number" min="1" required placeholder="Enter amount">
    <label for="gift-method">Payment method</label><select id="gift-method">${methods.map(m => `<option>${esc(m)}</option>`).join("")}</select>
    <div class="kv"><span>Wallet / account</span><b>${esc(ev.payWalletName || "")} ${esc(ev.payWalletNumber || ev.payBankAccount || "—")}</b></div>
    <label for="gift-msg">Message (optional)</label><input id="gift-msg" placeholder="A short message for the hosts">
    <label for="gift-proof">Proof screenshot (optional)</label><input type="file" id="gift-proof" accept="image/*">
    <label for="gift-track">Payment tracking link (optional)</label><input id="gift-track" placeholder="Paste a tracking link, if you have one">
    <div class="btn-row"><button class="btn" type="submit">Record gift — paid in cash</button></div>
    <div id="gift-note"></div>
  </form></div>`;
}
function bindGift(ev, token){
  const form = $("#gift-form"); if (!form) return;
  $$("#gift-amounts .chip").forEach(b => b.addEventListener("click", () => {
    $$("#gift-amounts .chip").forEach(x => x.classList.remove("on")); b.classList.add("on");
    $("#gift-amt").value = b.dataset.a;
  }));
  form.addEventListener("submit", async e => {
    e.preventDefault();
    let proofBase64 = null, proofMime = null;
    const f = $("#gift-proof").files[0];
    if (f){ proofMime = f.type; proofBase64 = await new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(f); }); }
    const d = await apiPost("/api/invite/" + encodeURIComponent(token) + "/gift", { guestName: $("#gift-name").value.trim(), amount: +$("#gift-amt").value, message: $("#gift-msg").value.trim(), method: $("#gift-method").value, trackingLink: $("#gift-track").value.trim(), proofBase64, proofMime });
    const note = $("#gift-note");
    if (d.ok && note) note.innerHTML = `<div class="ok-note">Thank you! Your cash gift was recorded. Gift ID: ${esc(d.id || "")}. The host can see it in the gift tracker.</div>`;
    else if (note) note.innerHTML = `<div class="err">${esc(d.error || "Could not record your gift.")}</div>`;
  });
}
function shareBlock(ev){
  const url = location.origin + "/app#/invite/" + (ev.inviteToken || "");
  const wa = "https://wa.me/?text=" + encodeURIComponent("You are invited to " + (ev.title || "our celebration") + "! " + url);
  return `<div class="card"><h3 style="margin-top:0">Share the invitation</h3>
  <p>Invite code: <b style="letter-spacing:.12em">${esc(ev.inviteCode || "—")}</b></p>
  <p class="small muted" style="word-break:break-all">${esc(url)}</p>
  <div class="btn-row"><button class="btn small-btn" id="share-copy">Copy invite link</button><a class="btn gold small-btn" href="${wa}" target="_blank" rel="noopener">Share on WhatsApp</a></div>
  <div id="share-qr"></div>
  <p class="small muted">Guests can also join with the invite code on the Home screen.</p></div>`;
}
function bindShare(ev){
  /* Real QR code for the invite link (v13, public/qr.js). */
  const qrHost = $("#share-qr");
  if (qrHost && typeof GTQR !== "undefined"){
    try { qrHost.innerHTML = `<p class="small muted">Scan to open the invitation</p>` + GTQR.svg(location.origin + "/app#/invite/" + (ev.inviteToken || ""), { size: 180 }); } catch (e) {}
  }
  const b = $("#share-copy"); if (!b) return;
  b.addEventListener("click", async () => {
    const url = location.origin + "/app#/invite/" + (ev.inviteToken || "");
    try { await navigator.clipboard.writeText(url); toast("Invite link copied."); }
    catch(e){ prompt("Copy this invite link:", url); }
  });
}
/* Premium story player helpers — the full-screen animated story
   (cover opening → swipe-up slides) lives in public/premium.js. */
function wireStoryPlayer(ev){
  const b = document.getElementById("gt-play-story");
  if (b) b.addEventListener("click", () => { if (typeof gtOpenStoryPlayer === "function") gtOpenStoryPlayer(ev); });
}
function appendStoryPicker(ev, hostEl){
  if (typeof gtStoryStylePickerHTML !== "function") return;
  const host = document.createElement("div");
  host.innerHTML = gtStoryStylePickerHTML(ev);
  (hostEl || app).appendChild(host.firstChild);
  if (typeof gtBindStoryStylePicker === "function") gtBindStoryStylePicker(ev);
}
/* Card page tab memory + live preview (v8): the card preview sits at the
   top of the page; Details / Photos / Story / Share / Gifts live in
   tabs below it. Any change made in a tab re-renders the preview in
   place — the user sees it apply right away, without losing the tab. */
let rcActiveTab = "details";
async function refreshCardPreview(ev){
  const host = document.getElementById("gt-card-preview");
  if (!host) return;
  const fresh = await loadEvent(ev.id);
  if (!fresh) return;
  if (typeof gtResolveThemes === "function") await gtResolveThemes(fresh);
  if (typeof gtResetPhotos === "function") gtResetPhotos(fresh);
  const cd = countdownParts(firstDate(fresh));
  host.innerHTML = `${cd ? `<div class="countdown"><div><b>${cd.days}</b>days</div><div><b>${cd.hrs}</b>hours</div><div><b>${cd.min}</b>mins</div></div>` : ""}${premiumCardsHTML(fresh)}`;
  Object.assign(ev, fresh);
}
/* Photos tab (v8): every picture on the card has a change control —
   the main photo, one per function, and the bride/groom portraits.
   Upload your own photo, pick one of the occasion's photos (the
   project's own asset is copied into the uploads store, so it behaves
   like any user photo), or go back to the occasion default. */
async function drawPhotosTab(ev){
  const host = document.getElementById("gt-photos-body");
  if (!host) return;
  const subs = (ev.subEvents || []).filter(s => s.enabled !== false);
  const first = subs[0];
  const poolFor = async (name) => {
    try {
      const d = await apiGet("/api/themes?religion=" + encodeURIComponent(ev.religion || "muslim") + "&category=" + encodeURIComponent(name));
      const list = (d && d.ok && d.themes) || [];
      const imgs = [...new Set(list.map(t => t.img).filter(Boolean))];
      if (typeof imgFor === "function"){ const own = imgFor(name); if (own && !imgs.includes(own)) imgs.unshift(own); }
      return imgs.slice(0, 9);
    } catch (e) { return (typeof imgFor === "function" && imgFor(name)) ? [imgFor(name)] : []; }
  };
  const slots = [
    { key: "main", label: "Main photo — cover & story hero", occasion: first ? first.name : (ev.eventType || "Celebration"), current: ev.couplePhotoUrl || "", def: first && typeof imgFor === "function" ? imgFor(first.name) : "", isCustom: !!ev.couplePhotoUrl, pool: first ? await poolFor(first.name) : [] },
    ...subs.map(s => ({ key: "sub:" + s.id, label: s.name + " photo", occasion: s.name, current: s.cardImageUrl || "", def: typeof imgFor === "function" ? imgFor(s.name) : "", isCustom: !!s.cardImageUrl, pool: null, sub: s })),
    { key: "bride", label: "Bride photo (portraits on the card)", occasion: "Bride", current: ev.bridePhotoUrl || "", def: "", isCustom: !!ev.bridePhotoUrl, pool: [] },
    { key: "groom", label: "Groom photo (portraits on the card)", occasion: "Groom", current: ev.groomPhotoUrl || "", def: "", isCustom: !!ev.groomPhotoUrl, pool: [] },
  ];
  for (const sl of slots){ if (sl.pool === null) sl.pool = await poolFor(sl.sub.name); }
  const slotHTML = (sl) => {
    const thumb = sl.current ? `<img class="gt-photo-thumb" src="${esc(sl.current)}" alt="">`
      : sl.def ? `<img class="gt-photo-thumb" src="${esc(sl.def)}" alt="" style="opacity:.85">`
      : `<span class="gt-photo-thumb" style="display:grid;place-items:center;background:var(--soft);color:var(--dim);font-size:12px;text-align:center">Not set</span>`;
    return `<div class="gt-photo-slot">${thumb}
    <div style="flex:1;min-width:0"><b>${esc(sl.label)}</b>
    <p class="muted small" style="margin:2px 0 8px">${sl.isCustom ? "Your photo — change it, or go back to the occasion default." : (sl.def ? "Occasion default — change it to your own photo, or pick another " + esc(sl.occasion) + " photo." : "Not set yet — upload a photo to show the portraits on the card.")}</p>
    <div class="btn-row" style="margin:0;flex-wrap:wrap">
      <button type="button" class="btn ghost small-btn" data-photo-upload="${esc(sl.key)}">Upload photo</button>
      ${sl.pool && sl.pool.length ? `<button type="button" class="btn ghost small-btn" data-photo-pick="${esc(sl.key)}">Choose from ${esc(sl.occasion)} photos</button>` : ""}
      ${sl.isCustom ? `<button type="button" class="btn ghost small-btn" data-photo-default="${esc(sl.key)}">Use occasion default</button>` : ""}
    </div>
    <input type="file" accept="image/*" data-photo-file="${esc(sl.key)}" hidden>
    <div class="gt-photo-pick" data-photo-grid="${esc(sl.key)}" hidden></div></div></div>`;
  };
  host.innerHTML = `<p class="muted small">Every picture on the card can be changed. Upload your own photo, or pick one of the occasion's photos. If you choose nothing, the card uses the occasion's default photo.</p>` + slots.map(slotHTML).join("");
  const savePhoto = async (key, uploadKey) => {
    let d;
    if (key === "main") d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { couplePhotoKey: uploadKey });
    else if (key === "bride") d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { bridePhotoKey: uploadKey });
    else if (key === "groom") d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { groomPhotoKey: uploadKey });
    else if (key.startsWith("sub:")) d = await apiPut("/api/events/" + encodeURIComponent(ev.id) + "/sub-events/" + encodeURIComponent(key.slice(4)), { cardImageKey: uploadKey });
    else return;
    if (d && d.ok){ await refreshCardPreview(ev); drawPhotosTab(ev); toast(uploadKey ? "Photo updated — see the card above." : "Back to the occasion default photo."); }
    else toast((d && d.error) || "Could not save the photo.");
  };
  host.querySelectorAll("[data-photo-upload]").forEach(b => b.addEventListener("click", () => {
    const inp = host.querySelector(`input[data-photo-file="${CSS.escape(b.dataset.photoUpload)}"]`);
    if (inp) inp.click();
  }));
  host.querySelectorAll("input[data-photo-file]").forEach(inp => inp.addEventListener("change", async () => {
    const f = inp.files[0]; if (!f) return;
    const b64 = await new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(f); });
    const d = await apiPost("/api/uploads", { dataBase64: b64, mimeType: f.type });
    if (!d.ok){ toast(d.error || "Upload failed — please try a smaller image (up to 12 MB)."); return; }
    savePhoto(inp.dataset.photoFile, d.key);
  }));
  host.querySelectorAll("[data-photo-pick]").forEach(b => b.addEventListener("click", () => {
    const grid = host.querySelector(`[data-photo-grid="${CSS.escape(b.dataset.photoPick)}"]`);
    if (!grid) return;
    if (!grid.hidden){ grid.hidden = true; return; }
    const sl = slots.find(x => x.key === b.dataset.photoPick);
    grid.innerHTML = (sl.pool || []).map(u => `<img src="${esc(u)}" alt="" data-asset="${esc(u.replace(/^\/assets\//, ""))}" loading="lazy">`).join("");
    grid.hidden = false;
    grid.querySelectorAll("img").forEach(im => im.addEventListener("click", async () => {
      grid.querySelectorAll("img").forEach(x => x.classList.remove("sel"));
      im.classList.add("sel");
      const d = await apiPost("/api/uploads", { asset: im.dataset.asset });
      if (!d.ok){ toast(d.error || "Could not use that photo."); return; }
      savePhoto(b.dataset.photoPick, d.key);
    }));
  }));
  host.querySelectorAll("[data-photo-default]").forEach(b => b.addEventListener("click", () => savePhoto(b.dataset.photoDefault, "")));
}
function premiumCardsHTML(ev, guest){
  if (typeof gtPremiumCardHTML !== "function") return "";
  const subs = (ev.subEvents || []).filter(s => s.enabled !== false);
  if (!subs.length) return "";
  /* v14: the "Your invitation cards — exactly what your guests receive"
     line is host-facing copy — guests and the public invite page never
     see it. */
  return `<div class="card">${guest ? "" : `<div class="sub-head">Your invitation cards — exactly what your guests receive</div>`}${subs.map(s => gtPremiumCardHTML(ev, s, gtThemeForSub(ev, s) || {})).join("")}</div>`;
}
async function renderCard(id){
  if (!requireAuth()) return;
  renderNav("Card");
  if (!id){
    const events = await fetchEvents();
    if (!events.length){ app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Invitation card</h1>${user.role === "guest" ? `<div class="empty">No invitations yet. When someone invites you, their event will appear here. Ask the host for the invite code or link.</div><div class="btn-row"><button class="btn" onclick="joinByCode()">Join with invite code</button></div>` : `<div class="empty">You have no events yet. Create one first, then your card will appear here.</div><button class="btn" onclick="go('#/create')">Create an event</button><div class="btn-row"><button class="btn ghost" onclick="go('#/templates')">Browse card templates</button></div>`}`; return; }
    go("#/card/" + events[0].id); return;
  }
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><div class="card">Loading your card…</div>`;
  const ev = await loadEvent(id);
  if (!ev){ app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><div class="empty">This event could not be found. It may have been deleted.</div>`; return; }
  if (ev.isMine === false){ renderGuestCard(ev); return; } // invited guest: read-only view, no host controls
  recentView(ev.id, ev.title);
  if (typeof gtResolveThemes === "function") await gtResolveThemes(ev);
  if (typeof gtResetPhotos === "function") gtResetPhotos(ev);
  const cd = countdownParts(firstDate(ev));
  const storyHtml = storySlides(ev);
  const rcSubs = (ev.subEvents || []).filter(s => s.enabled !== false);
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button>
  <h1>${esc(ev.title)}</h1><p class="muted">${esc(ev.eventType || "")} · ${esc(ev.city || "")}, ${esc(ev.country || "")}</p>
  <div id="gt-card-preview">
  ${cd ? `<div class="countdown"><div><b>${cd.days}</b>days</div><div><b>${cd.hrs}</b>hours</div><div><b>${cd.min}</b>mins</div></div>` : ""}
  ${premiumCardsHTML(ev)}
  </div>
  <div class="btn-row"><button class="btn gold" id="gt-play-story" type="button">▶ Play the animated story</button><button class="btn ghost" onclick="go('#/guests/${esc(ev.id)}')">Guests</button><button class="btn ghost" onclick="go('#/print/${esc(ev.id)}')">Print card</button></div>
  <div class="tabs gt-card-tabs" id="gt-card-tabs" role="tablist">${["details", "photos", "story", "share", "gifts", "wishes"].map(t => `<button type="button" role="tab" data-tab="${t}" class="${t === "details" ? "on" : ""}">${{ details: "Details", photos: "Photos", story: "Story", share: "Share", gifts: "Gifts", wishes: "Wishes" }[t]}</button>`).join("")}</div>
  <div class="gt-tab-panel" data-panel="details">
  ${rcSubs.length ? `<div class="card"><h3 style="margin-top:0">Rearrange your card</h3>
  <p class="muted small">Drag the functions to change the order of the cards, and drag the blocks to change the order they appear in on a card.</p>
  <label>Functions — drag to reorder the cards</label>
  <div id="rc-fns">${rcSubs.map(s => `<div class="drag-item card soft" data-k="${esc(String(s.id))}" style="margin:8px 0;display:flex;align-items:center;gap:10px"><span class="drag-handle" title="Drag to reorder" aria-label="Drag to reorder">⠿</span><b>${esc(s.name)}</b></div>`).join("")}</div>
  <label for="rc-sec-fn">Card blocks for</label>
  <select id="rc-sec-fn">${rcSubs.map(s => `<option value="${esc(String(s.id))}">${esc(s.name)}</option>`).join("")}</select>
  <div id="rc-sections"></div></div>` : ""}
  <div class="card"><h3 style="margin-top:0">Card settings</h3>
  <label for="rc-lang">Card language</label>
  <select id="rc-lang">${GT_LANG_LIST.map(l => `<option value="${l.id}" ${ev.language === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}</select>
  <p class="muted small">The card and story are written in this language. Names you typed in English appear in that language's script — you can correct them below. The app itself stays in English.</p>
  <label for="rc-h1card">Name on the card — Host 1</label><input id="rc-h1card" value="${esc(ev.host1Card || "")}" placeholder="Leave empty to use the auto translation">
  <label for="rc-h2card">Name on the card — Host 2</label><input id="rc-h2card" value="${esc(ev.host2Card || "")}" placeholder="Leave empty to use the auto translation">
  <h4>Music</h4>
  <div class="small" id="rc-music-now">${ev.musicUrl ? `Now: <b>${esc(ev.musicTitle || "Selected song")}</b>${ev.musicArtist ? " — " + esc(ev.musicArtist) : ""}` : "No music chosen yet."}</div>
  <div class="btn-row"><button type="button" class="btn ghost small-btn" id="rc-music-play">Play / Pause</button></div>
  <div id="rc-music-list"><div class="empty">Loading songs…</div></div>
  <label for="rc-music-q">Search any song from the net</label>
  <div class="chat-input"><input id="rc-music-q" type="search" placeholder="Type a song name…"><button type="button" class="btn small-btn" id="rc-music-search">Search</button></div>
  <div id="rc-music-results"></div>
  ${rcSubs.map(s => `<label>Greeting — ${esc(s.name)}</label><textarea rows="2" data-rc-greet="${esc(s.id)}" data-fn="${esc(s.name)}" placeholder="e.g. Together with their families…">${esc(s.greeting || "")}</textarea>
  <label>Dress code — ${esc(s.name)}</label><input data-rc-dress="${esc(s.id)}" data-fn="${esc(s.name)}" value="${esc(s.dressCode || "")}" placeholder="e.g. Colourful traditional">`).join("")}
  <div id="rc-settings-note"></div></div>
  <div id="gt-story-style"></div>
  </div>
  <div class="gt-tab-panel" data-panel="photos" hidden>
  <div class="card"><h3 style="margin-top:0">Card photos</h3><div id="gt-photos-body"><div class="empty">Loading photos…</div></div></div>
  </div>
  <div class="gt-tab-panel" data-panel="story" hidden>
  ${storyHtml ? `<div class="gt-inline-story" role="region" aria-label="Invitation story">${storyHtml}</div><p class="muted small center">Swipe up inside the story to move through it — the page stays put.</p>` : `<div class="empty">No functions added yet.</div>`}
  </div>
  <div class="gt-tab-panel" data-panel="share" hidden>
  ${shareBlock(ev)}
  <div class="card"><h3 style="margin-top:0">RSVP — reply as a guest</h3>${rsvpFormHTML(ev, ev.inviteToken || "")}</div>
  </div>
  <div class="gt-tab-panel" data-panel="gifts" hidden>
  ${giftFormHTML(ev, ev.inviteToken || "")}
  <div class="card"><h3 style="margin-top:0">Gifts received</h3>
  ${ev.giftTotal ? `<p><b>${money(ev.giftTotal, ev.country)}</b> received in total.</p>` : `<p class="muted">No gifts recorded yet.</p>`}
  ${(ev.gifts || []).length ? ev.gifts.map(g => `<div class="kv"><span>${esc(g.guestName || "Guest")}</span><b>${money(g.amount, ev.country)}</b></div>`).join("") : ""}
  <p class="small muted">Gift tracking links and proofs appear here for the host.</p></div>
  </div>
  <div class="gt-tab-panel" data-panel="wishes" hidden>
  <div class="card"><h3 style="margin-top:0">Wishes wall</h3><p class="muted small">Guests leave a wish; the host approves it before it shows to everyone.</p><div id="gt-wishes-body"><div class="empty">Loading wishes…</div></div></div>
  </div>
  <div class="btn-row"><button class="btn ghost" onclick="go('#/templates')">Browse card templates</button><button class="btn ghost" onclick="go('#/greetings')">Greeting cards</button></div>`;
  bindRsvp(ev, ev.inviteToken || ""); bindGift(ev, ev.inviteToken || ""); bindShare(ev); loadWishesPanel(ev);
  /* Card tabs (v8): only one panel open at a time; the active tab is
     remembered so a re-render (e.g. after reordering) lands back on it. */
  const tabBtns = $$("#gt-card-tabs button");
  const activateTab = (name) => {
    rcActiveTab = name;
    tabBtns.forEach(b => b.classList.toggle("on", b.dataset.tab === name));
    $$(".gt-tab-panel").forEach(p => { p.hidden = p.dataset.panel !== name; });
  };
  tabBtns.forEach(b => b.addEventListener("click", () => activateTab(b.dataset.tab)));
  activateTab(rcActiveTab || "details");
  drawPhotosTab(ev);
  wireStoryPlayer(ev); appendStoryPicker(ev, $("#gt-story-style"));
  /* Drag to reorder: functions (the cards' order) and card blocks. */
  enableDragSort($("#rc-fns"), { onDrop: async (order) => {
    const d = await apiPut("/api/events/" + encodeURIComponent(ev.id) + "/sub-events/order", { order: order.map(Number) });
    if (d.ok){ toast("Functions reordered."); renderCard(ev.id); }
    else toast(d.error || "Could not save the new order.");
  }});
  const drawRcSections = () => {
    const host = $("#rc-sections"); if (!host) return;
    const sid = ($("#rc-sec-fn") || {}).value;
    const sub = rcSubs.find(s => String(s.id) === String(sid)) || rcSubs[0];
    if (!sub){ host.innerHTML = ""; return; }
    const theme = (typeof gtThemeForSub === "function") ? (gtThemeForSub(ev, sub) || {}) : {};
    const order = (typeof gtCardSectionOrder === "function") ? gtCardSectionOrder(sub) : [];
    const visible = order.filter(id => {
      if (id === "monogram" && theme.mono === false) return false;
      if (id === "salami" && !(ev.salamiAmounts || []).length) return false;
      if (id === "portraits" && !(ev.groomPhotoUrl && ev.bridePhotoUrl)) return false;
      if (id === "strip" && !sub.dateText && !sub.timeText && !sub.venue) return false;
      return true;
    });
    const labels = (typeof GT_CARD_SECTIONS !== "undefined") ? GT_CARD_SECTIONS : [];
    host.innerHTML = visible.length ? visible.map(id => { const l = (labels.find(x => x.id === id) || {}).label || id; return `<div class="drag-item card soft" data-k="${esc(id)}" style="margin:8px 0;display:flex;align-items:center;gap:10px"><span class="drag-handle" title="Drag to reorder" aria-label="Drag to reorder">⠿</span><b>${esc(l)}</b></div>`; }).join("") : `<div class="empty">No sections to arrange yet.</div>`;
    enableDragSort(host, { onDrop: async (newOrder) => {
      const hidden = order.filter(id => !visible.includes(id));
      const d = await apiPut("/api/events/" + encodeURIComponent(ev.id) + "/sub-events/" + encodeURIComponent(sub.id), { cardSections: [...newOrder, ...hidden] });
      if (d.ok){ toast("Card blocks rearranged."); renderCard(ev.id); }
      else toast(d.error || "Could not save the new order.");
    }});
  };
  const rcFnSel = $("#rc-sec-fn");
  if (rcFnSel) rcFnSel.addEventListener("change", drawRcSections);
  drawRcSections();
  /* Card settings: language + card names + music + greeting/dress code —
     saved immediately, and the card re-renders in the new language. */
  const rcLang = $("#rc-lang");
  if (rcLang) rcLang.addEventListener("change", async () => {
    const d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { language: rcLang.value });
    if (d.ok){ toast("Card language updated."); refreshCardPreview(ev); }
    else toast(d.error || "Could not save the language.");
  });
  const saveCardName = async (field, value) => {
    const d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { [field]: value });
    if (d.ok) refreshCardPreview(ev); else toast(d.error || "Could not save the name.");
  };
  const rcH1 = $("#rc-h1card"), rcH2 = $("#rc-h2card");
  if (rcH1) rcH1.addEventListener("change", () => saveCardName("host1Card", rcH1.value.trim()));
  if (rcH2) rcH2.addEventListener("change", () => saveCardName("host2Card", rcH2.value.trim()));
  const rcMusicPlay = $("#rc-music-play");
  if (rcMusicPlay) rcMusicPlay.addEventListener("click", () => { if (typeof gtToggleMusic === "function") gtToggleMusic(ev); });
  const renderRcMusic = async () => {
    const list = await musicPredefined();
    bindMusicRows($("#rc-music-list"), list, ev.musicUrl, async (t) => {
      ev.musicUrl = t.previewUrl; ev.musicTitle = t.title; ev.musicArtist = t.artist;
      const now = $("#rc-music-now"); if (now) now.innerHTML = `Now: <b>${esc(t.title)}</b>${t.artist ? " — " + esc(t.artist) : ""}`;
      const d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { musicUrl: t.previewUrl, musicTitle: t.title, musicArtist: t.artist });
      if (d.ok) renderRcMusic(); else toast(d.error || "Could not save the song.");
    });
  };
  renderRcMusic();
  const rcSearch = $("#rc-music-search");
  if (rcSearch) rcSearch.addEventListener("click", async () => {
    const q = $("#rc-music-q").value.trim(); if (!q) return;
    const box = $("#rc-music-results"); box.innerHTML = `<div class="empty">Searching…</div>`;
    const { results, error } = await musicSearch(q);
    if (!results.length){ box.innerHTML = `<div class="empty">${esc(error || "No songs found for that search. Try another name.")}</div>`; return; }
    bindMusicRows(box, results, ev.musicUrl, async (t) => {
      ev.musicUrl = t.previewUrl; ev.musicTitle = t.title; ev.musicArtist = t.artist;
      const now = $("#rc-music-now"); if (now) now.innerHTML = `Now: <b>${esc(t.title)}</b>${t.artist ? " — " + esc(t.artist) : ""}`;
      const d = await apiPut("/api/events/" + encodeURIComponent(ev.id), { musicUrl: t.previewUrl, musicTitle: t.title, musicArtist: t.artist });
      if (d.ok){ toast("Song added to your event."); renderRcMusic(); } else toast(d.error || "Could not save the song.");
    });
  });
  $$("[data-rc-greet]").forEach(t => { wireSuggest(t, () => wordingSuggestions(ev.religion, ev.language || "en", t.dataset.fn)); t.addEventListener("change", async () => { const d = await apiPut("/api/events/" + encodeURIComponent(ev.id) + "/sub-events/" + encodeURIComponent(t.dataset.rcGreet), { greeting: t.value }); if (d.ok){ toast("Greeting saved."); refreshCardPreview(ev); } else toast(d.error || "Could not save the greeting."); }); });
  $$("[data-rc-dress]").forEach(inp => { wireSuggest(inp, () => dressCodeSuggestions(inp.dataset.fn, ev.language || "en")); inp.addEventListener("change", async () => { const d = await apiPut("/api/events/" + encodeURIComponent(ev.id) + "/sub-events/" + encodeURIComponent(inp.dataset.rcDress), { dressCode: inp.value }); if (d.ok){ toast("Dress code saved."); refreshCardPreview(ev); } else toast(d.error || "Could not save the dress code."); }); });
}
/* Guest view of an invited event's card (read-only): countdown, cards,
   story, your invitation link for RSVP/gifts, wishes wall. No host
   controls — no rearrange, no card settings, no Guests/Plan buttons. */
async function renderGuestCard(ev){
  renderNav("Home");
  if (typeof gtResolveThemes === "function") await gtResolveThemes(ev);
  if (typeof gtResetPhotos === "function") gtResetPhotos(ev);
  const cd = countdownParts(firstDate(ev));
  const storyHtml = storySlides(ev);
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button>
  <h1 class="center">${esc(ev.title)}</h1>
  <p class="muted center">${esc(ev.eventType || "")} · ${esc(ev.city || "")}, ${esc(ev.country || "")}</p>
  ${cd ? `<div class="countdown"><div><b>${cd.days}</b>days</div><div><b>${cd.hrs}</b>hours</div><div><b>${cd.min}</b>mins</div></div>` : ""}
  ${typeof premiumCardsHTML === "function" ? premiumCardsHTML(ev, true) : ""}
  ${storyHtml ? `<div class="gt-inline-story" role="region" aria-label="Invitation story">${storyHtml}</div>` : ""}
  <div class="card"><h3 style="margin-top:0">Your invitation</h3><p class="muted small">RSVP, send gifts and leave a wish on your invitation page.</p><div class="btn-row"><button class="btn" onclick="go('#/invite/${esc(ev.inviteToken || "")}')">Open your invitation</button></div></div>
  <div class="card"><h3 style="margin-top:0">Wishes wall</h3><div id="gt-wishes-body"><div class="empty">Loading wishes…</div></div></div>
  <div class="page-end"></div>`;
  if (typeof loadWishesPanel === "function") loadWishesPanel(ev);
}

async function renderStory(id){
  if (!requireAuth()) return;
  renderNav();
  const ev = await loadEvent(id);
  if (!ev){ app.innerHTML = `<div class="empty">This story could not be found.</div><button class="btn" onclick="go('#/home')">Back to Home</button>`; return; }
  if (typeof gtResolveThemes === "function") await gtResolveThemes(ev);
  if (typeof gtResetPhotos === "function") gtResetPhotos(ev);
  const cd = countdownParts(firstDate(ev));
  const storyHtml = storySlides(ev);
  app.innerHTML = `<button class="backlink" onclick="go('#/card/${esc(ev.id)}')">‹ Back to card</button>
  <h1 class="center">${esc(ev.title)}</h1>
  ${cd ? `<div class="countdown"><div><b>${cd.days}</b>days</div><div><b>${cd.hrs}</b>hours</div><div><b>${cd.min}</b>mins</div></div>` : ""}
  <div class="btn-row"><button class="btn gold" id="gt-play-story" type="button">▶ Play the animated story</button></div>
  ${storyHtml ? `<div class="gt-inline-story" role="region" aria-label="Invitation story">${storyHtml}</div><p class="muted small center">Swipe up inside the story to move through it — the page stays put.</p>` : ""}
  <div class="card"><h3 style="margin-top:0">RSVP</h3>${rsvpFormHTML(ev, ev.inviteToken || "")}</div>
  ${shareBlock(ev)}
  <div class="page-end"></div>`;
  bindRsvp(ev, ev.inviteToken || ""); bindShare(ev);
  wireStoryPlayer(ev); appendStoryPicker(ev);
  /* The story page is for watching the story — open the animated player. */
  if (typeof gtOpenStoryPlayer === "function") setTimeout(() => gtOpenStoryPlayer(ev), 450);
}

/* ---------- Public invite (no sign-in) ---------- */
async function renderInvite(token){
  renderNav();
  if (!token){ app.innerHTML = `<div class="center"><img class="logo-mark" src="/assets/icon-192.png" alt=""></div><h1 class="center">You're invited</h1><div class="card"><p>Enter your invite code to open an invitation.</p><form id="invite-code-form"><label for="ic-code">Invite code</label><input id="ic-code" placeholder="GT-XXXXXX" required><div class="btn-row"><button class="btn" type="submit">Open invitation</button></div></form><p class="center small muted">Already have an account? <a href="#/login">Log in</a></p></div>`;
    $("#invite-code-form").addEventListener("submit", async e => { e.preventDefault(); const d = await apiPost("/api/invite/join", { code: $("#ic-code").value.trim().toUpperCase() }); /* v16: join persists server-side — drop the cached event list so the joined event shows on Home. */ if (d.ok) cache.events = null; if (d.ok && d.token) go("#/invite/" + d.token); else toast(d.error || "That invite code was not recognised."); });
    return; }
  app.innerHTML = `<div class="center"><img class="logo-mark" src="/assets/icon-192.png" alt=""></div><div class="card">Opening your invitation…</div>`;
  const d = await apiGet("/api/invite/" + encodeURIComponent(token));
  if (!d.ok || !d.event){ app.innerHTML = `<div class="empty">This invitation link is not valid or has expired. Please check the link or ask the host for a new one.</div><button class="btn" onclick="go('#/login')">Log in to GetTogether</button>`; return; }
  const ev = d.event;
  if (typeof gtResolveThemes === "function") await gtResolveThemes(ev);
  if (typeof gtResetPhotos === "function") gtResetPhotos(ev);
  const cd = countdownParts(firstDate(ev));
  const storyHtml = storySlides(ev);
  app.innerHTML = `<div class="center"><img class="logo-mark" src="/assets/icon-192.png" alt=""></div>
  <h1 class="center">${esc(ev.title)}</h1>
  <p class="muted center">${esc(ev.eventType || "")} · ${esc(ev.city || "")}, ${esc(ev.country || "")}</p>
  ${cd ? `<div class="countdown"><div><b>${cd.days}</b>days</div><div><b>${cd.hrs}</b>hours</div><div><b>${cd.min}</b>mins</div></div>` : ""}
  ${premiumCardsHTML(ev, true)}
  <div class="btn-row"><button class="btn gold" id="gt-play-story" type="button">▶ Watch the story</button>${ev.musicUrl ? `<button class="btn ghost" id="gt-music-invite" type="button">♪ ${esc(ev.musicTitle || "Play music")}</button>` : ""}</div>
  ${storyHtml ? `<div class="gt-inline-story" role="region" aria-label="Invitation story">${storyHtml}</div><p class="muted small center">Swipe up inside the story to move through it — the page stays put.</p>` : ""}
  <div class="card"><h3 style="margin-top:0">RSVP</h3>${rsvpFormHTML(ev, token)}</div>
  ${giftFormHTML(ev, token)}
  <div class="card"><h3 style="margin-top:0">Wishes wall</h3><div id="invite-wishes"><div class="empty">Loading wishes…</div></div></div>
  <div class="card center"><p class="muted small">You are viewing a public invitation — no sign-in needed to RSVP or send a gift.</p><button class="btn ghost" onclick="go('#/login')">Log in to GetTogether</button></div>
  <div class="page-end"></div>`;
  bindRsvp(ev, token); bindGift(ev, token); loadInviteWishes(token);
  wireStoryPlayer(ev);
  const mi = $("#gt-music-invite");
  if (mi) mi.addEventListener("click", () => { if (typeof gtToggleMusic === "function") gtToggleMusic(ev); });
}

/* ---------- Guests ---------- */
async function renderGuests(id){
  if (!requireAuth()) return;
  renderNav("Card");
  if (!id){ const events = await fetchEvents(); if (!events.length){ app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><div class="empty">Create an event first to manage guests.</div>`; return; } go("#/guests/" + events[0].id); return; }
  app.innerHTML = `<button class="backlink" onclick="go('#/card/${esc(id)}')">‹ Back to card</button><div class="card">Loading guests…</div>`;
  const ev = await loadEvent(id);
  if (!ev){ app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><div class="empty">This event could not be found.</div>`; return; }
  const guests = ev.guests || [];
  const invitedAdults = guests.filter(g => (g.status || "") !== "declined").reduce((n, g) => n + (+g.adults || 0), 0);
  const gLimit = ev.guestLimit || 0;
  const counts = { confirmed: 0, pending: 0, declined: 0, maybe: 0 };
  guests.forEach(g => { const s = (g.status || "pending").toLowerCase(); if (s === "confirmed") counts.confirmed++; else if (s === "declined") counts.declined++; else if (s.includes("still") || s === "maybe" || s === "can still come") counts.maybe++; else counts.pending++; });
  app.innerHTML = `<button class="backlink" onclick="go('#/card/${esc(id)}')">‹ Back to card</button>
  <h1>Guests — ${esc(ev.title)}</h1>
  <p class="muted">${guests.length} guests · ${counts.confirmed} confirmed · ${counts.pending} not confirmed · ${counts.maybe} can still come · ${counts.declined} declined${gLimit ? ` · ${invitedAdults} of ${gLimit} invited · ${Math.max(0, gLimit - invitedAdults)} remaining` : ""}</p>
  <div class="card"><h3 style="margin-top:0">Invite by link or code</h3>
  <p>Invite code: <b style="letter-spacing:.12em">${esc(ev.inviteCode || "—")}</b></p>
  <div class="btn-row"><button class="btn small-btn" id="g-copy">Copy invite link</button><a class="btn gold small-btn" href="https://wa.me/?text=${encodeURIComponent("You are invited to " + ev.title + "! " + location.origin + "/app#/invite/" + (ev.inviteToken || ""))}" target="_blank" rel="noopener">WhatsApp</a></div></div>
  <div class="card">
    <div class="switch-row"><b>Add Guest / Guest List</b><label class="switch"><input type="checkbox" id="g-toggle"><span class="sl"></span></label></div>
    <p class="small muted" id="g-toggle-label">Showing: Guest List — switch on to add a guest.</p>
    <div id="g-add" hidden>
      <form id="g-form"><label for="g-name">Guest name</label><input id="g-name" required placeholder="Guest name">
      <label for="g-phone">Phone (optional)</label><input id="g-phone" type="tel" placeholder="${gtPhonePlaceholder()}">
      ${typeof gtIsWeddingEvent === "function" && gtIsWeddingEvent(ev) ? `<label for="g-side">Side</label><select id="g-side"><option value="">—</option><option value="bride">Bride Side</option><option value="groom">Groom Side</option></select>` : ""}
      <div class="btn-row"><div style="flex:1"><label for="g-adults">Adults</label><input id="g-adults" type="number" min="0" value="1"></div><div style="flex:1"><label for="g-kids">Children</label><input id="g-kids" type="number" min="0" value="0"></div></div>
      <div class="btn-row"><button class="btn" type="submit">Add guest</button></div><div id="g-note"></div></form>
    </div>
    <div id="g-list">
      <div class="tabs" id="g-filter">${["all","confirmed","pending","maybe","declined"].map(f => `<button type="button" data-f="${f}" class="${f === "all" ? "on" : ""}">${f === "all" ? "All" : f === "pending" ? "Not confirmed" : f === "maybe" ? "Can still come" : f[0].toUpperCase() + f.slice(1)}</button>`).join("")}</div>
      <div id="g-rows"></div>
    </div>
  </div>`;
  const gc = $("#g-copy");
  if (gc) gc.addEventListener("click", async () => { try { await navigator.clipboard.writeText(location.origin + "/app#/invite/" + (ev.inviteToken || "")); toast("Invite link copied."); } catch(e){ toast("Invite code: " + (ev.inviteCode || "")); } });
  const tog = $("#g-toggle");
  tog.addEventListener("change", () => {
    $("#g-add").hidden = !tog.checked; $("#g-list").hidden = tog.checked;
    $("#g-toggle-label").textContent = tog.checked ? "Showing: Add Guest — switch off to see the guest list." : "Showing: Guest List — switch on to add a guest.";
  });
  let filter = "all";
  const drawRows = () => {
    const rows = guests.filter(g => {
      if (filter === "all") return true;
      const s = (g.status || "pending").toLowerCase();
      if (filter === "confirmed") return s === "confirmed";
      if (filter === "declined") return s === "declined";
      if (filter === "maybe") return s.includes("still") || s === "maybe" || s === "can still come";
      return s !== "confirmed" && s !== "declined" && !s.includes("still") && s !== "maybe";
    });
    $("#g-rows").innerHTML = rows.length ? rows.map(g => `<div class="event-row"><div style="flex:1"><div class="t">${esc(g.name)}</div><span class="muted small">${g.side ? esc(g.side) + " · " : ""}${esc(String(g.adults ?? 1))} adult(s) · ${esc(String(g.kids ?? 0))} child(ren)${g.phone ? " · " + esc(g.phone) : ""}</span></div><span class="pill">${esc(g.status || "Not confirmed")}</span><button class="btn ghost small-btn" onclick="setGuestStatus('${esc(id)}','${esc(g.id)}','confirmed')">✓</button><button class="btn ghost small-btn" onclick="setGuestStatus('${esc(id)}','${esc(g.id)}','declined')">✕</button></div>`).join("") : `<div class="empty">No guests in this list yet.</div>`;
  };
  drawRows();
  $$("#g-filter button").forEach(b => b.addEventListener("click", () => { filter = b.dataset.f; $$("#g-filter button").forEach(x => x.classList.toggle("on", x === b)); drawRows(); }));
  $("#g-form").addEventListener("submit", async e => {
    e.preventDefault();
    const d = await apiPost("/api/events/" + encodeURIComponent(id) + "/guests", { name: $("#g-name").value.trim(), phone: $("#g-phone").value.trim(), side: ($("#g-side") || {}).value || "", adults: +$("#g-adults").value || 0, kids: +$("#g-kids").value || 0 });
    if (d.ok){ toast("Guest added."); renderGuests(id); } else $("#g-note").innerHTML = `<div class="err">${esc(d.error || "Could not add the guest.")}</div>`;
  });
}
async function setGuestStatus(eventId, guestId, status){
  const d = await apiPut("/api/events/" + encodeURIComponent(eventId) + "/guests/" + encodeURIComponent(guestId), { status });
  if (d.ok){ toast("Guest marked " + status + "."); renderGuests(eventId); } else toast(d.error || "Could not update the guest.");
}

/* ---------- Vendors ---------- */
let vendorState = { q: "", category: "", city: "", budget: "", capacity: "", view: "list", page: 1 };
function budgetBands(vendors){
  const prices = vendors.map(v => comparablePrice(v)).filter(n => n > 0).sort((a, b) => a - b);
  if (!prices.length) return [];
  const min = prices[0], max = prices[prices.length - 1];
  if (min === max) return [{ label: "Up to " + money(max, user && user.country), max }];
  const step = (max - min) / 3;
  return [
    { label: "Up to " + money(Math.round(min + step), user && user.country), max: Math.round(min + step) },
    { label: money(Math.round(min + step), user && user.country) + " – " + money(Math.round(min + 2 * step), user && user.country), min: Math.round(min + step), max: Math.round(min + 2 * step) },
    { label: money(Math.round(min + 2 * step), user && user.country) + " +", min: Math.round(min + 2 * step) },
  ];
}
function capacityOk(v, cap){
  if (!cap) return true;
  const c = v.capacity || v.maxGuests || v.guestCapacity;
  if (cap === "500+") return (c || 9999) >= 500;
  if (cap === "800+") return (c || 9999) >= 800;
  const n = parseInt(cap, 10);
  return (c == null) || c <= n; // vendors without a stated capacity stay visible
}
async function renderVendors(){
  if (!requireAuth()) return;
  renderNav("Home");
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  if (params.get("category")) vendorState.category = params.get("category");
  if (params.get("q")) vendorState.q = params.get("q");
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Find vendors</h1><div class="card">Loading vendors…</div>`;
  // Locations only as per the user's country: the server filters the
  // directory to the user's country, and the chips below list only the
  // cities that actually have providers in the selected category.
  const qp = new URLSearchParams();
  if (COUNTRIES.some(c => c.name === (user && user.country))) qp.set("country", user.country);
  if (vendorState.q) qp.set("q", vendorState.q);
  const d = await apiGet("/api/vendors" + (qp.toString() ? "?" + qp.toString() : ""));
  /* v15: a failed load must NEVER render the directory as empty. The
     old code turned any failed fetch into all=[] and showed "All
     categories — 0 vendors" / "the directory is empty" / "No vendors
     match these filters" — false while the server was still waking up.
     One retry (cold start), then an honest error with a Retry button. */
  let vendorsRes = d;
  if (!vendorsRes || !vendorsRes.ok) {
    await new Promise(r => setTimeout(r, 1200));
    vendorsRes = await apiGet("/api/vendors" + (qp.toString() ? "?" + qp.toString() : ""));
  }
  if (!vendorsRes || !vendorsRes.ok) {
    app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Find vendors</h1><div class="empty">Could not load the vendor directory — the server did not answer. Please check your connection and try again.</div><div class="btn-row"><button class="btn" onclick="renderVendors()">Try again</button></div>`;
    return;
  }
  const all = vendorsRes.vendors || [];
  cache.vendors = all;
  const citiesFor = (cat) => [...new Set(all.filter(v => !cat || v.category === cat).map(v => v.city).filter(Boolean))].sort();
  const cities = citiesFor(vendorState.category);
  if (vendorState.city && !cities.includes(vendorState.city)) vendorState.city = "";
  const bands = budgetBands(all);
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button>
  <h1>Find vendors</h1>
  <input id="v-q" type="search" placeholder="Search vendors…" value="${esc(vendorState.q)}">
  <div class="cat-list" id="v-cats" role="listbox" aria-label="Categories"><button type="button" class="cat-row ${!vendorState.category ? "on" : ""}" data-c="" role="option"><span>All categories</span><span class="cnt">${all.length} vendor${all.length === 1 ? "" : "s"}</span><span class="arr">›</span></button>${VENDOR_CATS.map(c => { const n = all.filter(v => v.category === c).length; return `<button type="button" class="cat-row ${vendorState.category === c ? "on" : ""}" data-c="${esc(c)}" role="option"><span>${esc(c)}</span><span class="cnt">${n} vendor${n === 1 ? "" : "s"}</span><span class="arr">›</span></button>`; }).join("")}</div>
  <h3>Location</h3>
  <div class="chip-row" id="v-cities"><button type="button" class="chip ${!vendorState.city ? "on" : ""}" data-c="">All cities</button>${cities.map(c => `<button type="button" class="chip ${vendorState.city === c ? "on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
  ${cities.length ? "" : `<p class="muted small">No vendor cities yet — the directory is empty.</p>`}
  <h3>Budget</h3>
  <div class="price-band" id="v-budget"><button type="button" class="chip ${!vendorState.budget ? "on" : ""}" data-b="">Any budget</button>${bands.map((b, i) => `<button type="button" class="chip ${vendorState.budget === String(i) ? "on" : ""}" data-b="${i}">${esc(b.label)}</button>`).join("")}</div>
  <h3>Capacity</h3>
  <div class="chip-row wrap" id="v-cap">${["", "Up to 50", "Up to 100", "Up to 200", "Up to 300", "500+", "800+"].map(c => `<button type="button" class="chip ${vendorState.capacity === c ? "on" : ""}" data-c="${esc(c)}">${c || "Any capacity"}</button>`).join("")}</div>
  <div class="tabs"><button type="button" id="v-list-btn" class="${vendorState.view === "list" ? "on" : ""}">List</button><button type="button" id="v-map-btn" class="${vendorState.view === "map" ? "on" : ""}">Map</button></div>
  <div id="v-results"></div>`;
  const draw = () => {
    let list = all.filter(v => (!vendorState.category || v.category === vendorState.category) && (!vendorState.city || v.city === vendorState.city) && (!vendorState.q || (v.name + " " + (v.tagline || "") + " " + (v.category || "")).toLowerCase().includes(vendorState.q.toLowerCase())));
    if (vendorState.budget !== "" && bands[+vendorState.budget]){
      const b = bands[+vendorState.budget];
      list = list.filter(v => { const p = comparablePrice(v); if (!p) return true; return (b.min == null || p >= b.min) && (b.max == null || p <= b.max); });
    }
    list = list.filter(v => capacityOk(v, vendorState.capacity));
    const box = $("#v-results");
    if (!list.length){ box.innerHTML = `<div class="empty">No vendors match these filters. Try clearing a filter — the directory only lists real vendors from the server.</div>`; return; }
    /* Paged, not scrolled: 12 vendors per page (Adina, 26 Nov 2026). */
    const vPer = 12, vPages = Math.max(1, Math.ceil(list.length / vPer));
    if (vendorState.page > vPages) vendorState.page = vPages;
    const vSlice = list.slice((vendorState.page - 1) * vPer, vendorState.page * vPer);
    const vPager = vPages > 1 ? `<div class="pager"><button class="btn ghost small-btn" id="v-prev" ${vendorState.page <= 1 ? "disabled" : ""}>‹ Prev</button><span class="small">Page ${vendorState.page} of ${vPages} · ${list.length} vendor(s)</span><button class="btn ghost small-btn" id="v-next" ${vendorState.page >= vPages ? "disabled" : ""}>Next ›</button></div>` : `<p class="muted small">${list.length} vendor(s)</p>`;
    const bindVPager = () => {
      const pv = $("#v-prev"), nx = $("#v-next");
      if (pv) pv.addEventListener("click", () => { vendorState.page = Math.max(1, vendorState.page - 1); draw(); });
      if (nx) nx.addEventListener("click", () => { vendorState.page = vendorState.page + 1; draw(); });
    };
    if (vendorState.view === "map"){
      /* v14: without a Maps key there is NO pin panel — the old one
         compressed every Pakistani city into one corner with overlapping
         labels. Instead a clean honest placeholder groups the vendors by
         city; when a key is saved, tryLiveMap fills #v-map with the live
         Google Map and the placeholder hides. */
      const byCity = {};
      list.forEach(v => { (byCity[v.city || "Other"] = byCity[v.city || "Other"] || []).push(v); });
      box.innerHTML = `<div class="card" id="v-map-placeholder"><h3 style="margin-top:0">Vendors by city</h3>
      <p class="muted small">The live Google Map needs a Maps key — set it in Dashboard → Integrations. Until then, here are the vendors grouped by city.</p>
      ${Object.keys(byCity).sort().map(c => `<h4 style="margin:12px 0 6px">${esc(c)}</h4>${byCity[c].map(v => `<div class="event-row" onclick="go('#/vendors/${esc(v.id)}')"><div style="flex:1"><div class="t">${esc(v.name)}</div><span class="muted small">${esc(v.category || "")}${v.area ? " · " + esc(v.area) : ""} · ★ ${esc(String(v.rating ?? "—"))}</span></div><span aria-hidden="true">›</span></div>`).join("")}`).join("") || `<div class="empty">No vendors match these filters.</div>`}</div>
      <div id="v-map"></div>
      ${vSlice.map(vCard).join("")}${vPager}<div class="page-end"></div>`;
      /* Live map when a Maps key is saved — replaces the placeholder. */
      tryLiveMap($("#v-map"), list.map(v => { const co = CITY_COORDS[v.city] || [24.86, 67.01]; return { lat: v.lat || co[0], lng: v.lng || co[1], title: v.name, sub: (v.category || "") + " · " + (v.city || "") }; })).then(() => { const m = $("#v-map"); if (m && m.querySelector(".gt-map")){ const ph = $("#v-map-placeholder"); if (ph) ph.hidden = true; } });
      bindVPager();
      return;
    }
    box.innerHTML = vPager + vSlice.map(vCard).join("") + `<div class="page-end"></div>`;
    bindVPager();
  };
  const vCard = v => `<div class="vendor-card" onclick="go('#/vendors/${esc(v.id)}')"><img src="${esc((v.services && v.services[0] && v.services[0].imageUrl) || catImg(v.category))}" alt="" loading="lazy"><div style="flex:1"><b>${esc(v.name)}</b> ${v.verified ? '<span class="pill">Verified</span>' : ""}<br><span class="muted small">${esc(v.category || "")} · ${esc(v.city || "")}${v.area ? " · " + esc(v.area) : ""}</span><br><span>★ ${esc(String(v.rating ?? "—"))} (${esc(String(v.reviews ?? 0))} reviews)</span><br><b>${vendorPrice(v)}</b> <span class="muted small">${esc(v.tagline || "")}</span></div><span aria-hidden="true">›</span></div>`;
  // expose vCard for draw closure (function declaration hoisting inside scope is fine)
  $("#v-q").addEventListener("change", e => { vendorState.q = e.target.value.trim(); vendorState.page = 1; draw(); });
  $$("#v-cats .cat-row").forEach(b => b.addEventListener("click", () => { vendorState.category = b.dataset.c; vendorState.page = 1; $$("#v-cats .cat-row").forEach(x => x.classList.toggle("on", x === b)); refreshCityChips(); draw(); }));
  const bindCityChips = () => $$("#v-cities .chip").forEach(b => b.addEventListener("click", () => { vendorState.city = b.dataset.c; vendorState.page = 1; $$("#v-cities .chip").forEach(x => x.classList.toggle("on", x === b)); draw(); }));
  /* City chips follow the selected category: only cities with providers
     in that category, in the user's country, are listed. */
  const refreshCityChips = () => {
    const cs = citiesFor(vendorState.category);
    if (vendorState.city && !cs.includes(vendorState.city)) vendorState.city = "";
    const box = $("#v-cities");
    if (!box) return;
    box.innerHTML = `<button type="button" class="chip ${!vendorState.city ? "on" : ""}" data-c="">All cities</button>${cs.map(c => `<button type="button" class="chip ${vendorState.city === c ? "on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}`;
    bindCityChips();
  };
  bindCityChips();
  $$("#v-budget .chip").forEach(b => b.addEventListener("click", () => { vendorState.budget = b.dataset.b; vendorState.page = 1; $$("#v-budget .chip").forEach(x => x.classList.toggle("on", x === b)); draw(); }));
  $$("#v-cap .chip").forEach(b => b.addEventListener("click", () => { vendorState.capacity = b.dataset.c; vendorState.page = 1; $$("#v-cap .chip").forEach(x => x.classList.toggle("on", x === b)); draw(); }));
  $("#v-list-btn").addEventListener("click", () => { vendorState.view = "list"; renderVendors(); });
  $("#v-map-btn").addEventListener("click", () => { vendorState.view = "map"; renderVendors(); });
  draw();
  const pickFor = sessionStorage.getItem("gt_pick_venue_for");
  if (pickFor && params.get("pick")){ /* venue picker: tapping a vendor sets it as the venue */
    toast("Tap a venue to use it for " + pickFor + ".");
  }
}
async function renderVendorProfile(id){
  if (!requireAuth()) return;
  renderNav("Home");
  app.innerHTML = `<button class="backlink" onclick="go('#/vendors')">‹ Back to vendors</button><div class="card">Loading vendor…</div>`;
  const d = await apiGet("/api/vendors/" + encodeURIComponent(id));
  const v = d && d.ok ? d.vendor : null;
  if (!v){ app.innerHTML = `<div class="empty">This vendor could not be found.</div>`; return; }
  const pickFor = sessionStorage.getItem("gt_pick_venue_for");
  const services = v.services || [];
  const saleItems = services.flatMap(s => (s.saleItems || []).map(x => ({ ...x, svc: s.category })));
  const offers = services.flatMap(s => (s.offers || []).map(x => ({ ...x, svc: s.category })));
  const maps = v.lat && v.lng ? "https://www.google.com/maps?q=" + v.lat + "," + v.lng : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(v.name + " " + (v.city || ""));
  app.innerHTML = `<button class="backlink" onclick="go('#/vendors')">‹ Back to vendors</button>
  <img class="hero-img" src="${esc(catImg(v.category))}" alt="${esc(v.name)}">
  <h1>${esc(v.name)} ${v.verified ? '<span class="pill">Verified</span>' : ""}</h1>
  <p class="muted">${esc(v.category || "")} · ${esc(v.city || "")}${v.area ? " · " + esc(v.area) : ""} · ★ ${esc(String(v.rating ?? "—"))} (${esc(String(v.reviews ?? 0))} reviews)</p>
  <p>${esc(v.tagline || "")}</p>
  <p class="v-price"><b>${vendorPrice(v)}</b>${v.distanceKm != null && +v.distanceKm > 0 ? ` · ${esc(String(v.distanceKm))} km away` : ""}</p>
  ${pickFor ? `<button class="btn" id="v-pick">Use this venue for ${esc(pickFor)}</button>` : ""}
  <div class="tabs" id="v-tabs">${["Services","Packages & Offers","Reviews","About"].map((t, i) => `<button type="button" data-t="${t}" class="${i === 0 ? "on" : ""}">${t}</button>`).join("")}</div>
  <div id="v-tab-body"></div>
  <div class="btn-row"><button class="btn" id="v-chat">Chat</button><button class="btn gold" id="v-book">Book</button></div>
  <div id="v-note"></div>
  <div id="v-payments-link"></div>
  <div class="card"><h3 style="margin-top:0">Location</h3><div id="v-map-box"></div><p class="muted small">${esc(v.area || "")} ${esc(v.city || "")}</p><a class="btn ghost small-btn" href="${esc(maps)}" target="_blank" rel="noopener">Get Directions ↗</a></div><div class="page-end"></div>`;
  const body = $("#v-tab-body");
  const drawTab = t => {
    if (t === "Services"){
      body.innerHTML = services.length ? services.map((s, i) => { const im = svcImg(v, s, i); return `<div class="card soft">${im ? `<img src="${esc(im)}" alt="" style="width:100%;height:140px;object-fit:cover;border-radius:12px" loading="lazy">` : ""}<h3>${esc(s.category || "")}</h3><p>${esc(s.about || "")}</p><p><b>${vendorPrice(s)}</b></p>${(s.paymentModes || []).length ? `<p class="small muted">Payment: ${esc(s.paymentModes.join(", "))}</p>` : ""}</div>`; }).join("") : `<div class="empty">This vendor has not listed services yet.</div>`;
    } else if (t === "Packages & Offers"){
      const pkgs = services.flatMap(s => (s.packages || []).map(p => ({ ...p, svc: s.category })));
      body.innerHTML = `
      ${pkgs.length ? `<h3>Packages</h3>` + pkgs.map(p => `<div class="card soft"><b>${esc(p.name)}</b> — ${money(p.price, user.country)}<br><span class="muted small">${esc(p.svc || "")} · ${esc(p.includes || "")}</span></div>`).join("") : `<div class="empty">No packages listed.</div>`}
      ${offers.length ? `<h3>Offers</h3>` + offers.map(o => `<div class="card soft"><span class="badge-off">${esc(String(o.percent || ""))}% OFF</span> <b>${esc(o.title)}</b><br><span class="muted small">${esc(o.svc || "")}${o.validUntil ? " · valid until " + esc(o.validUntil) : ""}</span></div>`).join("") : ""}
      ${saleItems.length ? `<h3>Sale items</h3>` + saleItems.map(s => `<div class="event-row">${s.imageUrl ? `<img src="${esc(s.imageUrl)}" alt="" loading="lazy">` : ""}<div style="flex:1"><div class="t">${esc(s.name)}</div><span class="strike">${money(s.price, user.country)}</span> <b>${money(s.salePrice, user.country)}</b></div></div>`).join("") : ""}`;
    } else if (t === "Reviews"){
      body.innerHTML = `<div class="empty">★ ${esc(String(v.rating ?? "—"))} from ${esc(String(v.reviews ?? 0))} review(s).<br>Detailed written reviews are not collected yet — the rating above is the vendor's overall score.</div>`;
    } else {
      body.innerHTML = `<div class="card soft"><p>${esc(v.tagline || "No description yet.")}</p><div class="kv"><span>Category</span><b>${esc(v.category || "—")}</b></div><div class="kv"><span>City</span><b>${esc(v.city || "—")}</b></div><div class="kv"><span>Area</span><b>${esc(v.area || "—")}</b></div><div class="kv"><span>Phone</span><b>${esc(v.phone || "—")}</b></div><div class="kv"><span>Payment modes</span><b>${esc([...new Set(services.flatMap(s => s.paymentModes || []))].join(", ") || "—")}</b></div></div>`;
    }
  };
  drawTab("Services");
  /* Live map for this vendor when a Maps key is saved; the Get Directions
     link above is the fallback when there is no key. */
  tryLiveMap($("#v-map-box"), [{ lat: v.lat || (CITY_COORDS[v.city] || [])[0], lng: v.lng || (CITY_COORDS[v.city] || [])[1], title: v.name, sub: (v.area || "") + " " + (v.city || "") }]);
  /* Payment details link — always, so the ledger is reachable from the
     vendor profile even before any payment exists. (It used to appear
     only when payments already existed, so the page looked missing.) */
  (async () => {
    const host = $("#v-payments-link"); if (!host) return;
    host.innerHTML = `<button class="btn ghost" onclick="go('#/vendors/${esc(id)}/payments')">Payment details</button>`;
    try {
      const pd = await apiGet("/api/vendors/" + encodeURIComponent(id) + "/payments");
      if (pd && pd.ok && pd.payments && pd.payments.length){
        host.innerHTML = `<button class="btn ghost" onclick="go('#/vendors/${esc(id)}/payments')">Payment details — ${pd.payments.length} payment(s) · ${money((pd.totals.received || 0) + (pd.totals.pending || 0), user.country)} owed/received</button>`;
      }
    } catch (e) {}
  })();
  $$("#v-tabs button").forEach(b => b.addEventListener("click", () => { $$("#v-tabs button").forEach(x => x.classList.toggle("on", x === b)); drawTab(b.dataset.t); }));
  const pickBtn = $("#v-pick");
  if (pickBtn) pickBtn.addEventListener("click", () => {
    if (wiz){ setSub(wiz, pickFor, { venue: v.name, venueAddress: (v.area ? v.area + ", " : "") + (v.city || ""), venueLat: v.lat || null, venueLng: v.lng || null }); }
    sessionStorage.removeItem("gt_pick_venue_for");
    toast(v.name + " set as the venue for " + pickFor + ".");
    go("#/create");
  });
  $("#v-chat").addEventListener("click", async () => {
    const events = await fetchEvents();
    const d = await apiPost("/api/chats", { vendorId: v.id, eventId: events[0] ? events[0].id : undefined, campaignId: gtAdCampaignId() || undefined });
    if (d.ok && d.chat){ toast("Chat started."); go("#/messages/" + d.chat.id); }
    else $("#v-note").innerHTML = `<div class="err">${esc(d.error || "Could not start a chat.")}</div>`;
  });
  $("#v-book").addEventListener("click", async () => {
    const events = await fetchEvents();
    if (!events.length){ $("#v-note").innerHTML = `<div class="err">Create an event first, then you can book this vendor for it.</div>`; return; }
    const d = await apiPost("/api/bookings", { vendorId: v.id, eventId: events[0].id, category: v.category, price: v.price, campaignId: gtAdCampaignId() || undefined });
    if (d.ok){ toast("Booking request sent for " + events[0].title + "."); }
    else $("#v-note").innerHTML = `<div class="err">${esc(d.error || "Could not book this vendor.")}</div>`;
  });
}

/* ---------- Plan ---------- */
async function renderPlan(id){
  if (!requireAuth()) return;
  renderNav("Plan");
  if (!id){ const events = await fetchEvents(); if (!events.length){ app.innerHTML = `<h1>Plan</h1><div class="empty">Create an event first to plan budgets, tasks and jobs.</div><button class="btn" onclick="go('#/create')">Create an event</button>`; return; } go("#/plan/" + events[0].id); return; }
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><div class="card">Loading your plan…</div>`;
  const ev = await loadEvent(id);
  if (!ev){ app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><div class="empty">This event could not be found.</div>`; return; }
  const budget = ev.budgetItems || [];
  const est = budget.reduce((s, b) => s + (+b.estimated || 0), 0), act = budget.reduce((s, b) => s + (+b.actual || 0), 0);
  const todos = ev.todos || [], schedule = ev.schedule || [], menu = ev.menu || [];
  let jobs = [], offers = [], bookings = [];
  try { const j = await apiGet("/api/jobs?status=open"); jobs = j.ok ? j.jobs : []; } catch(e){}
  try { const o = await apiGet("/api/offers?eventId=" + encodeURIComponent(id)); offers = o.ok ? o.offers : []; } catch(e){}
  try { const b = await apiGet("/api/bookings"); bookings = b.ok ? b.bookings : []; } catch(e){}
  const myJobs = jobs.filter(j => j.eventId === id || (j.event && j.event.id === id));
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button>
  <h1>Plan — ${esc(ev.title)}</h1>
  <div class="tabs" id="p-tabs">${["Budget","To-Do","Jobs","Menu","Schedule","Offers"].map((t, i) => `<button type="button" data-t="${t}" class="${i === 0 ? "on" : ""}">${t}</button>`).join("")}</div>
  <div id="p-body"></div>
  <div class="page-end"></div>
  <div class="btn-row"><button class="btn ghost" onclick="go('#/card/${esc(id)}')">View card</button><button class="btn ghost" onclick="go('#/guests/${esc(id)}')">Guests</button></div>`;
  const body = $("#p-body");
  const reload = () => renderPlan(id);
  let bFn = ""; /* the function whose budget is open in the Budget tab */
  const draw = async t => {
    if (t === "Budget"){
      /* Budget is organised per event: each function gets its own
         categories (suited to that kind of event), its own totals, and
         the top card totals everything. Items saved before this change
         have no function and live under "Whole event". */
      const fns = (ev.subEvents || []).filter(s => s.enabled !== false).map(s => s.name);
      const groups = ["Whole event", ...fns];
      const itemsFor = (fn) => budget.filter(b => (fn === "Whole event" ? !(b.functionName && fns.includes(b.functionName)) : b.functionName === fn));
      const totalsFor = (fn) => { const items = itemsFor(fn); return { est: items.reduce((s, b) => s + (+b.estimated || 0), 0), act: items.reduce((s, b) => s + (+b.actual || 0), 0), n: items.length }; };
      if (!bFn || !groups.includes(bFn)) bFn = fns[0] || "Whole event";
      const sel = itemsFor(bFn);
      const st = totalsFor(bFn);
      const cats = bFn === "Whole event" ? [...new Set([...BUDGET_CATS.other, ...fns.flatMap(f => budgetCatsFor(f, ev.eventType))])] : budgetCatsFor(bFn, ev.eventType);
      body.innerHTML = `<div class="card"><div class="kv"><span>Estimated total — sum of all ${budget.length} budget item${budget.length === 1 ? "" : "s"}</span><b>${money(est, ev.country)}</b></div><div class="kv"><span>Actual spent</span><b>${money(act, ev.country)}</b></div><div class="kv"><span>Remaining</span><b>${money(est - act, ev.country)}</b></div>${ev.guestCount ? `<div class="kv"><span>Per guest (reference only)</span><b>${money(Math.round(est / ev.guestCount), ev.country)} × ${esc(String(ev.guestCount))} guests</b></div><p class="muted small" style="margin:4px 0 0">The total is always the sum of the items below — the per-guest figure is a reference only, never the total.</p>` : ""}</div>
      <div class="card"><h3 style="margin-top:0">Budget per event</h3>
      ${groups.map(fn => { const tt = totalsFor(fn); return `<div class="kv" data-bfn="${esc(fn)}" style="cursor:pointer"><span>${esc(fn)} <span class="muted small">(${tt.n} item${tt.n === 1 ? "" : "s"})</span></span><b>${money(tt.est, ev.country)} est · ${money(tt.act, ev.country)} spent</b></div>`; }).join("")}
      <p class="muted small">Tap an event to see its budget. The totals above cover all events.</p></div>
      <div class="card"><h3 style="margin-top:0">${esc(bFn)}</h3>
      <div class="kv"><span>Estimated</span><b>${money(st.est, ev.country)}</b></div><div class="kv"><span>Actual spent</span><b>${money(st.act, ev.country)}</b></div><div class="kv"><span>Remaining</span><b>${money(st.est - st.act, ev.country)}</b></div></div>
      ${sel.length ? sel.map(b => `<div class="card soft"><b>${esc(b.name)}</b> <span class="pill">${esc(b.category || "")}</span><div class="kv"><span>Estimated</span><b>${money(b.estimated, ev.country)}</b></div><div class="kv"><span>Actual</span><b>${money(b.actual, ev.country)}</b></div>${b.note ? `<p class="muted small">${esc(b.note)}</p>` : ""}<button class="btn ghost small-btn" onclick="deletePlanItem('budget','${esc(id)}','${esc(b.id)}')">Delete</button></div>`).join("") : `<div class="empty">No budget items for ${esc(bFn)} yet. Add the first cost below.</div>`}
      <div class="card"><h3 style="margin-top:0">Add a budget item — ${esc(bFn)}</h3><form id="b-form"><label for="b-cat">Category</label><select id="b-cat">${cats.map(c => `<option>${esc(c)}</option>`).join("")}<option value="__other">Other…</option></select><input id="b-cat-other" placeholder="Your own category" style="display:none;margin-top:8px"><label for="b-name">Item</label><input id="b-name" required placeholder="e.g. Marquee booking"><label for="b-est">Estimated amount</label><input id="b-est" type="number" min="0"><label for="b-act">Actual amount</label><input id="b-act" type="number" min="0"><div class="btn-row"><button class="btn" type="submit">Add item</button></div></form></div>`;
      $$("#p-body [data-bfn]").forEach(r => r.addEventListener("click", () => { bFn = r.dataset.bfn; draw("Budget"); }));
      $("#b-cat").addEventListener("change", e => { $("#b-cat-other").style.display = e.target.value === "__other" ? "" : "none"; });
      $("#b-form").addEventListener("submit", async e => { e.preventDefault(); const catSel = $("#b-cat").value; const cat = catSel === "__other" ? ($("#b-cat-other").value.trim() || "Other") : catSel; const d = await apiPost("/api/events/" + id + "/budget", { category: cat, name: $("#b-name").value.trim(), estimated: +$("#b-est").value || 0, actual: +$("#b-act").value || 0, functionName: bFn === "Whole event" ? "" : bFn }); if (d.ok) reload(); else toast(d.error || "Could not add the item."); });
    }
    if (t === "To-Do"){
      body.innerHTML = `<div id="p-todos">${todos.length ? todos.map(x => `<div class="event-row drag-item" data-k="${esc(String(x.id))}"><span class="drag-handle" title="Drag to reorder" aria-label="Drag to reorder">⠿</span><input type="checkbox" style="width:22px" ${x.done ? "checked" : ""} onchange="toggleTodo('${esc(id)}','${esc(x.id)}',this.checked)"><div style="flex:1"><div class="t" style="${x.done ? "text-decoration:line-through;color:var(--dim)" : ""}">${esc(x.title)}</div><span class="muted small">${esc(x.category || "")} ${esc(x.dueText || "")}</span></div><button class="btn ghost small-btn" onclick="deletePlanItem('todos','${esc(id)}','${esc(x.id)}')">Delete</button></div>`).join("") : `<div class="empty">No tasks yet. Add the first one below.</div>`}</div>
      <div class="card"><h3 style="margin-top:0">Add a task</h3><form id="t-form"><label for="t-title">Task</label><input id="t-title" required placeholder="e.g. Book the photographer"><label for="t-due">Due (optional)</label><input id="t-due" placeholder="e.g. 10 Dec 2026"><div class="btn-row"><button class="btn" type="submit">Add task</button></div></form></div>`;
      enableDragSort($("#p-todos"), { onDrop: async (order) => {
        const d = await apiPut("/api/events/" + encodeURIComponent(id) + "/todos/order", { order: order.map(Number) });
        if (d.ok) reload(); else toast(d.error || "Could not save the new order.");
      }});
      $("#t-form").addEventListener("submit", async e => { e.preventDefault(); const d = await apiPost("/api/events/" + id + "/todos", { title: $("#t-title").value.trim(), dueText: $("#t-due").value.trim() }); if (d.ok) reload(); else toast(d.error || "Could not add the task."); });
    }
    if (t === "Jobs"){
      const jobList = myJobs.length ? myJobs : jobs;
      body.innerHTML = `<div class="card"><h3 style="margin-top:0">Post a Job</h3><p class="muted small">The form is filled in from this event — edit it before posting.</p>
      <form id="j-form"><label for="j-title">Job title</label><input id="j-title" required value="${esc("Vendor needed for " + ev.title)}"><label for="j-cat">Category</label><select id="j-cat">${VENDOR_CATS.map(c => `<option>${c}</option>`).join("")}</select><label for="j-desc">Description</label><textarea id="j-desc" rows="3">${esc(ev.description || ("Vendor needed in " + (ev.city || "") + " for " + (ev.eventType || "this event") + "."))}</textarea><label for="j-budget">Budget (optional)</label><input id="j-budget" placeholder="e.g. PKR 50,000"><div class="btn-row"><button class="btn" type="submit">Post job</button></div><div id="j-note"></div></form></div>
      <h3>Open jobs ${myJobs.length ? "for this event" : "(all open jobs)"}</h3>
      ${jobList.length ? jobList.map(j => `<div class="card soft"><b>${esc(j.title)}</b><br><span class="muted small">${esc(j.category || "")} · ${esc(j.event && j.event.title || ev.title)}</span><p class="muted small">${esc(j.description || "")}</p><p class="small">Applicants: ${esc(String((j.applications || []).length))}</p>${(j.applications || []).map(a => `<div class="kv"><span>${esc(a.providerName || a.name || "Provider")}</span><b>${esc(a.status || "applied")}</b></div>`).join("")}</div>`).join("") : `<div class="empty">No open jobs yet.</div>`}
      ${bookings.length ? `<h3>Bookings</h3>` + bookings.filter(b => !b.eventId || b.eventId === id).map(b => `<div class="kv"><span>${esc(b.category || "Booking")}</span><b>${esc(b.status || "")}</b></div>`).join("") : ""}`;
      $("#j-form").addEventListener("submit", async e => { e.preventDefault(); const d = await apiPost("/api/events/" + id + "/jobs", { title: $("#j-title").value.trim(), category: $("#j-cat").value, description: $("#j-desc").value.trim(), budgetText: $("#j-budget").value.trim() }); if (d.ok){ toast("Job posted."); reload(); } else $("#j-note").innerHTML = `<div class="err">${esc(d.error || "Could not post the job.")}</div>`; });
    }
    if (t === "Menu"){
      body.innerHTML = `${menu.length ? menu.map(m => `<div class="event-row"><div style="flex:1"><div class="t">${esc(m.name)}</div><span class="muted small">${esc(m.course || "")} · ${esc(m.detail || "")}</span></div><button class="btn ghost small-btn" onclick="deletePlanItem('menu','${esc(id)}','${esc(m.id)}')">Delete</button></div>`).join("") : `<div class="empty">No menu items yet.</div>`}
      <div class="card"><h3 style="margin-top:0">Add a menu item</h3><form id="m-form"><label for="m-course">Course</label><input id="m-course" placeholder="e.g. Main"><label for="m-name">Dish</label><input id="m-name" required placeholder="e.g. Chicken Biryani"><div class="btn-row"><button class="btn" type="submit">Add dish</button></div></form></div>`;
      $("#m-form").addEventListener("submit", async e => { e.preventDefault(); const d = await apiPost("/api/events/" + id + "/menu", { course: $("#m-course").value.trim(), name: $("#m-name").value.trim() }); if (d.ok) reload(); else toast(d.error || "Could not add the dish."); });
    }
    if (t === "Schedule"){
      body.innerHTML = `${schedule.length ? schedule.map(s => `<div class="event-row"><input type="checkbox" style="width:22px" ${s.done ? "checked" : ""} onchange="toggleSchedule('${esc(id)}','${esc(s.id)}',this.checked)"><div style="flex:1"><div class="t">${esc(s.title)}</div><span class="muted small">${esc(s.timeText || "")} ${esc(s.note || "")}</span></div><button class="btn ghost small-btn" onclick="deletePlanItem('schedule','${esc(id)}','${esc(s.id)}')">Delete</button></div>`).join("") : `<div class="empty">No day schedule yet.</div>`}
      <div class="card"><h3 style="margin-top:0">Add a schedule item</h3><form id="s-form"><label for="s-title">What happens?</label><input id="s-title" required placeholder="e.g. Guests arrive"><label for="s-time">Time</label><input id="s-time" placeholder="e.g. 7:00 PM"><div class="btn-row"><button class="btn" type="submit">Add</button></div></form></div>`;
      $("#s-form").addEventListener("submit", async e => { e.preventDefault(); const d = await apiPost("/api/events/" + id + "/schedule", { title: $("#s-title").value.trim(), timeText: $("#s-time").value.trim() }); if (d.ok) reload(); else toast(d.error || "Could not add the item."); });
    }
    if (t === "Offers"){
      body.innerHTML = `${offers.length ? offers.map(o => `<div class="card soft"><b>${money(o.priceAmount, ev.country)}</b> — ${esc(o.services || "")}<br><span class="muted small">${esc(fmtDate(o.dateText) || "")} · Status: ${esc(o.status || "pending")}</span><div class="btn-row"><button class="btn small-btn" onclick="respondOffer('${esc(o.id)}',true)">Accept</button><button class="btn ghost small-btn" onclick="respondOffer('${esc(o.id)}',false)">Decline</button>${o.status === "accepted" && o.payment_status !== "cash_paid" ? `<button class="btn ghost small-btn" onclick="confirmCashOffer('${esc(o.id)}')">Confirm cash paid</button>` : ""}${o.payment_status === "cash_paid" ? `<span class="pill gold">Cash paid${o.payment_method ? " · " + esc(o.payment_method) : ""} ✓</span>` : ""}</div></div>`).join("") : `<div class="empty">No vendor offers for this event yet. Offers from providers appear here.</div>`}`;
    }
  };
  $$("#p-tabs button").forEach(b => b.addEventListener("click", () => { $$("#p-tabs button").forEach(x => x.classList.toggle("on", x === b)); draw(b.dataset.t); }));
  draw("Budget");
}
async function deletePlanItem(kind, eventId, itemId){
  const d = await apiDel("/api/events/" + encodeURIComponent(eventId) + "/" + kind + "/" + encodeURIComponent(itemId));
  if (d.ok){ toast("Deleted."); renderPlan(eventId); } else toast(d.error || "Could not delete it.");
}
async function toggleTodo(eventId, tid, done){
  await apiPut("/api/events/" + encodeURIComponent(eventId) + "/todos/" + encodeURIComponent(tid), { done });
  renderPlan(eventId);
}
async function toggleSchedule(eventId, sid, done){
  await apiPut("/api/events/" + encodeURIComponent(eventId) + "/schedule/" + encodeURIComponent(sid), { done });
  renderPlan(eventId);
}
async function respondOffer(offerId, accept){
  const d = await apiPut("/api/offers/" + encodeURIComponent(offerId) + "/respond", { accept });
  toast(d.ok ? (accept ? "Offer accepted." : "Offer declined.") : (d.error || "Could not respond."));
  route();
}
// Cash-only: the host pays the vendor in cash outside the app, then confirms
// it here. No money moves through GetTogether; the deal is settled in chat.
async function confirmCashOffer(offerId){
  const d = await apiPost("/api/offers/" + encodeURIComponent(offerId) + "/confirm-cash", { method: "Cash" });
  toast(d.ok ? "Cash payment confirmed — paid outside the app. Settle the details in chat with the vendor." : (d.error || "Could not confirm the cash payment."));
  route();
}

/* ---------- Messages ---------- */
async function renderMessages(chatId){
  if (!requireAuth()) return;
  renderNav("Messages");
  app.innerHTML = `<h1>Messages</h1><div class="card">Loading chats…</div>`;
  const [events, chatsRes] = await (async () => {
    try { return await Promise.all([fetchEvents(), apiGet("/api/chats")]); }
    catch (e) { return [[], { ok: false }]; }
  })();
  const chats = chatsRes.ok ? chatsRes.chats : [];
  if (!chatId){
    app.innerHTML = `<h1>Messages</h1>
    ${events.length ? `<div class="card"><h3 style="margin-top:0">Group chat per event</h3>${events.map(e => `<div class="chat-row" onclick="openGroupChat('${esc(e.id)}')"><div class="avatar" style="margin:0">${esc((e.title || "G")[0].toUpperCase())}</div><div style="flex:1"><b>${esc(e.title)} — Group</b><br><span class="muted small">Chat with everyone planning this event</span></div><span>›</span></div>`).join("")}</div>` : ""}
    <div class="card"><h3 style="margin-top:0">Your chats</h3>
    ${chats.length ? chats.map(c => `<div class="chat-row" onclick="go('#/messages/${esc(c.id)}')"><div class="avatar" style="margin:0">${esc(((c.vendorName || c.title || "V")[0] || "V").toUpperCase())}</div><div style="flex:1"><b>${esc(c.vendorName || c.title || "Chat")}</b><br><span class="muted small">${esc(c.lastMessage || c.eventTitle || "")}</span></div><span>›</span></div>`).join("") : `<div class="empty">No chats yet.<br><b>Complete your celebration team.</b> Find a vendor, open their profile and tap Chat — or post a job from your Plan screen and chat with applicants here.</div>`}</div>
    <div class="page-end"></div>`;
    return;
  }
  if (chatId.startsWith("group-")){
    const eventId = chatId.replace("group-", "");
    const ev = await loadEvent(eventId);
    const d = await apiGet("/api/events/" + encodeURIComponent(eventId) + "/group-chat");
    const msgs = d.ok ? d.messages : [];
    app.innerHTML = `<button class="backlink" onclick="go('#/messages')">‹ All messages</button><h1>${esc(ev ? ev.title : "Group chat")}</h1>
    <div id="msg-list">${msgs.length ? msgs.map(m => `<div class="msg ${m.mine ? "me" : "them"}">${esc(m.body)}<div class="meta">${esc(m.senderName || "")} · ${esc(fmtDate(m.createdAt) || "")}</div></div>`).join("") : `<div class="empty">No messages yet. Say hello to your celebration team.</div>`}</div>
    <form class="chat-input" id="msg-form"><input id="msg-body" placeholder="Write a message…" required><button class="btn small-btn" type="submit">Send</button></form>`;
    $("#msg-form").addEventListener("submit", async e => { e.preventDefault(); const body = $("#msg-body").value.trim(); if (!body) return; const r = await apiPost("/api/events/" + encodeURIComponent(eventId) + "/group-chat", { body }); if (r.ok) renderMessages(chatId); else toast(r.error || "Could not send."); });
    return;
  }
  const d = await apiGet("/api/chats/" + encodeURIComponent(chatId) + "/messages");
  const msgs = d.ok ? d.messages : [];
  const side = (d && d.side) || "host";
  const chat = chats.find(c => String(c.id) === String(chatId)) || {};
  const otherName = side === "vendor" ? (chat.hostName || "Guest") : (chat.vendorName || chat.title || "Vendor");
  app.innerHTML = `<button class="backlink" onclick="go('#/messages')">‹ All messages</button><h1>Chat — ${esc(otherName)}</h1>
  ${side === "vendor" ? `<p class="muted small">You are replying as the vendor. Quick-send below sends your services, catalog or payment details in one tap.</p>` : ""}
  <div id="msg-list">${msgs.length ? msgs.map(m => `<div class="msg ${m.mine ? "me" : "them"}">${m.isAuto ? `<span class="pill auto-pill">Automatic reply</span> ` : ""}${esc(m.body)}<div class="meta">${esc(m.senderName || "")} · ${esc(fmtDate(m.createdAt) || "")}</div></div>`).join("") : `<div class="empty">No messages yet. Say hello.</div>`}</div>
  <div id="qs-bar"></div>
  <form class="chat-input" id="msg-form"><input id="msg-body" placeholder="Write a message…" required><button class="btn small-btn" type="submit">Send</button></form>`;
  $("#msg-form").addEventListener("submit", async e => { e.preventDefault(); const body = $("#msg-body").value.trim(); if (!body) return; const r = await apiPost("/api/chats/" + encodeURIComponent(chatId) + "/messages", { body }); if (r.ok) renderMessages(chatId); else toast(r.error || "Could not send."); });
  if (side === "vendor") renderQuickSend(chatId);
  else renderHostQuickSend(chatId, chat, events);
}
/* Vendor quick-send: one tap sends payment details, services, the full
   catalog, one catalog item, or a predefined message — built only from the
   vendor's real profile/services data. */
async function renderQuickSend(chatId){
  const host = $("#qs-bar"); if (!host) return;
  host.innerHTML = `<div class="qs-bar"><div class="small muted">Quick-send</div><div class="qs-row"><button type="button" class="qs-chip" data-qs="payment">Payment details</button><button type="button" class="qs-chip" data-qs="services">Services</button><button type="button" class="qs-chip" data-qs="catalog">Full catalog</button></div><div class="qs-row"><select id="qs-item"><option value="">Choose a catalog item…</option></select><button type="button" class="btn ghost small-btn" id="qs-send-item">Send item</button></div><div class="qs-row" id="qs-templates"></div></div>`;
  const prof = await apiGet("/api/vendor/profile");
  const vp = prof && prof.ok ? prof.profile : null;
  if (!vp){ host.innerHTML = `<p class="small muted">Set up your vendor profile to use quick-send.</p>`; return; }
  const services = vp.services || [];
  const catalog = services.flatMap(s => [
    ...(s.packages || []).map(p => ({ name: p.name, price: p.price, kind: "Package", svc: s.category })),
    ...(s.saleItems || []).map(x => ({ name: x.name, price: x.salePrice, kind: "Sale item", svc: s.category })),
  ]);
  const itemSel = $("#qs-item");
  catalog.forEach((c, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = c.name + " — " + money(c.price, user.country); itemSel.appendChild(o); });
  const send = async (text) => {
    const r = await apiPost("/api/chats/" + encodeURIComponent(chatId) + "/messages", { body: text });
    if (r.ok) renderMessages(chatId); else toast(r.error || "Could not send.");
  };
  const servicesText = () => {
    if (!services.length) return "Our services: none listed yet. Please ask us about what you need.";
    return "Our services:\n" + services.map(s => "• " + (s.category || "Service") + (s.price ? " — " + vendorPrice(s) : "") + (s.about ? ": " + s.about : "")).join("\n");
  };
  const catalogText = () => {
    if (!catalog.length) return servicesText();
    return "Our catalog:\n" + catalog.map(c => "• " + c.name + " (" + c.kind + " · " + (c.svc || "") + ") — " + money(c.price, user.country)).join("\n");
  };
  host.querySelectorAll("[data-qs]").forEach(b => b.addEventListener("click", async () => {
    const kind = b.dataset.qs;
    if (kind === "payment"){
      let text = "Payment details — please pay in cash, outside the app, and confirm it here in chat.";
      try {
        const vid = vp.vendorId || vp.vendor_id || "";
        const pd = vid ? await apiGet("/api/vendors/" + encodeURIComponent(vid) + "/payments") : null;
        if (pd && pd.ok && pd.payments && pd.payments.length){
          text = "Payment details:\n" + pd.payments.map(p => "• " + money(p.amount, user.country) + " — " + (p.eventTitle || "event") + " (" + p.status + ")").join("\n") + "\nPlease pay in cash, outside the app, and confirm it here in chat.";
        }
      } catch (e) {}
      send(text);
    } else if (kind === "services") send(servicesText());
    else if (kind === "catalog") send(catalogText());
  }));
  $("#qs-send-item").addEventListener("click", () => {
    const i = itemSel.value; if (i === ""){ toast("Choose a catalog item first."); return; }
    const c = catalog[+i];
    send(c.name + " (" + c.kind + " · " + (c.svc || "") + ") — " + money(c.price, user.country) + ". Please ask us if you would like to book it.");
  });
  const templates = (vp.quickReplies && vp.quickReplies.length) ? vp.quickReplies : [
    { label: "Greeting", text: "Hello! Thank you for reaching out to " + (vp.businessName || "us") + ". How can we help with your celebration?" },
    { label: "Availability", text: "Please share your event date and we will check our availability for you." },
    { label: "Price list", text: servicesText() },
  ];
  $("#qs-templates").innerHTML = templates.map((t, i) => `<button type="button" class="qs-chip" data-t="${i}">${esc(t.label || "Message")}</button>`).join("");
  $("#qs-templates").querySelectorAll(".qs-chip").forEach(b => b.addEventListener("click", () => { const t = templates[+b.dataset.t]; send(t.label === "Price list" ? servicesText() : t.text); }));
}
/* Host quick-send: the host side had no one-tap buttons at all — only a
   free-text box. These ask the vendor for the things hosts actually
   need (price list, availability, payment details) in one tap, built
   from the host's real event date when there is one. */
function renderHostQuickSend(chatId, chat, events){
  const host = $("#qs-bar"); if (!host) return;
  const ev = (events || []).find(e => String(e.title) === String((chat && chat.eventTitle) || "")) || (events || [])[0] || null;
  const dateText = ev ? (firstDate(ev) || "") : "";
  const vendorName = (chat && (chat.vendorName || chat.title)) || "you";
  const items = [
    { label: "Ask for price list", text: "Hello! Could you please share your price list and packages for our celebration?" + (dateText ? " Our event is on " + dateText + "." : "") },
    { label: "Ask availability", text: "Hello! Are you available" + (dateText ? " on " + dateText : "") + " for our celebration? Please let us know." },
    { label: "Ask payment details", text: "Hello! Could you please share your payment details (JazzCash / EasyPaisa / bank) so we know where to pay in cash?" },
    { label: "Send greeting", text: "Hello " + vendorName + "! Thank you for connecting with us about our celebration." },
  ];
  host.innerHTML = `<div class="qs-bar"><div class="small muted">Quick-send</div><div class="qs-row">${items.map((t, i) => `<button type="button" class="qs-chip" data-t="${i}">${esc(t.label)}</button>`).join("")}</div></div>`;
  const send = async (text) => {
    const r = await apiPost("/api/chats/" + encodeURIComponent(chatId) + "/messages", { body: text });
    if (r.ok) renderMessages(chatId); else toast(r.error || "Could not send.");
  };
  host.querySelectorAll(".qs-chip").forEach(b => b.addEventListener("click", () => send(items[+b.dataset.t].text)));
}
function openGroupChat(eventId){ go("#/messages/group-" + eventId); }

/* ---------- Profile ---------- */
let profileTab = "details"; // active Profile tab, kept across re-renders
async function renderProfile(){
  if (!requireAuth()) return;
  renderNav("Profile");
  app.innerHTML = `<h1>Profile</h1><div class="card">Loading…</div>`;
  /* Never leave "Profile / Loading…" up forever: a failed call renders
     the profile with empty defaults instead of hanging. */
  const [profRes, payRes, notifRes, drafts] = await (async () => {
    try { return await Promise.all([apiGet("/api/me/profile"), apiGet("/api/me/payment-settings"), apiGet("/api/notifications"), fetchDrafts(true)]); }
    catch (e) { return [{ ok: false }, { ok: false }, { ok: false }, []]; }
  })();
  const p = profRes.ok ? profRes.profile : user;
  const pay = payRes.ok ? payRes.settings : {};
  const notifs = notifRes.ok ? notifRes.notifications : [];
  /* v14: the unread count is computed from the list itself — the header
     used to show the server's count while every item already said
     "Read". Opening the Notifications tab marks the shown items read. */
  const unreadCount = notifs.filter(n => !n.read).length;
  app.innerHTML = `<h1>Profile</h1>
  <div class="fn-tabs" id="pf-tabs">${[["details", "Details"], ["payments", "Payments"], ["notifications", "Notifications"], ["drafts", "Drafts"], ["data", "Your data"]].map(([k, l]) => `<button type="button" class="fn-tab${profileTab === k ? " on" : ""}" data-pf="${k}">${l}</button>`).join("")}</div>
  <div class="pf-panel" data-pf="details" ${profileTab === "details" ? "" : "hidden"}>
  <div class="card center"><div class="avatar" style="margin:0 auto;width:64px;height:64px;font-size:26px">${esc((p.name || "G")[0].toUpperCase())}</div><h2>${esc(p.name || "")}</h2><p class="muted">${esc(p.email || "")} · ${esc(p.phone || "")}</p><span class="pill">${esc(p.role || "")}</span><p class="muted small">${esc(p.city || "")}, ${esc(p.country || "")}</p></div>
  <div class="card"><h3 style="margin-top:0">Your details</h3>
  <form id="pf-form"><label for="pf-name">Name</label><input id="pf-name" value="${esc(p.name || "")}">
  <label for="pf-country">Country</label><select id="pf-country">${COUNTRIES.map(c => `<option ${p.country === c.name ? "selected" : ""}>${c.name}</option>`).join("")}</select>
  <label for="pf-city">City</label><select id="pf-city">${(COUNTRIES.find(c => c.name === p.country) || COUNTRIES[0]).cities.map(c => `<option ${p.city === c ? "selected" : ""}>${c}</option>`).join("")}</select>
  <label>Role</label><div class="chip-row" id="pf-role"><button type="button" class="chip ${p.role === "host" ? "on" : ""}" data-r="host">Host</button><button type="button" class="chip ${p.role === "guest" ? "on" : ""}" data-r="guest">Guest</button><button type="button" class="chip ${p.role === "provider" ? "on" : ""}" data-r="provider">Provider</button></div>
  <p class="small muted">Switching role changes your home screen and bottom navigation right away. Guests cannot create events; Providers see jobs and orders instead of event planning.</p>
  <div class="btn-row"><button class="btn" type="submit">Save changes</button></div><div id="pf-note"></div></form></div>
  <div class="card"><h3 style="margin-top:0">Messages</h3>
  <p class="muted small">Chats with vendors about your events, and replies from guests.</p>
  <div class="btn-row"><button class="btn ghost" onclick="go('#/messages')">Open Messages</button></div></div>
  </div>
  <div class="pf-panel" data-pf="payments" ${profileTab === "payments" ? "" : "hidden"}>
  <div class="card"><h3 style="margin-top:0">Payment settings</h3>
  <p class="muted small">These details tell guests and hosts where to pay you — in cash, outside the app (JazzCash, EasyPaisa, bank transfer or cash). GetTogether never takes a payment inside the app.</p>
  <form id="pay-form"><label for="pay-wallet">Wallet name</label><input id="pay-wallet" value="${esc(pay.walletName || "")}" placeholder="e.g. JazzCash">
  <label for="pay-num">Wallet number</label><input id="pay-num" value="${esc(pay.walletNumber || "")}">
  <label for="pay-bank">Bank account</label><input id="pay-bank" value="${esc(pay.bankAccount || "")}">
  <label for="pay-card">Card holder</label><input id="pay-card" value="${esc(pay.cardHolder || "")}">
  <div class="kv"><span>Card on file</span><b>${pay.cardLast4 ? "•••• " + esc(pay.cardLast4) : "None"}</b></div>
  <div class="btn-row"><button class="btn" type="submit">Save payment settings</button></div><div id="pay-note"></div></form></div>
  <div class="card"><h3 style="margin-top:0">Payment details</h3>
  <p class="muted small">See every payment owed to you or received by you — gifts from guests and vendor bookings on your events. Payments happen in cash, outside the app.</p>
  <button class="btn ghost" onclick="go('#/payments')">View payment details</button></div>
  <div class="card" id="vendor-settings" hidden><h3 style="margin-top:0">Vendor chat settings</h3>
  <p class="muted small">These apply when guests message you as a vendor.</p>
  <div class="switch-row"><b>AI auto-reply</b><label class="switch"><input type="checkbox" id="vs-auto"><span class="sl"></span></label></div>
  <p class="muted small">When on, guests get an instant automatic reply built only from your real services and prices, then the chat waits for you. It never replies twice in a row.</p>
  <label>Quick replies (up to 6) — shown as one-tap buttons in your chats</label>
  <div id="vs-replies"></div>
  <div class="btn-row"><button class="btn" id="vs-save" type="button">Save chat settings</button></div><div id="vs-note"></div></div>
  </div>
  <div class="pf-panel" data-pf="notifications" ${profileTab === "notifications" ? "" : "hidden"}>
  <div class="card"><h3 style="margin-top:0">Notifications ${unreadCount ? `<span class="pill">${esc(String(unreadCount))} unread</span>` : ""}</h3>
  ${notifs.length ? notifs.map(n => `<div class="event-row"><div style="flex:1"><div class="t">${esc(n.title || n.body || "Notification")}</div><span class="muted small">${esc(n.body || "")}</span></div>${n.read ? `<span class="pill">✓ Read</span>` : (n.id ? `<button class="btn ghost small-btn" onclick="markNotif('${esc(n.id)}')">Read</button>` : "")}</div>`).join("") + `<button class="btn ghost" onclick="markAllNotif()">Mark all as read</button>` : `<div class="empty">No notifications yet.</div>`}</div>
  </div>
  <div class="pf-panel" data-pf="drafts" ${profileTab === "drafts" ? "" : "hidden"}>
  <div class="card"><h3 style="margin-top:0">My drafts</h3>
  ${drafts.length ? drafts.map(d => `<div class="event-row"><div style="flex:1"><div class="t">${esc(d.title || "Draft")}</div><span class="muted small">Step ${d.step || 1} of ${d.totalSteps || 6}</span></div><button class="btn small-btn" onclick="resumeDraft('${esc(d.id)}')">Resume</button><button class="btn ghost small-btn" onclick="deleteDraft('${esc(d.id)}')">Delete</button></div>`).join("") : `<p class="muted">No drafts saved.</p>`}</div>
  </div>
  <div class="pf-panel" data-pf="data" ${profileTab === "data" ? "" : "hidden"}>
  <div class="card"><h3 style="margin-top:0">Welcome steps</h3>
  <p class="muted small">Run the welcome steps again — your role, country, city and story voice.</p>
  <div class="btn-row"><button class="btn ghost" id="pf-onboarding" type="button">Redo the welcome steps</button></div></div>
  <div class="card"><h3 style="margin-top:0">Your data</h3>
  <p class="muted small">Download a copy of everything in your account, or permanently delete your account and all its data.</p>
  <div class="btn-row"><button class="btn" id="pf-export" type="button">Export my data</button><button class="btn ghost" id="pf-logout">Log Out</button></div><div id="pf-export-note"></div>
  <div style="margin-top:14px;border-top:1px solid #f0d7d7;padding-top:12px">
  <button class="btn danger" id="pf-del-open" type="button">Delete my account</button>
  <div id="pf-del-box" hidden>
  <p class="small"><b>This permanently deletes:</b> your account, all your events and their guests, RSVPs, gifts, photos and chats, your vendor profile and campaigns, and your payment settings. This cannot be undone.</p>
  <label for="pf-del-type">Type DELETE to confirm</label>
  <input id="pf-del-type" placeholder="DELETE" autocomplete="off">
  <div class="btn-row"><button class="btn danger" id="pf-del-confirm" type="button" disabled>Permanently delete my account</button><button class="btn ghost" id="pf-del-cancel" type="button">Cancel</button></div>
  <div id="pf-del-note"></div>
  </div></div></div></div>`;
  $$("#pf-tabs .fn-tab").forEach(b => b.addEventListener("click", () => {
    profileTab = b.dataset.pf;
    $$("#pf-tabs .fn-tab").forEach(x => x.classList.toggle("on", x === b));
    $$(".pf-panel").forEach(x => { x.hidden = x.dataset.pf !== profileTab; });
    /* v14: opening the Notifications tab marks the shown items read, so
       the header count can never contradict the item states. */
    if (profileTab === "notifications" && unreadCount > 0){
      apiPut("/api/notifications/read-all", {}).then(() => renderProfile());
    }
  }));
  let role = p.role || "host";
  /* v14: tapping a role applies it RIGHT AWAY — the copy above promises
     the home screen and bottom navigation change immediately, so the
     chip saves the role at once (no waiting for "Save changes"). The
     form still saves name/country/city. */
  $$("#pf-role .chip").forEach(b => b.addEventListener("click", async () => {
    const newRole = b.dataset.r;
    if (newRole === role) return;
    const prevRole = role;
    role = newRole;
    $$("#pf-role .chip").forEach(x => x.classList.toggle("on", x === b));
    const d = await apiPut("/api/me/profile", { role: newRole });
    if (d.ok){
      user = d.profile || user;
      applyTheme(user.country);
      cache.events = null;
      const pill = document.querySelector(".pf-panel[data-pf='details'] .pill");
      if (pill) pill.textContent = user.role || newRole;
      renderNav();
      toast("Role changed to " + newRole + ".");
    } else {
      role = prevRole;
      $$("#pf-role .chip").forEach(x => x.classList.toggle("on", x.dataset.r === prevRole));
      $("#pf-note").innerHTML = `<div class="err">${esc(d.error || "Could not change role.")}</div>`;
    }
  }));
  $("#pf-country").addEventListener("change", e => { const c = COUNTRIES.find(x => x.name === e.target.value); $("#pf-city").innerHTML = c.cities.map(x => `<option>${x}</option>`).join(""); });
  $("#pf-form").addEventListener("submit", async e => {
    e.preventDefault();
    const d = await apiPut("/api/me/profile", { name: $("#pf-name").value.trim(), country: $("#pf-country").value, city: $("#pf-city").value, role });
    if (d.ok){ const roleChanged = role !== p.role; user = d.profile || user; applyTheme(user.country); $("#pf-note").innerHTML = `<div class="ok-note">Saved.</div>`; toast("Profile saved."); if (roleChanged){ renderNav(); cache.events = null; go("#/home"); } }
    else $("#pf-note").innerHTML = `<div class="err">${esc(d.error || "Could not save.")}</div>`;
  });
  $("#pay-form").addEventListener("submit", async e => {
    e.preventDefault();
    const d = await apiPut("/api/me/payment-settings", { walletName: $("#pay-wallet").value.trim(), walletNumber: $("#pay-num").value.trim(), bankAccount: $("#pay-bank").value.trim(), cardHolder: $("#pay-card").value.trim() });
    $("#pay-note").innerHTML = d.ok ? `<div class="ok-note">Payment settings saved.</div>` : `<div class="err">${esc(d.error || "Could not save.")}</div>`;
  });
  $("#pf-logout").addEventListener("click", async () => { await apiPost("/api/auth/logout", {}); user = null; cache.events = null; cache.drafts = null; clearVsSetup(); clearWiz(); go("#/welcome"); });
  /* v12: sign-in is OTP-only — there is no password to change. The
     welcome steps can be re-run from here. */
  $("#pf-onboarding").addEventListener("click", () => startOnboarding());
  /* v10: export downloads the user's own data as JSON; delete is gated
     by typing DELETE and calls the new DELETE /api/account endpoint. */
  $("#pf-export").addEventListener("click", async () => {
    const note = $("#pf-export-note");
    note.innerHTML = "";
    let res;
    try { res = await fetch("/api/account/export", { credentials: "include" }); }
    catch (e) { note.innerHTML = `<div class="err">Could not reach the server. Please try again.</div>`; return; }
    if (!res.ok) {
      let msg = "Could not export your data.";
      try { const d = await res.json(); if (d.error) msg = d.error; } catch (e) {}
      note.innerHTML = `<div class="err">${esc(msg)}</div>`;
      return;
    }
    const blob = await res.blob();
    const cd = res.headers.get("content-disposition") || "";
    const m = /filename="([^"]+)"/.exec(cd);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = m ? m[1] : "gettogether-data.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    note.innerHTML = `<div class="ok-note">Your data was downloaded.</div>`;
  });
  $("#pf-del-open").addEventListener("click", () => { $("#pf-del-box").hidden = false; $("#pf-del-open").hidden = true; $("#pf-del-type").focus(); });
  $("#pf-del-cancel").addEventListener("click", () => { $("#pf-del-box").hidden = true; $("#pf-del-open").hidden = false; $("#pf-del-type").value = ""; $("#pf-del-confirm").disabled = true; $("#pf-del-note").innerHTML = ""; });
  $("#pf-del-type").addEventListener("input", e => { $("#pf-del-confirm").disabled = e.target.value.trim() !== "DELETE"; });
  $("#pf-del-confirm").addEventListener("click", async () => {
    const btn = $("#pf-del-confirm");
    btn.disabled = true; btn.textContent = "Deleting…";
    const d = await apiDel("/api/account", { confirmation: "DELETE" });
    if (d.ok){ user = null; cache.events = null; cache.drafts = null; clearVsSetup(); clearWiz(); toast("Your account was deleted."); go("#/welcome"); }
    else { $("#pf-del-note").innerHTML = `<div class="err">${esc(d.error || "Could not delete your account.")}</div>`; btn.disabled = false; btn.textContent = "Permanently delete my account"; }
  });
  /* Vendor chat settings — shown only when the user has a vendor profile. */
  (async () => {
    try {
      const vp = await apiGet("/api/vendor/profile");
      if (!vp || !vp.ok || !vp.profile) return;
      const card = $("#vendor-settings"); if (!card) return;
      card.hidden = false;
      const prof = vp.profile;
      $("#vs-auto").checked = prof.autoReply !== false;
      const replies = (prof.quickReplies && prof.quickReplies.length) ? prof.quickReplies : [
        { label: "Greeting", text: "Hello! Thank you for reaching out. How can we help with your celebration?" },
        { label: "Availability", text: "Please share your event date and we will check our availability for you." },
        { label: "Price list", text: "" },
      ];
      $("#vs-replies").innerHTML = replies.map((r, i) => `<div class="vs-reply"><input data-vs-label="${i}" value="${esc(r.label || "")}" placeholder="Button label (e.g. Greeting)"><textarea data-vs-text="${i}" rows="2" placeholder="Message sent when tapped">${esc(r.text || "")}</textarea></div>`).join("");
      $("#vs-save").addEventListener("click", async () => {
        const qr = [];
        for (let i = 0; i < 6; i++){
          const l = document.querySelector(`[data-vs-label="${i}"]`), t = document.querySelector(`[data-vs-text="${i}"]`);
          if (l && t && l.value.trim()) qr.push({ label: l.value.trim().slice(0, 40), text: t.value.trim().slice(0, 500) });
        }
        const d = await apiPut("/api/vendor/profile", { autoReply: $("#vs-auto").checked, quickReplies: qr });
        $("#vs-note").innerHTML = d.ok ? `<div class="ok-note">Chat settings saved.</div>` : `<div class="err">${esc(d.error || "Could not save.")}</div>`;
      });
    } catch (e) {}
  })();
}
async function markNotif(id){ await apiPut("/api/notifications/" + encodeURIComponent(id) + "/read", {}); renderProfile(); }
async function markAllNotif(){ await apiPut("/api/notifications/read-all", {}); renderProfile(); }

/* ---------- Deals ---------- */
async function renderDeals(){
  if (!requireAuth()) return;
  renderNav("Home");
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Deals</h1><div class="card">Loading deals…</div>`;
  const [adsRes, vRes] = await Promise.all([apiGet("/api/ads"), apiGet("/api/vendors")]);
  const ads = adsRes.ok ? adsRes.ads : [];
  const vendors = vRes.ok ? vRes.vendors : [];
  const saleItems = [];
  vendors.forEach(v => (v.services || []).forEach(s => (s.saleItems || []).forEach(x => saleItems.push({ ...x, vendor: v, svc: s.category }))));
  const offerItems = [];
  vendors.forEach(v => (v.services || []).forEach(s => (s.offers || []).forEach(o => offerItems.push({ ...o, vendor: v, svc: s.category }))));
  const allDeals = [
    ...ads.map(a => ({ kind: "ad", title: a.headline || a.title || "Special offer", sub: a.city || "", vendor: null, adId: a.id, adVendorId: a.vendor_id })),
    ...offerItems.map(o => ({ kind: "offer", title: o.title, sub: (o.vendor.name || "") + " · " + (o.svc || ""), pct: o.percent, vendor: o.vendor })),
    ...saleItems.map(s => ({ kind: "sale", title: s.name, sub: (s.vendor.name || "") + " · " + (s.svc || ""), old: s.price, now: s.salePrice, vendor: s.vendor })),
  ];
  app.innerHTML = `<button class="backlink" onclick="go('#/home')">‹ Back</button><h1>Deals</h1>
  <div class="chip-row" id="d-f">${["All","Venues","Photographers","Makeup"].map((f, i) => `<button type="button" class="chip ${i === 0 ? "on" : ""}" data-f="${f}">${f}</button>`).join("")}</div>
  <div id="d-list"></div>
  <div class="page-end"></div>`;
  const draw = f => {
    let list = allDeals;
    if (f === "Venues") list = list.filter(x => (x.sub || "").toLowerCase().includes("venue") || (x.vendor && x.vendor.category === "Venue"));
    if (f === "Photographers") list = list.filter(x => (x.sub || "").toLowerCase().includes("photo") || (x.vendor && x.vendor.category === "Photography"));
    if (f === "Makeup") list = list.filter(x => (x.sub || "").toLowerCase().includes("makeup") || (x.vendor && x.vendor.category === "Makeup"));
    $("#d-list").innerHTML = list.length ? list.map(x => `<div class="card"><div class="event-row" ${x.vendor ? `onclick="go('#/vendors/${esc(x.vendor.id)}')"` : x.kind === "ad" ? `onclick="adClick('${esc(String(x.adId))}','${esc(x.adVendorId || "")}')"` : ""}><img src="/assets/themes.jpg" alt="" loading="lazy"><div style="flex:1"><div class="t">${esc(x.title)}</div><span class="muted small">${esc(x.sub || "")}</span><br>${x.pct ? `<span class="badge-off">${esc(String(x.pct))}% OFF</span> ` : ""}${x.old ? `<span class="strike">${money(x.old, user.country)}</span> <b>${money(x.now, user.country)}</b>` : ""}</div></div></div>`).join("") : `<div class="empty">No deals in this category right now.</div>`;
  };
  draw("All");
  $$("#d-f .chip").forEach(b => b.addEventListener("click", () => { $$("#d-f .chip").forEach(x => x.classList.toggle("on", x === b)); draw(b.dataset.f); }));
}

/* Ad tap (v13): counts one click for the campaign report and remembers
   the campaign, so a chat or booking started from the ad is attributed
   to it (messages / leads). */
async function adClick(id, vendorId){
  try { await apiPost("/api/campaigns/" + encodeURIComponent(id) + "/click", {}); } catch (e) {}
  try { sessionStorage.setItem("gt_ad_campaign", String(id)); } catch (e) {}
  if (vendorId) go("#/vendors/" + encodeURIComponent(vendorId));
  else go("#/vendors");
}
function gtAdCampaignId(){ try { return sessionStorage.getItem("gt_ad_campaign") || ""; } catch (e) { return ""; } }
/* ---------- Payment details (records only — cash, no in-app payment) ---------- */
function paymentsTableHTML(rows){
  if (!rows.length) return `<div class="empty">No payments yet. When a booking or a gift is recorded, it appears here.</div>`;
  return `<div class="pay-table">${rows.map(p => `<div class="pay-row">
    <div><b>${money(p.amount, user.country)}</b> <span class="pill ${p.status === "received" ? "gold" : ""}">${esc(p.status || "pending")}</span></div>
    <div class="small">${esc(p.kind === "gift" ? "Gift" : "Booking")} · ${esc(p.eventTitle || "event")}</div>
    <div class="small muted">${esc("From " + (p.fromName || "a guest"))}${p.category ? " · " + esc(p.category) : ""}${p.dateText ? " · " + esc(fmtDate(p.dateText)) : ""}</div>
    ${p.services ? `<div class="small muted">${esc(p.services)}</div>` : ""}
    ${p.proofUrl ? `<div class="small"><a href="${esc(p.proofUrl)}" target="_blank" rel="noopener">Proof screenshot ↗</a></div>` : ""}
    ${p.trackingLink ? `<div class="small"><a href="${esc(p.trackingLink)}" target="_blank" rel="noopener">Courier tracking ↗</a></div>` : ""}
  </div>`).join("")}</div>`;
}
function paymentsTotalsHTML(totals){
  if (!totals) return "";
  return `<p><b>${money(totals.received || 0, user.country)}</b> received · <b>${money(totals.pending || 0, user.country)}</b> pending</p>`;
}
async function renderMyPayments(){
  if (!requireAuth()) return;
  renderNav("Profile");
  app.innerHTML = `<button class="backlink" onclick="go('#/profile')">‹ Back to profile</button><h1>Payment details</h1><div class="card">Loading payments…</div>`;
  const d = await apiGet("/api/me/payments");
  if (!d.ok){ app.innerHTML = `<div class="empty">Could not load your payments.</div>`; return; }
  const rows = [...(d.gifts || []), ...(d.offers || [])];
  app.innerHTML = `<button class="backlink" onclick="go('#/profile')">‹ Back to profile</button><h1>Payment details</h1>
  <p class="muted small">A record of money owed to you and received by you — gifts from guests and vendor bookings on your events. Payments happen in cash, outside the app; there is no in-app payment.</p>
  <div class="card">${paymentsTotalsHTML(d.totals)}${paymentsTableHTML(rows)}</div>`;
}
async function renderVendorPayments(vendorId){
  if (!requireAuth()) return;
  renderNav("Home");
  app.innerHTML = `<button class="backlink" onclick="go('#/vendors/${esc(vendorId)}')">‹ Back to vendor</button><h1>Payment details</h1><div class="card">Loading payments…</div>`;
  const [v, d] = await Promise.all([apiGet("/api/vendors/" + encodeURIComponent(vendorId)), apiGet("/api/vendors/" + encodeURIComponent(vendorId) + "/payments")]);
  if (!d.ok){ app.innerHTML = `<div class="empty">${esc(d.error || "These payment details are not available to you.")}</div>`; return; }
  const name = (v && v.ok && v.vendor) ? v.vendor.name : "Vendor";
  app.innerHTML = `<button class="backlink" onclick="go('#/vendors/${esc(vendorId)}')">‹ Back to vendor</button><h1>Payment details — ${esc(name)}</h1>
  <p class="muted small">A record of money owed to this vendor and received by them. Payments happen in cash, outside the app; there is no in-app payment.</p>
  <div class="card">${paymentsTotalsHTML(d.totals)}${paymentsTableHTML(d.payments || [])}</div>`;
}
async function renderAdminUserPayments(userId){
  adWatchMobile();
  if (adIsMobile()){ renderAdminDesktopOnly(); return; }
  if (!requireAuth()) return;
  renderNav("Profile");
  app.innerHTML = `<button class="backlink" onclick="go('#/profile')">‹ Back</button><h1>Payment details</h1><div class="card">Loading payments…</div>`;
  const d = await apiGet("/api/admin/users/" + encodeURIComponent(userId) + "/payments");
  if (!d.ok){ app.innerHTML = `<div class="empty">${esc(d.error || "These payment details are not available.")}</div>`; return; }
  const rows = [...(d.gifts || []), ...(d.offers || [])];
  app.innerHTML = `<button class="backlink" onclick="go('#/profile')">‹ Back</button><h1>Payment details — ${esc(d.user ? (d.user.name || d.user.email || "") : "")}</h1>
  <p class="muted small">A record of money owed to and received by this user. Payments happen in cash, outside the app; there is no in-app payment.</p>
  <div class="card">${paymentsTotalsHTML(d.totals)}${paymentsTableHTML(rows)}</div>`;
}

/* ---------- Admin (/admin) ---------- */
let adminTab = "Overview";
let adminScrollTo = "";
// v16: sub-tabs inside each section (no long scrolling pages) + the
// vendor detail view. adminSubTab resets whenever the section changes.
let adminSubTab = "summary";
let adVendorDetail = ""; // vendor id open in the Providers detail tab
let adVendorDetailTab = "overview";
function adDefaultSubTab(tab) {
  return { Overview: "summary", Providers: "list", Reports: "vendors", Analytics: "overview" }[tab] || "";
}
// Admin scope: Country → Location (city) → Service category. One selection
// filters every data tab below it. Kept in memory for the session.
let adFilter = { country: "", city: "", category: "" };
let adFilterOpts = null; // cached GET /api/admin/filters
// Per-list state for the millions-of-users lists: server-side pagination
// (never load a whole list), search text and page size.
let adList = {
  users: { page: 1, per: 25, q: "", from: "", to: "" },
  providers: { page: 1, per: 25, q: "", verified: "all", plan: "", from: "", to: "" },
  events: { page: 1, per: 25, q: "", from: "", to: "" },
  subs: { page: 1, per: 25, q: "", plan: "", from: "", to: "" },
  camps: { page: 1, per: 25, q: "", from: "", to: "" },
};
/* Dashboard tab icons — clean professional line SVGs (one consistent
   1.8px stroke, currentColor). No emoji, no clip-art — this is what the
   "AI-looking icons" complaint was about. */
const AD_SVG = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ADMIN_MENU = [
  { t: "Overview", icon: AD_SVG('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>') },
  { t: "Events", icon: AD_SVG('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5a3 3 0 0 1 6 0"/><path d="M9 11h6M9 15h4"/>') },
  { t: "Calendar", icon: AD_SVG('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10.5h18"/>') },
  { t: "Events Map", icon: AD_SVG('<path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/>') },
  { t: "Users", icon: AD_SVG('<circle cx="9" cy="8" r="3.4"/><path d="M2.8 20c.6-3.4 3-5.4 6.2-5.4s5.6 2 6.2 5.4"/><path d="M16.2 4.9a3.4 3.4 0 0 1 0 6.4"/><path d="M17.8 14.9c1.9.9 3.1 2.7 3.4 5.1"/>') },
  { t: "Providers", icon: AD_SVG('<path d="M4 9l1.2-4.2h13.6L20 9"/><path d="M4 9v11.5h16V9"/><path d="M4 9a2.6 2.6 0 0 0 5.2 0 2.6 2.6 0 0 0 5.2 0 2.6 2.6 0 0 0 5.6 0"/><path d="M9.5 20.5v-6h5v6"/>') },
  { t: "Packages", icon: AD_SVG('<path d="M21 8.2L12 3 3 8.2v7.6L12 21l9-5.2V8.2z"/><path d="M3 8.2l9 5 9-5"/><path d="M12 13.2V21"/>') },
  { t: "Subscriptions", icon: AD_SVG('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/><path d="M6 15h4"/>') },
  { t: "Campaigns/Ads", icon: AD_SVG('<path d="M3 11.2L17 5v14L3 13.5v-2.3z"/><path d="M7 13.5V17a2 2 0 0 0 4 0v-2.6"/><path d="M19.5 9.5a4 4 0 0 1 0 5.5"/>') },
  { t: "Integrations", icon: AD_SVG('<path d="M9 7V3.5M15 7V3.5"/><path d="M7 7h10v4a5 5 0 0 1-10 0V7z"/><path d="M12 16v5"/>') },
  { t: "Earnings", icon: AD_SVG('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.6h.01M18 14.4h.01"/>') },
  { t: "Reports", icon: AD_SVG('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 15.5h6"/>') },
  { t: "Analytics", icon: AD_SVG('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>') },
  { t: "Settings", icon: AD_SVG('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.8M12 18.7v2.8M2.5 12h2.8M18.7 12h2.8M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>') },
];
const AD_FILTER_TABS = ["Overview", "Events", "Calendar", "Events Map", "Users", "Providers", "Subscriptions", "Campaigns/Ads", "Earnings", "Reports", "Analytics"];
// Query string for the current scope (country/city/category), plus extras.
function adQuery(extra) {
  const p = new URLSearchParams();
  if (adFilter.country) p.set("country", adFilter.country);
  if (adFilter.city) p.set("city", adFilter.city);
  if (adFilter.category) p.set("category", adFilter.category);
  for (const [k, v] of Object.entries(extra || {})) if (v !== "" && v != null) p.set(k, v);
  const s = p.toString();
  return s ? "?" + s : "";
}
function adScopeLabel() {
  return [adFilter.country || "All countries", adFilter.city || "All cities", adFilter.category || "All services"].join(" · ");
}
function adResetPages() { for (const k of Object.keys(adList)) adList[k].page = 1; }
// Pager for the paginated lists: "Showing 1–25 of 1,204 · Page 1 of 49".
function adPager(total, page, per, pages, key) {
  if (!total) return "";
  const from = (page - 1) * per + 1, to = Math.min(total, page * per);
  return `<div class="pager"><button class="btn ghost small-btn" data-pg="prev" data-k="${esc(key)}" ${page <= 1 ? "disabled" : ""}>‹ Prev</button><span class="small">Showing ${from}–${to} of ${total} · Page ${page} of ${pages}</span><button class="btn ghost small-btn" data-pg="next" data-k="${esc(key)}" ${page >= pages ? "disabled" : ""}>Next ›</button></div>`;
}
function wireAdPager(key) {
  $$("[data-pg]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.pg === "prev") adList[key].page = Math.max(1, adList[key].page - 1);
    else adList[key].page = adList[key].page + 1;
    renderAdmin();
  }));
}
// Search + page-size row shared by the paginated tabs. Search applies on
// submit (Enter / button) so typing does not re-render mid-word.
function adSearchRow(key, placeholder) {
  const st = adList[key];
  return `<form class="ad-search" data-search="${esc(key)}"><input type="search" name="q" placeholder="${esc(placeholder)}" value="${esc(st.q)}" aria-label="Search"><select name="per" aria-label="Rows per page">${[25, 50, 100].map((n) => `<option value="${n}" ${st.per === n ? "selected" : ""}>${n} / page</option>`).join("")}</select><button class="btn" type="submit">Search</button></form>`;
}
function wireAdSearch(key) {
  const f = $(`[data-search="${key}"]`);
  if (!f) return;
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    adList[key].q = String(fd.get("q") || "").trim();
    adList[key].per = parseInt(fd.get("per"), 10) || 25;
    adList[key].page = 1;
    renderAdmin();
  });
}
function adEmpty(what) {
  return `<div class="empty">No ${esc(what)} in ${esc(adScopeLabel())} yet.</div>`;
}
/* v16: sub-tab strip inside a section. Sections with more than one view
   (Overview, Providers, Reports, Analytics) render one; single-view
   sections do not. */
function adSubTabs(tabs, current) {
  if (!tabs || tabs.length < 2) return "";
  return `<div class="tabs ad-subtabs">${tabs.map(([k, l]) => `<button type="button" data-st="${esc(k)}" class="${k === current ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`;
}
function wireAdSubTabs() {
  // Only section sub-tabs (data-st) — the vendor detail view has its own
  // inner tabs (data-vd) wired separately by wireAdVendorDetail.
  $$(".ad-subtabs button[data-st]").forEach(b => b.addEventListener("click", () => { adminSubTab = b.dataset.st; renderAdmin(); }));
}
/* v16: date-range row for the list sections (Events, Users,
   Subscriptions, Campaigns). Filters by created date; empty = no bound. */
function adDateRangeRow(key) {
  const st = adList[key];
  return `<form class="ad-filter2" data-daterange="${esc(key)}"><div class="f-field"><label>From</label><input type="date" name="from" value="${esc(st.from || "")}"></div><div class="f-field"><label>To</label><input type="date" name="to" value="${esc(st.to || "")}"></div><button class="btn ghost small-btn" type="submit">Apply dates</button>${(st.from || st.to) ? `<button class="btn ghost small-btn" type="button" data-clear-dates="${esc(key)}">Clear dates</button>` : ""}</form>`;
}
function wireAdDateRange(key) {
  const f = $(`[data-daterange="${key}"]`);
  if (f) f.addEventListener("submit", (e) => { e.preventDefault(); const fd = new FormData(f); adList[key].from = String(fd.get("from") || ""); adList[key].to = String(fd.get("to") || ""); adList[key].page = 1; renderAdmin(); });
  const clr = $(`[data-clear-dates="${key}"]`);
  if (clr) clr.addEventListener("click", () => { adList[key].from = ""; adList[key].to = ""; adList[key].page = 1; renderAdmin(); });
}
/* v16: plan filter (Subscriptions tab). */
function adPlanFilterRow(key) {
  const st = adList[key];
  return `<form class="ad-filter2" data-planfilter="${esc(key)}"><div class="f-field"><label>Plan</label><select name="plan"><option value="">All plans</option>${["basic", "pro", "premium"].map((p) => `<option value="${p}" ${st.plan === p ? "selected" : ""}>${p[0].toUpperCase() + p.slice(1)}</option>`).join("")}</select></div><button class="btn ghost small-btn" type="submit">Apply plan</button></form>`;
}
function wireAdPlanFilter(key) {
  const f = $(`[data-planfilter="${key}"]`);
  if (f) f.addEventListener("submit", (e) => { e.preventDefault(); adList[key].plan = String(new FormData(f).get("plan") || ""); adList[key].page = 1; renderAdmin(); });
}
/* v16: Providers filter row 2 — verification (All / Verified / Pending),
   plan and sign-up date range. All three filter the server data. */
function adProviderFilters() {
  const st = adList.providers;
  return `<form class="ad-filter2" data-provfilter="1"><div class="f-field"><label>Verification</label><select name="verified"><option value="all" ${st.verified === "all" ? "selected" : ""}>All vendors</option><option value="verified" ${st.verified === "verified" ? "selected" : ""}>Verified only</option><option value="pending" ${st.verified === "pending" ? "selected" : ""}>Pending only</option></select></div><div class="f-field"><label>Plan</label><select name="plan"><option value="">All plans</option>${["basic", "pro", "premium"].map((p) => `<option value="${p}" ${st.plan === p ? "selected" : ""}>${p[0].toUpperCase() + p.slice(1)}</option>`).join("")}</select></div><div class="f-field"><label>Joined from</label><input type="date" name="from" value="${esc(st.from || "")}"></div><div class="f-field"><label>Joined to</label><input type="date" name="to" value="${esc(st.to || "")}"></div><button class="btn" type="submit">Apply filters</button>${(st.verified !== "all" || st.plan || st.from || st.to) ? `<button class="btn ghost small-btn" type="button" data-clear-provfilter="1">Clear filters</button>` : ""}</form>`;
}
function wireAdProviderFilters() {
  const f = $(`[data-provfilter="1"]`);
  if (f) f.addEventListener("submit", (e) => { e.preventDefault(); const fd = new FormData(f); adList.providers.verified = String(fd.get("verified") || "all"); adList.providers.plan = String(fd.get("plan") || ""); adList.providers.from = String(fd.get("from") || ""); adList.providers.to = String(fd.get("to") || ""); adList.providers.page = 1; renderAdmin(); });
  const clr = $(`[data-clear-provfilter="1"]`);
  if (clr) clr.addEventListener("click", () => { adList.providers.verified = "all"; adList.providers.plan = ""; adList.providers.from = ""; adList.providers.to = ""; adList.providers.page = 1; renderAdmin(); });
}
/* v16: download a CSV file (the Reports pattern — same as the campaign
   report). rows are arrays of plain values; quotes are escaped. */
function adDownloadCSV(filename, head, rows) {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const blob = new Blob([[head, ...rows.map((r) => r.map(q).join(","))].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast("Report downloaded.");
}
/* v16: fetch every page of a paginated admin list (cap 50 pages = 5,000
   rows) for reports. key is the array field in the response. */
async function adFetchAll(path, key, extra) {
  const rows = [];
  let page = 1, pages = 1;
  do {
    const d = await apiGet(path + adQuery({ ...(extra || {}), page, per: 100 }));
    if (!d.ok) break;
    rows.push(...(d[key] || []));
    pages = d.pages || 1; page += 1;
  } while (page <= pages && page <= 50);
  return rows;
}
/* v16: SVG charts from real data — no chart library, no fake numbers.
   Line chart (monthly series) and donut (plan mix). Colours are the
   maroon/gold professional palette. */
const AD_CHART_COLORS = ["#6d1220", "#C9A227", "#0e7a5f", "#2f54a3", "#c2437a", "#7a5af8", "#dd8f1f", "#5e7a6a"];
function adLineChartSVG(title, points, opts) {
  const o = opts || {};
  const W = 560, H = 210, PL = 44, PR = 12, PT = 16, PB = 28;
  const vals = points.map((p) => p.value || 0);
  const max = Math.max(1, ...vals);
  const X = (i) => PL + (i * (W - PL - PR)) / Math.max(1, points.length - 1);
  const Y = (v) => PT + (H - PT - PB) * (1 - v / max);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${X(i).toFixed(1)},${Y(p.value || 0).toFixed(1)}`).join(" ");
  const area = `${line} L${X(points.length - 1).toFixed(1)},${Y(0).toFixed(1)} L${X(0).toFixed(1)},${Y(0).toFixed(1)} Z`;
  const grid = [0, 0.5, 1].map((f) => { const y = Y(max * f); return `<line x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}" stroke="#f1e4e4" stroke-width="1"/><text x="${PL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="#5e5257">${Math.round(max * f)}</text>`; }).join("");
  return `<div class="card ad-chart"><h3 style="margin-top:0">${esc(title)}</h3>${points.length ? `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="${esc(title)}">
    ${grid}
    <path d="${area}" fill="${o.color || "#6d1220"}" fill-opacity="0.07"/>
    <path d="${line}" fill="none" stroke="${o.color || "#6d1220"}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    ${points.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.value || 0).toFixed(1)}" r="3.4" fill="#fff" stroke="${o.color || "#6d1220"}" stroke-width="2"/><text x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#5e5257">${esc(p.label)}</text>${(p.value || 0) > 0 ? `<text x="${X(i).toFixed(1)}" y="${(Y(p.value || 0) - 8).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#211a1c">${esc(String(p.value))}</text>` : ""}`).join("")}
  </svg>${o.note ? `<p class="muted small" style="margin:6px 0 0">${esc(o.note)}</p>` : ""}` : `<p class="muted">No data yet.</p>`}</div>`;
}
function adDonutSVG(title, entries) {
  const total = entries.reduce((s, e) => s + (e.value || 0), 0);
  const R = 62, C = 2 * Math.PI * R;
  let off = 0;
  const segs = entries.filter((e) => (e.value || 0) > 0).map((e, i) => {
    const frac = e.value / total, len = frac * C;
    const s = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${AD_CHART_COLORS[i % AD_CHART_COLORS.length]}" stroke-width="26" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`;
    off += len;
    return s;
  }).join("");
  return `<div class="card ad-chart"><h3 style="margin-top:0">${esc(title)}</h3>${total > 0 ? `<div class="ad-donut-wrap"><svg viewBox="0 0 160 160" style="width:150px;height:150px" role="img" aria-label="${esc(title)}"><circle cx="80" cy="80" r="${R}" fill="none" stroke="#f1e4e4" stroke-width="26"/>${segs}<text x="80" y="76" text-anchor="middle" font-size="22" font-weight="700" fill="#211a1c">${esc(String(total))}</text><text x="80" y="94" text-anchor="middle" font-size="11" fill="#5e5257">total</text></svg><ul class="ad-donut-legend">${entries.map((e, i) => `<li><i style="background:${AD_CHART_COLORS[i % AD_CHART_COLORS.length]}"></i>${esc(e.label)}<b>${esc(String(e.value || 0))}${e.extra ? ` · ${esc(e.extra)}` : ""}</b></li>`).join("")}</ul></div>` : `<p class="muted">No data yet.</p>`}</div>`;
}
/* v16: full vendor detail view (Providers → Vendor detail tab).
   Everything on file: contact, services with packages / offers / sale
   items / features / payment modes, subscription, jobs & bookings,
   documents. Directory listings get the same shape with sample
   packages and no account. */
function adVendorDetailHTML(v) {
  const kv = (label, val) => `<div class="kv"><span>${esc(label)}</span><b>${val}</b></div>`;
  const pill = v.verified ? '<span class="ad-pill ad-pill-g">Verified</span>' : '<span class="ad-pill ad-pill-t">Pending verification</span>';
  const sub = v.subscription;
  const overviewPanel = `<div class="ad-vd-panel" data-vd="overview">
    <div class="card"><h3 style="margin-top:0">${esc(v.name)}</h3>
      <p class="muted small">${esc(v.tagline || "No description yet.")}</p>
      <div class="ad-kv-grid">
        ${kv("Contact person", esc(v.contactName || (v.user && v.user.name) || "—"))}
        ${kv("Phone", esc(v.phone || "—"))}
        ${kv("Email", esc((v.user && v.user.email) || "—"))}
        ${kv("Service", esc(v.category || "—"))}
        ${kv("City", esc(v.city || "—"))}
        ${kv("Area", esc(v.area || "—"))}
        ${kv("Price", esc(v.priceText || v.price || "—"))}
        ${kv("Status", pill)}
        ${kv("Plan", sub ? `${esc(sub.plan)} · ${esc(money(sub.amount, user.country))} · ${esc(sub.billing || "")} · ${esc(sub.status || "")}` : "No subscription")}
        ${kv("Rating", v.reviews ? `${esc(String(v.rating))} ★ · ${esc(String(v.reviews))} reviews` : "No reviews yet")}
        ${kv("Source", esc(v.source === "profile" ? "Real vendor profile" : "Starter directory listing"))}
        ${kv("Joined", esc(v.createdAt ? fmtDate(v.createdAt) : "—"))}
      </div>
      <div class="btn-row"><button class="btn" type="button" data-vd-verify="${esc(v.id)}" data-vd-verified="${v.verified ? 0 : 1}">${v.verified ? "Unverify vendor" : "Verify vendor"}</button>${v.verified ? `<button class="btn ghost" type="button" onclick="go('#/vendors/${esc(v.id)}')">View public profile</button>` : ``}${v.user ? ` <a class="btn ghost" href="/app#/payments/${esc(v.user.id)}">Payments</a>` : ""}</div>
    </div>
    <div class="card"><h3 style="margin-top:0">Account</h3>
      ${v.user ? `<div class="ad-kv-grid">${kv("Name", esc(v.user.name || "—"))}${kv("Email", esc(v.user.email || "—"))}${kv("Phone", esc(v.user.phone || "—"))}${kv("Role", esc(v.user.role || "—"))}${kv("Country", esc(v.user.country || "—"))}${kv("City", esc(v.user.city || "—"))}${kv("Joined", esc(v.user.createdAt ? fmtDate(v.user.createdAt) : "—"))}</div>` : `<p class="muted">No account — this is a starter directory listing, not a signed-up vendor.</p>`}
    </div>
  </div>`;
  const servicesPanel = `<div class="ad-vd-panel" data-vd="services" hidden>
    ${(v.services || []).length ? (v.services || []).map((s) => `<div class="card"><div class="ad-svc-head">${s.imageUrl ? `<img src="${esc(s.imageUrl)}" alt="" loading="lazy">` : ""}<div><h3 style="margin:0">${esc(s.category || "")}</h3><p class="muted small" style="margin:2px 0 0">${esc(s.about || "")}</p><p style="margin:6px 0 0"><b>${esc(s.priceText || s.price || "")}</b></p></div></div>
      ${(s.features || []).length ? `<p style="margin:10px 0 0"><b>Features</b></p><ul class="ad-feat-list">${s.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
      ${(s.packages || []).length ? `<p style="margin:10px 0 0"><b>Packages</b></p><div class="table-wrap"><table><tr><th>Package</th><th>Price</th><th>Includes</th></tr>${s.packages.map((p) => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.price != null ? money(p.price, user.country) : "Price on request")}</td><td>${esc(p.includes || "")}</td></tr>`).join("")}</table></div>` : `<p class="muted">No packages listed.</p>`}
      ${(s.offers || []).length ? `<p style="margin:10px 0 0"><b>Offers</b></p><ul class="ad-feat-list">${s.offers.map((o) => `<li>${esc(o.title || "")}${o.percent ? ` — ${esc(String(o.percent))}% off` : ""}${o.validUntil ? ` (until ${esc(o.validUntil)})` : ""}</li>`).join("")}</ul>` : ""}
      ${(s.saleItems || []).length ? `<p style="margin:10px 0 0"><b>Sale items</b></p><ul class="ad-feat-list">${s.saleItems.map((x) => `<li>${esc(x.name)} — <span class="strike">${esc(money(x.price, user.country))}</span> <b>${esc(money(x.salePrice, user.country))}</b></li>`).join("")}</ul>` : ""}
      ${(s.paymentModes || []).length ? `<p class="muted small" style="margin:10px 0 0"><b>Payment modes:</b> ${esc(s.paymentModes.join(", "))}</p>` : ""}
    </div>`).join("") : `<div class="empty">This vendor has not listed services yet.</div>`}
  </div>`;
  const st = v.stats || { offers: 0, bookings: 0, chats: 0 };
  const activityPanel = `<div class="ad-vd-panel" data-vd="activity" hidden>
    <div class="ad-stat4" style="grid-template-columns:repeat(3,1fr)">
      <div class="ad-stat"><span>Job offers</span><b>${esc(String(st.offers))}</b></div>
      <div class="ad-stat"><span>Bookings</span><b>${esc(String(st.bookings))}</b></div>
      <div class="ad-stat"><span>Chats</span><b>${esc(String(st.chats))}</b></div>
    </div>
    <div class="card"><h3 style="margin-top:0">Job offers</h3>
      ${(v.offers || []).length ? `<div class="table-wrap"><table><tr><th>Event</th><th>Service</th><th>Price</th><th>Status</th><th>Payment</th><th>Date</th></tr>${v.offers.map((o) => `<tr><td>${esc(String(o.eventId || ""))}</td><td>${esc(o.category || "")}</td><td>${esc(money(o.price || 0, user.country))}</td><td>${esc(o.status || "")}</td><td>${esc(o.paymentStatus || "")}</td><td>${esc(o.dateText ? fmtDate(o.dateText) : "")}</td></tr>`).join("")}</table></div>` : `<p class="muted">No job offers yet.</p>`}
    </div>
    <div class="card"><h3 style="margin-top:0">Bookings</h3>
      ${(v.bookings || []).length ? `<div class="table-wrap"><table><tr><th>Event</th><th>Service</th><th>City</th></tr>${v.bookings.map((b) => `<tr><td>${esc(String(b.eventId || ""))}</td><td>${esc(b.category || "")}</td><td>${esc(b.city || "")}</td></tr>`).join("")}</table></div>` : `<p class="muted">No bookings yet.</p>`}
    </div>
  </div>`;
  const docsPanel = `<div class="ad-vd-panel" data-vd="documents" hidden>
    <div class="card"><h3 style="margin-top:0">Documents</h3>
      ${kv("Contact person", esc(v.contactName || "—"))}
      ${v.cnicUrl ? `<p><b>CNIC:</b> <a href="${esc(v.cnicUrl)}" target="_blank" rel="noopener">View CNIC</a></p>` : `<p class="muted">No CNIC uploaded yet.</p>`}
      ${(v.docs || []).length ? `<p><b>Uploaded documents</b></p><ul class="ad-feat-list">${v.docs.map((d) => `<li>${typeof d === "string" ? `<a href="${esc(d)}" target="_blank" rel="noopener">${esc(d.split("/").pop() || d)}</a>` : esc(d.name || d.url || JSON.stringify(d))}</li>`).join("")}</ul>` : `<p class="muted">No documents uploaded yet.</p>`}
      <p class="muted small">Documents are checked during verification. A vendor with missing documents stays Pending until the Super Admin verifies them.</p>
    </div>
  </div>`;
  return `<div class="tabs ad-subtabs ad-vd-tabs">${[["overview", "Overview"], ["services", "Services & packages"], ["activity", "Jobs & orders"], ["documents", "Documents"]].map(([k, l]) => `<button type="button" data-vd="${k}" class="${adVendorDetailTab === k ? "on" : ""}">${l}</button>`).join("")}</div>
  ${overviewPanel}${servicesPanel}${activityPanel}${docsPanel}`;
}
function wireAdVendorDetail(v) {
  $$(".ad-vd-tabs button").forEach((b) => b.addEventListener("click", () => {
    adVendorDetailTab = b.dataset.vd;
    $$(".ad-vd-tabs button").forEach((x) => x.classList.toggle("on", x === b));
    $$(".ad-vd-panel").forEach((p) => { p.hidden = p.dataset.vd !== b.dataset.vd; });
  }));
  const vb = $("[data-vd-verify]");
  if (vb && v) vb.addEventListener("click", async () => {
    const d = await apiPut("/api/admin/verify-vendor", { vendorId: v.id, verified: vb.dataset.vdVerified === "1" });
    toast(d.ok ? (vb.dataset.vdVerified === "1" ? "Vendor verified." : "Vendor unverified.") : (d.error || "Could not update."));
    renderAdmin();
  });
}
function openVendorDetail(id) {
  adVendorDetail = String(id); adVendorDetailTab = "overview"; adminSubTab = "detail";
  renderAdmin();
}
/* Horizontal bars (top 6 by value). Accepts a {label: value} map or an
   array of rows ({city | type | category | label, n | value}) — the
   overview queries return rows. */
function adHBarChart(title, entries) {
  let map = {};
  if (Array.isArray(entries)) for (const r of entries) map[r.city || r.type || r.category || r.label || "Other"] = r.n ?? r.value ?? 0;
  else map = entries || {};
  const top = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const max = Math.max(1, ...top.map(([, n]) => n));
  return `<div class="card ad-chart"><h3 style="margin-top:0">${esc(title)}</h3>${top.length ? top.map(([k, n], i) => `<div class="ad-bar-row"><span class="ad-bar-label">${esc(k)}</span><span class="ad-bar-track"><span class="ad-bar-fill" style="width:${Math.max(4, Math.round(n / max * 100))}%;${i === 0 ? "background:linear-gradient(90deg,#6d1220,#C9A227)" : ""}"></span></span><b>${esc(String(n))}</b></div>`).join("") : `<p class="muted">No data yet.</p>`}</div>`;
}
function adBarChartSVG(title, points, opts) {
  const o = opts || {};
  const W = 560, H = 210, PL = 48, PR = 12, PT = 16, PB = 28;
  const vals = points.map((p) => p.value || 0);
  const max = Math.max(1, ...vals);
  const slot = (W - PL - PR) / Math.max(1, points.length);
  const bw = Math.min(34, slot * 0.62);
  const Y = (v) => PT + (H - PT - PB) * (1 - v / max);
  const grid = [0, 0.5, 1].map((f) => { const y = Y(max * f); return `<line x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}" stroke="#f1e4e4" stroke-width="1"/><text x="${PL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="#5e5257">${Math.round(max * f)}</text>`; }).join("");
  return `<div class="card ad-chart"><h3 style="margin-top:0">${esc(title)}</h3>${points.length ? `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="${esc(title)}">
    ${grid}
    ${points.map((p, i) => { const x = PL + i * slot + (slot - bw) / 2; const y = Y(p.value || 0); return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, (H - PB - y)).toFixed(1)}" rx="3" fill="${i === points.length - 1 ? "#6d1220" : "#C9A227"}"/><text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#5e5257">${esc(p.label)}</text>${(p.value || 0) > 0 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#211a1c">${esc(String(p.value))}</text>` : ""}`; }).join("")}
  </svg>${o.note ? `<p class="muted small" style="margin:6px 0 0">${esc(o.note)}</p>` : ""}` : `<p class="muted">No data yet.</p>`}</div>`;
}
// Country → Location → Service category filter bar. Each level only offers
// options that actually have data below it (from GET /api/admin/filters):
// pick a country → only its cities; pick a city → only its service
// categories. Changing a level resets the levels below it and every list.
async function renderAdFilters() {
  const bar = $("#ad-filterbar");
  if (!bar) return;
  if (!AD_FILTER_TABS.includes(adminTab)) { bar.innerHTML = ""; return; }
  if (!adFilterOpts) {
    const d = await apiGet("/api/admin/filters");
    adFilterOpts = d.ok ? d : { countries: [], categoriesByCity: {}, categories: [] };
  }
  const opts = adFilterOpts;
  const countryNames = opts.countries.map((c) => c.name);
  const cityNames = adFilter.country
    ? ((opts.countries.find((c) => c.name === adFilter.country) || {}).cities || [])
    : [...new Set(opts.countries.flatMap((c) => c.cities))].sort();
  const catNames = adFilter.city
    ? (opts.categoriesByCity[adFilter.city] || [])
    : (opts.categories || []);
  const sel = (id, label, allLabel, values, current) => `<div class="f-field"><label for="${id}">${esc(label)}</label><select id="${id}"><option value="">${esc(allLabel)}</option>${values.map((v) => `<option value="${esc(v)}" ${current === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></div>`;
  const scoped = adFilter.country || adFilter.city || adFilter.category;
  bar.innerHTML = `<div class="ad-filters">
    ${sel("af-country", "Country", "All countries", countryNames, adFilter.country)}
    ${sel("af-city", "Location (city)", "All cities", cityNames, adFilter.city)}
    ${sel("af-cat", "Service category", "All services", catNames, adFilter.category)}
    ${scoped ? `<button class="btn ghost small-btn" id="af-clear" type="button">Clear · show all</button>` : ""}
  </div>
  <p class="ad-scope">Showing: <b>${esc(adScopeLabel())}</b></p>`;
  $("#af-country").addEventListener("change", (e) => { adFilter.country = e.target.value; adFilter.city = ""; adFilter.category = ""; adResetPages(); renderAdmin(); });
  $("#af-city").addEventListener("change", (e) => { adFilter.city = e.target.value; adFilter.category = ""; adResetPages(); renderAdmin(); });
  $("#af-cat").addEventListener("change", (e) => { adFilter.category = e.target.value; adResetPages(); renderAdmin(); });
  const clr = $("#af-clear");
  if (clr) clr.addEventListener("click", () => { adFilter = { country: "", city: "", category: "" }; adResetPages(); renderAdmin(); });
}
/* Super Admin is desktop-only (Adina, 26 Nov 2026): on mobile widths
   /admin shows a short notice instead of the dashboard. The main app
   (/app) stays fully mobile-friendly. */
let adMobileShown = null;
function adIsMobile(){ return (typeof window !== "undefined" && window.matchMedia) ? window.matchMedia("(max-width: 768px)").matches : false; }
function renderAdminDesktopOnly(){
  document.body.classList.remove("admin-shell");
  nav.hidden = true;
  app.innerHTML = `<div class="ad-desktop-only rise">
    <img class="logo-mark" src="/assets/icon-192.png" alt="GetTogether">
    <h1>Desktop only</h1>
    <p>The Super Admin dashboard works on desktop — please open it in any browser on Windows or Mac.</p>
    <div class="btn-row"><a class="btn" href="/app#/login">Open the app</a></div>
  </div>`;
}
function adWatchMobile(){
  if (typeof window === "undefined" || !window.matchMedia || adMobileShown !== null) return;
  adMobileShown = adIsMobile();
  window.matchMedia("(max-width: 768px)").addEventListener("change", () => {
    const now = adIsMobile();
    if (now !== adMobileShown){ adMobileShown = now; if (IS_ADMIN_PATH) renderAdmin(); }
  });
}
async function renderAdmin(){
  adWatchMobile();
  if (adIsMobile()){ renderAdminDesktopOnly(); return; }
  document.body.classList.remove("admin-shell");
  nav.hidden = true;
  if (!user){
    /* v19 (Adina, 27 Nov 2026 — live /admin bug): the sign-in form had
       NO name field, but verify-otp demands a name to create a brand-new
       account, so sign-in could never complete for a new email. The form
       now collects "Your name" exactly like the /app login and passes it
       to the OTP screen, which sends it to verify-otp. */
    app.innerHTML = `<div class="center"><img class="logo-mark" src="/assets/icon-192.png" alt=""></div><h1 class="center">Dashboard sign-in</h1><p class="muted center">Sign in with your email to continue to the dashboard.</p><div class="card"><form id="ad-login"><label for="ad-email">Email</label><input id="ad-email" type="email" required placeholder="you@example.com"><label for="ad-name">Your name</label><input id="ad-name" required autocomplete="name" placeholder="e.g. Aisha Khan"><p class="muted small">New here? Your account is created from the name above.</p><div class="btn-row"><button class="btn" type="submit">Send sign-in code</button></div><div id="ad-err"></div></form><p class="muted center small">We will send a 6-digit code to your email. No password needed.</p></div>
    <div class="card ad-steps"><h3 style="margin-top:0">How to get in</h3><ol>
      <li><b>First time?</b> Enter your email and name above — your account is created here, no separate sign-up needed.</li>
      <li>Sign in here with the 6-digit code sent to that email.</li>
      <li>Then set your Dashboard ID and password on the next screen (first time only) — afterwards you unlock with that ID and password.</li>
    </ol></div>`;
    $("#ad-login").addEventListener("submit", async e => { e.preventDefault(); const email = $("#ad-email").value.trim(); const name = $("#ad-name").value.trim(); if (!email || !name){ $("#ad-err").innerHTML = `<div class="err">Please enter your email and your name.</div>`; return; } const d = await apiPost("/api/auth/request-otp", { identifier: email, purpose: "signin" }); if (!d.ok){ $("#ad-err").innerHTML = `<div class="err">${esc(d.error || "Could not send a code.")}</div>`; return; } renderOtpScreen({ identifier: email, name, purpose: "signin", needsEmail: false, devCode: d.code || null, onDone: (r) => { user = r.user || user; renderAdmin(); }, onBack: () => renderAdmin() }); });
    return;
  }
  if (!adminUnlocked){
    /* One status call answers both questions: has this user set up a
       dashboard, and does this browser still hold the unlock cookie?
       A reload restores the unlocked state instead of asking to unlock
       again and again. A failed call (network) shows a clear error
       with a retry — it must never fall through to the unlock form,
       which would say "Dashboard ID is incorrect" when no dashboard
       ID exists at all. */
    const st = await apiGet("/api/admin/status");
    if (st && st.ok && st.unlocked){ adminUnlocked = true; /* fall through to the dashboard below */ }
    else if (st && st.ok && st.hasCredentials === false){
      app.innerHTML = `<div class="center"><img class="logo-mark" src="/assets/icon-192.png" alt=""></div><h1 class="center">Set up your dashboard</h1><p class="muted center">Signed in as ${esc(user.email || "")}. This is the first time — choose a dashboard ID and password. You will use them to unlock the dashboard from now on.</p><div class="card"><form id="ad-setup"><label for="ad-id">Dashboard ID</label><input id="ad-id" required placeholder="Choose a dashboard ID"><label for="ad-pw">Password</label><input id="ad-pw" type="password" required minlength="6" placeholder="At least 6 characters"><div class="btn-row"><button class="btn" type="submit">Save and unlock</button></div><div id="ad-err"></div></form></div>`;
      $("#ad-setup").addEventListener("submit", async e => { e.preventDefault(); const adminId = $("#ad-id").value.trim(), password = $("#ad-pw").value; const s = await apiPut("/api/admin/credentials", { adminId, password }); if (!s.ok){ $("#ad-err").innerHTML = `<div class="err">${esc(s.error || "Could not save your dashboard ID and password.")}</div>`; return; } const d = await apiPost("/api/admin/unlock", { adminId, password }); if (d.ok){ adminUnlocked = true; toast("Dashboard set up and unlocked."); renderAdmin(); } else $("#ad-err").innerHTML = `<div class="err">${esc(d.error || "Saved, but unlock did not work — please try unlocking.")}</div>`; });
      return;
    }
    else if (!st || !st.ok){
      app.innerHTML = `<div class="center"><img class="logo-mark" src="/assets/icon-192.png" alt=""></div><h1 class="center">Dashboard</h1><div class="card"><p>Could not reach the server (${esc((st && st.error) || "please check your connection")}). Your dashboard is not set up or unlocked yet — this is a connection problem, not a wrong password.</p><div class="btn-row"><button class="btn" id="ad-retry" type="button">Try again</button></div></div>`;
      $("#ad-retry").addEventListener("click", () => renderAdmin());
      return;
    }
    else {
      app.innerHTML = `<div class="center"><img class="logo-mark" src="/assets/icon-192.png" alt=""></div><h1 class="center">Dashboard unlock</h1><p class="muted center">Signed in as ${esc(user.email || "")}. Enter your dashboard ID and password to unlock.</p><div class="card"><form id="ad-unlock"><label for="ad-id">Dashboard ID</label><input id="ad-id" required placeholder="Your dashboard ID"><label for="ad-pw">Password</label><input id="ad-pw" type="password" required><div class="btn-row"><button class="btn" type="submit">Unlock dashboard</button></div><div id="ad-err"></div></form><p class="muted center small" style="margin-top:12px"><a href="#" id="ad-forgot-dash">Forgot dashboard password?</a></p>
      <div id="ad-dash-reset" hidden>
        <p class="small"><b>Reset your dashboard password.</b> We will send a 6-digit code to <b>${esc(user.email || "")}</b>. Enter it below, then choose a new Dashboard ID and password. Your old dashboard password will stop working.</p>
        <div class="btn-row"><button class="btn" type="button" id="ad-dash-send-code">Send code</button></div>
        <div id="ad-dash-otp" hidden>
          <label>6-digit code</label>
          ${otpBoxesHTML()}
          <div class="btn-row"><button class="btn" type="button" id="ad-dash-verify">Verify code</button></div>
          <div id="ad-dash-otp-note"></div>
        </div>
        <form id="ad-dash-reset-form" hidden><label for="ad-new-id">New Dashboard ID</label><input id="ad-new-id" required placeholder="Choose a dashboard ID"><label for="ad-new-pw">New dashboard password</label><input id="ad-new-pw" type="password" required minlength="6" placeholder="At least 6 characters"><div class="btn-row"><button class="btn" type="submit">Reset dashboard password</button></div><div id="ad-dash-reset-note"></div></form>
      </div></div>`;
      $("#ad-unlock").addEventListener("submit", async e => { e.preventDefault(); const d = await apiPost("/api/admin/unlock", { adminId: $("#ad-id").value.trim(), password: $("#ad-pw").value }); if (d.ok){ adminUnlocked = true; toast("Dashboard unlocked."); renderAdmin(); } else $("#ad-err").innerHTML = `<div class="err">${esc(d.error || "Dashboard ID or password did not match.")}</div>`; });
      /* v12: dashboard-password reset by OTP — account passwords no
         longer exist. The code goes to the signed-in user's own email;
         verifying it returns a short-lived proof token for the reset. */
      let dashOtpToken = null;
      $("#ad-forgot-dash").addEventListener("click", e => { e.preventDefault(); $("#ad-dash-reset").hidden = false; });
      $("#ad-dash-send-code").addEventListener("click", async () => {
        const d = await apiPost("/api/auth/request-otp", { identifier: user.email, purpose: "admin-reset" });
        if (!d.ok){ $("#ad-dash-otp-note").innerHTML = `<div class="err">${esc(d.error || "Could not send a code.")}</div>`; return; }
        $("#ad-dash-otp").hidden = false;
        if (d.code) $("#ad-dash-otp-note").innerHTML = `<div class="demo-code"><span class="small muted">Demo code (development only):</span><br><b>${esc(d.code)}</b></div>`;
        else toast("No SMS is sent — enter any 6 digits to continue.");
      });
      const readDashCode = wireOtpBoxes(document.getElementById("ad-dash-reset"));
      $("#ad-dash-verify").addEventListener("click", async () => {
        const code = readDashCode();
        if (code.length !== 6){ $("#ad-dash-otp-note").innerHTML = `<div class="err">Please enter all 6 digits.</div>`; return; }
        const d = await apiPost("/api/auth/verify-otp", { identifier: user.email, code, purpose: "admin-reset" });
        if (!d.ok){ $("#ad-dash-otp-note").innerHTML = `<div class="err">${esc(d.error || "That code did not work.")}</div>`; return; }
        dashOtpToken = d.otpToken;
        $("#ad-dash-reset-form").hidden = false;
        $("#ad-dash-otp-note").innerHTML = `<div class="ok-note">Code verified. Choose your new Dashboard ID and password below.</div>`;
      });
      $("#ad-dash-reset-form").addEventListener("submit", async e => {
        e.preventDefault();
        const d = await apiPost("/api/admin/reset-dashboard-password", { otpToken: dashOtpToken, adminId: $("#ad-new-id").value.trim(), password: $("#ad-new-pw").value });
        if (d.ok){ toast("Dashboard password reset — unlock with your new ID and password."); renderAdmin(); }
        else $("#ad-dash-reset-note").innerHTML = `<div class="err">${esc(d.error || "Could not reset your dashboard password.")}</div>`;
      });
      return;
    }
  }
  document.body.classList.add("admin-shell");
  const menuActive = (m) => adminTab === m.t;
  /* v16: professional left sidebar menu (Adina, 27 Nov 2026 — this
     replaces the old top tab strip; the "tabs only, no sidebar" rule
     from 26 Nov is superseded by her explicit ask for a left menu).
     Sections live in the sidebar; each section's content is organised
     in sub-tabs inside the main area. Desktop-only stays. */
  app.innerHTML = `<div class="ad-shell">
  <aside class="ad-sidebar">
    <div class="ad-brand"><img src="/assets/icon-192.png" alt="GetTogether"><div><b>GetTogether</b><small>Dashboard</small></div></div>
    <nav class="ad-menu" aria-label="Dashboard sections">${ADMIN_MENU.map(m => `<button type="button" data-t="${esc(m.t)}" class="${menuActive(m) ? "on" : ""}"><span class="ic">${m.icon}</span><span>${esc(m.t)}</span></button>`).join("")}</nav>
    <div class="ad-side-foot">
      <span class="ad-who"><span class="ad-avatar">${esc((user.email || "A")[0].toUpperCase())}</span><span class="ad-who-txt">Super Admin · ${esc(user.email || "")}</span></span>
      <button class="btn ghost small-btn" id="ad-lock" type="button">Lock dashboard</button>
    </div>
  </aside>
  <div class="ad-main">
    <div id="ad-filterbar"></div>
    <div id="ad-body"><div class="card">Loading…</div></div>
  </div>
  </div>`;
  $("#ad-lock").addEventListener("click", async () => { adminUnlocked = false; try { await apiPost("/api/admin/lock", {}); } catch (e) {} renderAdmin(); });
  $$(".ad-menu button").forEach(b => b.addEventListener("click", () => {
    adminTab = b.dataset.t; adminScrollTo = "";
    adminSubTab = adDefaultSubTab(adminTab); adVendorDetail = ""; adVendorDetailTab = "overview";
    renderAdmin();
  }));
  // Country → Location → Service category filter bar (data tabs only).
  await renderAdFilters();
  const body = $("#ad-body");
  // Section heading in the landing-preview style — serif maroon title +
  // muted subtitle — so every tab reads as one design. Callers escape
  // values inside subHtml themselves.
  const adTitle = (title, subHtml) => `<h2 class="ad-page-title">${esc(title)}</h2>${subHtml ? `<p class="ad-page-sub">${subHtml}</p>` : ""}`;
  if (adminTab === "Overview"){
    const [d, ints, an] = await Promise.all([apiGet("/api/admin/overview" + adQuery()), apiGet("/api/admin/integrations"), apiGet("/api/admin/analytics" + adQuery())]);
    if (!d.ok){ body.innerHTML = `<div class="empty">Could not load the overview: ${esc(d.error || "please unlock again.")}</div>`; return; }
    const t = d.totals || {};
    const bd = d.breakdown || { byCountry: [], byCity: [], byCategory: [] };
    const earn = d.earnings || {};
    const g = d.growth || {};
    /* Platform Overview in the landing-page preview's look: serif title,
       4 stat cards with real month-over-month deltas, then Recent Events
       + Integrations + Top Locations in two columns. Every number is live
       from the API — the preview's 12,480 / 3,914 / 486 / 1.84M are mockup
       numbers and are never shown here. */
    // Real delta line: "▲ 8.2% this month" when a previous month exists,
    // otherwise the honest "▲ N new this month". Never an invented %.
    const delta = (m) => {
      if (!m) return `<span class="ad-sub">No data yet.</span>`;
      const th = m.thisMonth || 0, la = m.lastMonth || 0;
      if (la > 0) {
        const pct = (th - la) / la * 100;
        if (pct > 0) return `<span class="up">▲ ${pct.toFixed(1)}% this month</span>`;
        if (pct < 0) return `<span class="down">▼ ${Math.abs(pct).toFixed(1)}% this month</span>`;
        return `<span class="ad-sub">No change this month</span>`;
      }
      return th > 0 ? `<span class="up">▲ ${th} new this month</span>` : `<span class="ad-sub">No new this month</span>`;
    };
    // Event status from the first function date (the wizard stores ISO
    // dates from a date input): no date → Draft; past → Ended; within the
    // next 7 days → Live; further ahead → Planned.
    const evStatus = (dateText) => {
      if (!dateText) return ["ad-pill-t", "Draft"];
      const dt = new Date(dateText + "T00:00:00");
      if (isNaN(dt)) return ["ad-pill-t", "Draft"];
      const today = new Date(); today.setHours(0, 0, 0, 0);
      if (dt < today) return ["ad-pill-r", "Ended"];
      if (dt - today <= 7 * 86400000) return ["ad-pill-g", "Live"];
      return ["ad-pill-p", "Planned"];
    };
    const prettyKey = (k) => String(k || "").split("_").map((w) => w ? w[0].toUpperCase() + w.slice(1) : w).join(" ");
    const intRows = ints.ok ? (ints.integrations || []) : [];
    // Overview chips: ALWAYS show all 8 real integrations (no "Cards" —
    // payments are cash-only; there is no Cards integration), each with
    // its honest state: Connected / Saved / Paused / Not set up.
    const AD_INT_OVERVIEW = [
      { key: "google_maps", name: "Google Maps", wired: true, fields: ["apiKey"] },
      { key: "firebase", name: "Firebase", wired: true, fields: ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"] },
      { key: "google_signin", name: "Google Sign-in", wired: true, fields: ["clientId"] },
      { key: "sms", name: "SMS provider", wired: false, fields: ["provider", "apiKey"] },
      { key: "jazzcash", name: "JazzCash", wired: false, fields: ["walletName", "walletNumber"] },
      { key: "easypaisa", name: "EasyPaisa", wired: false, fields: ["walletName", "walletNumber"] },
      { key: "push", name: "Push notifications", wired: false, fields: ["vapidKey"] },
      { key: "email", name: "Email (SMTP)", wired: false, fields: ["host", "port", "user", "password"] },
    ];
    const intChip = (def) => {
      const it = intRows.find((x) => x.key === def.key) || {};
      let cfg = {};
      try { cfg = typeof it.config === "object" ? (it.config || {}) : JSON.parse(it.config || "{}"); } catch (e) { cfg = { _plain: String(it.config || "") }; }
      const getVal = (f) => cfg[f] || (def.fields.length === 1 ? (cfg._plain || "") : "");
      const hasRequired = def.fields.some((f) => getVal(f));
      let cls = "", label = "Not set up";
      if (it.status === "paused"){ cls = "paused"; label = "Paused"; }
      else if (!hasRequired || it.status === "off"){ cls = "off"; label = "Not set up"; }
      else if (def.wired){ cls = "ok"; label = "Connected"; }
      else { cls = "saved"; label = "Saved"; }
      return `<span class="ad-chip ${cls}"><i class="dot ${cls}"></i>${esc(def.name)} &middot; ${label}</span>`;
    };
    const intChipsHTML = `<div class="ad-chips">${AD_INT_OVERVIEW.map(intChip).join("")}</div><p class="muted small" style="margin:10px 0 0">Green = connected &middot; Gold = saved &middot; Grey = not set up yet.</p>`;
    const topCities = (bd.byCity || []).slice(0, 4);
    const recent = (d.eventRows || []).slice(0, 5);
    /* Charts + the ONE breakdown table with its By country / By city /
       By service switcher stay below the preview section, as before. */
    const bdTable = (key, head, rows) => `<div class="ad-bd" data-bd="${key}" ${key === "country" ? "" : "hidden"}>${rows ? `<div class="table-wrap"><table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${rows}</table></div>` : `<p class="muted">No data in this scope yet.</p>`}</div>`;
    /* v16: New vendors panel — the latest real vendor sign-ups, with a
       quick Verify action on each pending one. */
    const newVendors = d.newVendors || [];
    const newVendorsHTML = `<div class="ad-panel"><div class="ad-panel-head"><h5>New vendors</h5><button class="btn ghost small-btn" id="ad-all-providers" type="button">View all providers ›</button></div>
      ${newVendors.length ? `<table><tr><th>Vendor</th><th>Service</th><th>City</th><th>Plan</th><th>Joined</th><th>Status</th><th></th></tr>${newVendors.map((v) => `<tr><td><b>${esc(v.name)}</b></td><td>${esc(v.category || "")}</td><td>${esc(v.city || "")}</td><td>${esc(v.plan || "—")}</td><td>${esc(v.created_at ? fmtDate(v.created_at) : "")}</td><td>${v.verified ? '<span class="ad-pill ad-pill-g">Verified</span>' : '<span class="ad-pill ad-pill-t">Pending</span>'}</td><td>${v.verified ? "" : `<button class="btn ghost small-btn" type="button" onclick="verifyVendor('${esc(v.id)}',true)">Verify</button>`}</td></tr>`).join("")}</table>` : `<p class="muted">No new vendor sign-ups yet.</p>`}
    </div>`;
    const monthly = (an && an.ok ? an.monthly : []) || [];
    /* v16: the Overview is two tabs — Summary (stats, recent events,
       integrations, top locations, new vendors) and Charts & breakdown
       (real monthly charts + the breakdown tables). No long scroll. */
    const summaryHTML = `<div class="ad-stat4">
      <div class="ad-stat"><span>Total Users</span><b>${esc(String(t.users ?? 0))}</b>${delta(g.users)}</div>
      <div class="ad-stat"><span>Events Created</span><b>${esc(String(t.events ?? 0))}</b>${delta(g.events)}</div>
      <div class="ad-stat"><span>Providers</span><b>${esc(String(t.vendors ?? 0))}</b>${(g.providers && g.providers.thisMonth > 0) ? `<span class="up">▲ ${g.providers.thisMonth} joined this month</span>` : `<span class="ad-sub">No new providers this month</span>`}</div>
      <div class="ad-stat"><span>Revenue (PKR)</span><b>${esc(money(earn.total || 0, user.country))}</b><span class="ad-sub">${esc(money(earn.subscriptions || 0, user.country))} subscriptions · ${esc(money(earn.adSpend || 0, user.country))} ad spend</span></div>
    </div>
    <p class="ad-rule-note">Earnings come only from subscriptions and campaigns — no commission on gifts, bookings or anything else; all payments happen in cash, outside the app.</p>
    <div class="ad-dash-cols">
      <div class="ad-panel"><div class="ad-panel-head"><h5>Recent Events</h5><button class="btn ghost small-btn" id="ad-all-events" type="button">View all events ›</button></div>
        ${`<table><tr><th>Event</th><th>Type</th><th>City</th><th>Status</th></tr>${recent.length ? recent.map((r) => { const st = evStatus(r.dateText); return `<tr><td><b>${esc(r.title)}</b></td><td>${esc(r.functions || r.eventType || "")}</td><td>${esc(r.city || "")}</td><td><span class="ad-pill ${st[0]}">${st[1]}</span></td></tr>`; }).join("") : `<tr><td colspan="4" class="muted">No events in ${esc(adScopeLabel())} yet.</td></tr>`}</table>`}
      </div>
      <div class="ad-side-col">
        <div class="ad-panel"><div class="ad-panel-head"><h5>Integrations</h5><button class="btn ghost small-btn" id="ad-go-int" type="button">Manage ›</button></div>
          ${intChipsHTML}
          <p class="muted small" style="margin:10px 0 0">Payments are cash only — JazzCash · EasyPaisa · Bank transfer. No payment gateway is connected.</p>
        </div>
        <div class="ad-panel"><h5>Top Locations</h5>
          ${topCities.length ? `<ul class="ad-loc-list">${topCities.map((c) => `<li><span>${esc(c.city)} — users &amp; providers</span><b>${esc(String((c.users || 0) + (c.vendors || 0)))}</b></li>`).join("")}</ul>` : `<p class="muted">No locations yet.</p>`}
        </div>
      </div>
    </div>
    ${newVendorsHTML}
    <div class="ad-charts">${adHBarChart("Users by city", d.usersByCity)}${adHBarChart("Events by type", d.eventsByType)}</div>`;
    const chartsHTML = `<div class="ad-charts">${adLineChartSVG("Events per month", monthly.map((m) => ({ label: m.label, value: m.events })), { note: "Events created each month — real data, last 12 months." })}${adLineChartSVG("New users per month", monthly.map((m) => ({ label: m.label, value: m.users })))}</div>
    <div class="ad-charts">${adBarChartSVG("Subscription revenue at signup (PKR)", monthly.map((m) => ({ label: m.label, value: m.subscriptionRevenue })), { note: "Monthly price, or the yearly price for yearly billing, counted in the signup month." })}${adHBarChart("Vendors by category", (an && an.ok ? an.vendorsByCategory : []) || [])}</div>
    <div class="card ad-breakdown"><div class="ad-bd-head"><h3 style="margin:0">Business breakdown — ${esc(adScopeLabel())}</h3><div class="tabs ad-bd-tabs" id="ad-bd-tabs">${[["country", "By country"], ["city", "By city"], ["service", "By service"]].map(([k, l]) => `<button type="button" data-bd="${k}" class="${k === "country" ? "on" : ""}">${l}</button>`).join("")}</div></div>
      ${bdTable("country", ["Country", "Users", "Events", "Providers", "Subscriptions", "Ad spend", "Total"], bd.byCountry.map((r) => `<tr><td><b>${esc(r.country)}</b></td><td>${r.users}</td><td>${r.events}</td><td>${r.vendors}</td><td>${money(r.subscriptions, user.country)}</td><td>${money(r.adSpend, user.country)}</td><td><b>${money(r.total, user.country)}</b></td></tr>`).join(""))}
      ${bdTable("city", ["City", "Country", "Users", "Events", "Providers", "Subscriptions", "Ad spend", "Total"], bd.byCity.map((r) => `<tr><td><b>${esc(r.city)}</b></td><td>${esc(r.country)}</td><td>${r.users}</td><td>${r.events}</td><td>${r.vendors}</td><td>${money(r.subscriptions, user.country)}</td><td>${money(r.adSpend, user.country)}</td><td><b>${money(r.total, user.country)}</b></td></tr>`).join(""))}
      ${bdTable("service", ["Service", "Providers", "Campaigns", "Subscriptions", "Ad spend", "Total"], bd.byCategory.map((r) => `<tr><td><b>${esc(r.category)}</b></td><td>${r.vendors}</td><td>${r.campaigns}</td><td>${money(r.subscriptions, user.country)}</td><td>${money(r.adSpend, user.country)}</td><td><b>${money(r.total, user.country)}</b></td></tr>`).join(""))}
    </div>`;
    body.innerHTML = adTitle("Platform Overview", `Latest data · All services, prices, users and events across GetTogether`) + adSubTabs([["summary", "Summary"], ["charts", "Charts & breakdown"]], adminSubTab) + (adminSubTab === "charts" ? chartsHTML : summaryHTML);
    wireAdSubTabs();
    const allProv = $("#ad-all-providers");
    if (allProv) allProv.addEventListener("click", () => { adminTab = "Providers"; adminSubTab = "list"; renderAdmin(); });
    $$("#ad-bd-tabs button").forEach(b => b.addEventListener("click", () => {
      $$("#ad-bd-tabs button").forEach(x => x.classList.toggle("on", x === b));
      $$(".ad-bd").forEach(x => { x.hidden = x.dataset.bd !== b.dataset.bd; });
    }));
    const allEv = $("#ad-all-events");
    if (allEv) allEv.addEventListener("click", () => { adminTab = "Events"; renderAdmin(); });
    const goInt = $("#ad-go-int");
    if (goInt) goInt.addEventListener("click", () => { adminTab = "Integrations"; renderAdmin(); });
  }
  if (adminTab === "Events"){
    const st = adList.events;
    const d = await apiGet("/api/admin/events" + adQuery({ q: st.q, page: st.page, per: st.per, from: st.from, to: st.to }));
    const rows = d.ok ? (d.events || []) : [];
    body.innerHTML = adTitle("Events", `Every event in <b>${esc(adScopeLabel())}</b> — newest first. Search by title, type or city.`)
      + adSearchRow("events", "Search events by title, type or city…")
      + adDateRangeRow("events")
      + (rows.length ? `<div class="card"><div class="table-wrap"><table><tr><th>Title</th><th>Type</th><th>Religion</th><th>Country</th><th>City</th><th>Date</th><th>Venue</th><th>Guests</th><th>Waiting</th><th>Owner</th></tr>${rows.map(r => `<tr><td><b>${esc(r.title)}</b></td><td>${esc(r.event_type || "")}</td><td>${esc(r.religion || "")}</td><td>${esc(r.country || "")}</td><td>${esc(r.city || "")}</td><td>${esc(fmtDate(r.dateText) || "")}</td><td>${esc(r.venue || "")}</td><td>${esc(String(r.guestsTotal ?? ""))}</td><td>${esc(String(r.guestsWaiting ?? ""))}</td><td>${esc(r.ownerName || "")}</td></tr>`).join("")}</table></div></div>` : adEmpty("events"))
      + adPager(d.total || 0, d.page || st.page, d.per || st.per, d.pages || 1, "events");
    wireAdSearch("events"); wireAdPager("events"); wireAdDateRange("events");
  }
  if (adminTab === "Calendar"){
    const d = await apiGet("/api/admin/overview" + adQuery());
    const rows = d.ok ? (d.eventRows || []) : [];
    const byDate = {};
    rows.forEach(r => { const k = r.dateText || "No date"; (byDate[k] = byDate[k] || []).push(r); });
    body.innerHTML = adTitle("Calendar", `Events in <b>${esc(adScopeLabel())}</b>, grouped by date.`) + (Object.keys(byDate).length ? Object.keys(byDate).sort().map(k => `<div class="card"><b>${esc(k === "No date" ? k : (fmtDate(k) || k))}</b>${byDate[k].map(r => `<div class="event-row"><div style="flex:1"><div class="t">${esc(r.title)}</div><span class="muted small">${esc(r.venue || "")} · ${esc(r.city || "")}</span></div></div>`).join("")}</div>`).join("") : adEmpty("events on the calendar"));
  }
  if (adminTab === "Events Map"){
    const d = await apiGet("/api/admin/overview" + adQuery());
    const rows = d.ok ? (d.eventRows || []) : [];
    /* v14: no pin panel here either — the old one used the same broken
       modulo formula as the vendors map and piled every event into one
       corner. The container stays empty so tryLiveMap fills it with the
       live map when a key is saved, or its honest notice when not. */
    body.innerHTML = adTitle("Events Map", `Where events are happening in <b>${esc(adScopeLabel())}</b>.`) + `<div id="ad-events-map"></div>
    ${rows.length ? `<div class="card">${rows.map(r => `<div class="kv"><span>${esc(r.title)}</span><b>${esc(r.city || "")} · ${esc(fmtDate(r.dateText) || "")}</b></div>`).join("")}</div>` : adEmpty("events on the map")}`;
    /* Live map when a Maps key is saved — otherwise the honest notice. */
    tryLiveMap($("#ad-events-map"), rows.map(r => { const co = (r.lat && r.lng) ? [r.lat, r.lng] : (CITY_COORDS[r.city] || [24.86, 67.01]); return { lat: co[0], lng: co[1], title: r.title, sub: (r.city || "") + " · " + (fmtDate(r.dateText) || "") }; }));
  }
  if (adminTab === "Users"){
    const st = adList.users;
    const d = await apiGet("/api/admin/users" + adQuery({ q: st.q, page: st.page, per: st.per, from: st.from, to: st.to }));
    const users = d.ok ? d.users : [];
    body.innerHTML = adTitle("Users", `Every account in <b>${esc(adScopeLabel())}</b> — newest first. Search by name, email or phone.`)
      + adSearchRow("users", "Search users by name, email or phone…")
      + adDateRangeRow("users")
      + `<div id="ad-user-reset-note"></div>`
      + (users.length ? `<div class="card"><div class="table-wrap"><table><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Country</th><th>City</th><th></th></tr>${users.map(u => `<tr><td>${esc(u.name || "")}</td><td>${esc(u.email || "")}</td><td>${esc(u.phone || "")}</td><td>${esc(u.role || "")}</td><td>${esc(u.country || "")}</td><td>${esc(u.city || "")}</td><td style="white-space:nowrap"><select onchange="setUserRole('${esc(u.id)}',this.value)"><option value="host" ${u.role === "host" ? "selected" : ""}>host</option><option value="guest" ${u.role === "guest" ? "selected" : ""}>guest</option><option value="provider" ${u.role === "provider" ? "selected" : ""}>provider</option></select> <button class="btn ghost small-btn" type="button" onclick="resetUserPassword('${esc(u.id)}','${esc((u.name || u.email || "").replace(/'/g, ""))}')">Send sign-in code</button> <a class="btn ghost small-btn" href="/app#/payments/${esc(u.id)}">Payments</a></td></tr>`).join("")}</table></div></div>` : adEmpty("users"))
      + adPager(d.total || 0, d.page || st.page, d.per || st.per, d.pages || 1, "users");
    wireAdSearch("users"); wireAdPager("users"); wireAdDateRange("users");
  }
  if (adminTab === "Providers"){
    const st = adList.providers;
    /* v16: Vendor detail tab — full details for one provider. */
    if (adminSubTab === "detail" && adVendorDetail){
      const dv = await apiGet("/api/admin/providers/" + encodeURIComponent(adVendorDetail));
      body.innerHTML = adTitle("Vendor detail", `Full details for one provider — everything on file.`)
        + adSubTabs([["list", "Providers"], ["detail", "Vendor detail"]], adminSubTab)
        + (dv.ok && dv.vendor ? adVendorDetailHTML(dv.vendor) : `<div class="empty">${esc((dv && dv.error) || "Vendor not found.")}</div><div class="btn-row"><button class="btn ghost" id="ad-back-providers" type="button">‹ Back to providers</button></div>`);
      wireAdSubTabs();
      wireAdVendorDetail(dv.ok ? dv.vendor : null);
      const back = $("#ad-back-providers");
      if (back) back.addEventListener("click", () => { adVendorDetail = ""; adminSubTab = "list"; renderAdmin(); });
      return;
    }
    const d = await apiGet("/api/admin/providers" + adQuery({ q: st.q, page: st.page, per: st.per, verified: st.verified, plan: st.plan, from: st.from, to: st.to }));
    const vendors = d.ok ? (d.providers || []) : [];
    body.innerHTML = adTitle("Providers", `Every provider in <b>${esc(adScopeLabel())}</b> — directory listings and real vendor profiles, together. Search by name, service or city.`)
      + adSubTabs([["list", "Providers"], ["detail", "Vendor detail"]], adminSubTab)
      + adSearchRow("providers", "Search providers by name, service or city…")
      + adProviderFilters()
      + (vendors.length ? `<div class="card"><div class="table-wrap"><table><tr><th>Name</th><th>Service</th><th>City</th><th>Area</th><th>Source</th><th>Plan</th><th>Status</th><th></th></tr>${vendors.map(v => `<tr><td><b>${esc(v.name)}</b></td><td>${esc(v.category || "")}</td><td>${esc(v.city || "")}</td><td>${esc(v.area || "")}</td><td>${esc(v.source || "")}</td><td>${esc(v.plan || "—")}</td><td>${v.verified ? '<span class="ad-pill ad-pill-g">Verified</span>' : '<span class="ad-pill ad-pill-t">Pending</span>'}</td><td style="white-space:nowrap"><button class="btn small-btn" type="button" onclick="openVendorDetail('${esc(v.id)}')">Details</button> <button class="btn ghost small-btn" onclick="verifyVendor('${esc(v.id)}',${!v.verified})">${v.verified ? "Unverify" : "Verify"}</button> <button class="btn ghost small-btn" onclick="go('#/vendors/${esc(v.id)}')">View</button>${v.source === "profile" ? ` <a class="btn ghost small-btn" href="/app#/payments/${esc(String(v.id).replace(/^u-/, ""))}">Payments</a>` : ""}</td></tr>`).join("")}</table></div></div>` : adEmpty("providers"))
      + adPager(d.total || 0, d.page || st.page, d.per || st.per, d.pages || 1, "providers");
    wireAdSubTabs(); wireAdSearch("providers"); wireAdPager("providers"); wireAdProviderFilters();
  }
  if (adminTab === "Packages"){
    const d = await apiGet("/api/admin/plan-config");
    const plans = d.ok ? d.plans : [];
    body.innerHTML = adTitle("Packages", "Vendor subscription plans — prices and limits.") + (plans.length ? `<div class="card"><div class="table-wrap"><table><tr><th>Plan</th><th>Monthly</th><th>Yearly</th><th>Services</th><th>Jobs</th><th></th></tr>${plans.map(p => `<tr data-plan="${esc(p.plan)}"><td><b>${esc(p.plan)}</b></td><td><input class="plan-in" data-f="monthly" type="number" value="${esc(p.monthly)}"></td><td><input class="plan-in" data-f="yearly" type="number" value="${esc(p.yearly)}"></td><td><input class="plan-in" data-f="serviceLimit" type="number" value="${esc(p.serviceLimit)}"></td><td><input class="plan-in" data-f="jobLimit" type="number" value="${esc(p.jobLimit)}"></td><td><button class="btn small-btn plan-save" type="button" data-plan="${esc(p.plan)}">Save</button></td></tr>`).join("")}</table></div></div><p class="muted small">Defaults when nothing is saved: Basic is free (2 services, 5 jobs) · Pro PKR 1,499/month (5 services, 25 jobs) · Premium PKR 2,999/month (8 services, unlimited jobs).</p>` : `<div class="empty">No plan configuration returned. Defaults: Basic (free, 2 services, 5 jobs), Pro (PKR 1,499/month, 5 services, 25 jobs), Premium (PKR 2,999/month, 8 services, unlimited jobs).</div>`);
    $$(".plan-save").forEach(b => b.addEventListener("click", async () => {
      const tr = b.closest("tr");
      const get = f => +((tr.querySelector(`[data-f="${f}"]`) || {}).value || 0);
      const r = await apiPut("/api/admin/plan-config", { plan: b.dataset.plan, monthly: get("monthly"), yearly: get("yearly"), serviceLimit: get("serviceLimit"), jobLimit: get("jobLimit") });
      toast(r.ok ? "Plan saved." : (r.error || "Could not save the plan."));
    }));
  }
  if (adminTab === "Integrations"){
    /* Every integration with its real status and its own fields. Wired
       integrations are actually used by the app when configured (Maps key
       loads the live map, Firebase config enables Firebase Auth, the
       Google Client ID enables "Continue with Google"). Unwired ones are
       saved for later and say so honestly — no fake "connected" states. */
    const INT_DEFS = [
      { key: "google_maps", name: "Google Maps", desc: "Live maps on the Find vendors, vendor profile and Events Map pages. Paste your Google Maps JavaScript API key (from Google Cloud, under adinaabidkhan@gmail.com).", wired: true, fields: [{ f: "apiKey", label: "Maps API key", type: "text", ph: "AIza…" }], test: "map" },
      { key: "firebase", name: "Firebase", desc: "Firebase Auth for real Google sign-in and real phone OTP. Paste the web config from your Firebase project — the project belongs to Adina's Google account (adinaabidkhan@gmail.com). The app's data stays in its own database; Firebase is for sign-in only.", wired: true, fields: [{ f: "apiKey", label: "apiKey", type: "text", ph: "AIza…" }, { f: "authDomain", label: "authDomain", type: "text", ph: "your-project.firebaseapp.com" }, { f: "projectId", label: "projectId", type: "text", ph: "your-project" }, { f: "storageBucket", label: "storageBucket", type: "text", ph: "your-project.appspot.com" }, { f: "messagingSenderId", label: "messagingSenderId", type: "text" }, { f: "appId", label: "appId", type: "text", ph: "1:…:web:…" }] },
      { key: "google_signin", name: "Google Sign-in (OAuth Client ID)", desc: "The Google Identity Services Client ID — created in Google Cloud under adinaabidkhan@gmail.com. Without it the Google button shows a not-connected notice and email sign-in still works.", wired: true, fields: [{ f: "clientId", label: "OAuth Client ID", type: "text", ph: "…apps.googleusercontent.com" }] },
      { key: "sms", name: "SMS provider", desc: "Real SMS codes for phone verification. Saved here; the app does not use it yet — phone verification currently accepts any 6 digits.", wired: false, fields: [{ f: "provider", label: "Provider", type: "text", ph: "e.g. Twilio" }, { f: "apiKey", label: "API key", type: "text" }] },
      { key: "jazzcash", name: "JazzCash", desc: "JazzCash wallet details shown to guests so they know where to pay in cash. Saved here; payments stay cash-only — no in-app payment.", wired: false, fields: [{ f: "walletName", label: "Wallet name", type: "text", ph: "JazzCash" }, { f: "walletNumber", label: "Wallet number", type: "text" }] },
      { key: "easypaisa", name: "EasyPaisa", desc: "EasyPaisa wallet details shown to guests so they know where to pay in cash. Saved here; payments stay cash-only — no in-app payment.", wired: false, fields: [{ f: "walletName", label: "Wallet name", type: "text", ph: "EasyPaisa" }, { f: "walletNumber", label: "Wallet number", type: "text" }] },
      { key: "push", name: "Push notifications", desc: "VAPID key for browser push notifications. Saved here; the app does not send push yet.", wired: false, fields: [{ f: "vapidKey", label: "VAPID key", type: "text" }] },
      { key: "email", name: "Email (SMTP)", desc: "SMTP settings for notification emails. Saved here; the app does not send email yet.", wired: false, fields: [{ f: "host", label: "SMTP host", type: "text", ph: "smtp.example.com" }, { f: "port", label: "Port", type: "text", ph: "587" }, { f: "user", label: "Username", type: "text" }, { f: "password", label: "Password", type: "password" }] },
      { key: "media_library", name: "Media library", desc: "Existing media integration.", wired: false, fields: [{ f: "apiKey", label: "API key", type: "text" }] },
    ];
    const d = await apiGet("/api/admin/integrations");
    const ints = d.ok ? d.integrations : [];
    const parseCfg = (raw) => {
      if (!raw) return {};
      if (typeof raw === "object") return raw;
      try { return JSON.parse(raw); } catch (e) { return { _plain: String(raw) }; }
    };
    body.innerHTML = adTitle("Integrations", "Configure the services the app actually uses. Payments are cash-only — no payment gateway is connected and no money is taken inside the app.") + INT_DEFS.map((def) => {
      const it = ints.find(x => x.key === def.key) || {};
      const cfg = parseCfg(it.config);
      const getVal = (f) => cfg[f] || (def.fields.length === 1 ? (cfg._plain || "") : "");
      const hasRequired = def.fields.some((fd) => getVal(fd.f));
      const status = it.status === "paused" ? "Paused" : (!hasRequired || it.status === "off") ? "Not connected" : (def.wired ? "Connected" : "Saved — the app does not use this yet");
      return `<div class="card"><b>${esc(def.name)}</b> <span class="pill ${status === "Connected" ? "gold" : ""}">${esc(status)}</span>
      <p class="muted small">${esc(def.desc)}</p>
      <form class="int-form" data-key="${esc(def.key)}">
      <label>Status</label><select name="status"><option value="active" ${it.status === "active" ? "selected" : ""}>active</option><option value="paused" ${it.status === "paused" ? "selected" : ""}>paused</option><option value="off" ${it.status !== "active" && it.status !== "paused" ? "selected" : ""}>off</option></select>
      ${def.fields.map((fd) => `<label>${esc(fd.label)}</label><input name="${esc(fd.f)}" type="${fd.type || "text"}" value="${esc(getVal(fd.f))}" placeholder="${esc(fd.ph || "")}" autocomplete="off">`).join("")}
      <div class="btn-row"><button class="btn" type="submit">Save</button>${def.test === "map" ? `<button class="btn ghost" type="button" data-test-map="1">Test map</button>` : ""}</div></form></div>`;
    }).join("");
    $$(".int-form").forEach(f => f.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(f);
      const def = INT_DEFS.find(x => x.key === f.dataset.key);
      const vals = {};
      (def.fields || []).forEach((fl) => { const v = String(fd.get(fl.f) || "").trim(); if (v) vals[fl.f] = v; });
      /* Single-field integrations are stored as a plain string (the key
         itself); multi-field ones as a JSON object. */
      const config = (def.fields || []).length === 1 ? (vals[def.fields[0].f] || "") : vals;
      const r = await apiPut("/api/admin/integrations", { key: f.dataset.key, status: fd.get("status"), config });
      if (r.ok){ pubInts = null; toast("Integration saved."); renderAdmin(); }
      else toast(r.error || "Could not save.");
    }));
    $$("[data-test-map]").forEach(b => b.addEventListener("click", async () => {
      const maps = await ensureGoogleMaps();
      toast(maps ? "Google Maps loaded — the live map works." : "The Maps key is missing or did not load. Check the key in this tab.");
    }));
  }
  if (adminTab === "Subscriptions"){
    const st = adList.subs;
    const d = await apiGet("/api/admin/subscriptions" + adQuery({ q: st.q, page: st.page, per: st.per, plan: st.plan, from: st.from, to: st.to }));
    const subs = d.ok ? (d.subscriptions || []) : [];
    body.innerHTML = adTitle("Subscriptions", `Vendor subscriptions in <b>${esc(adScopeLabel())}</b> — newest first, with the amount each plan pays.`)
      + adSearchRow("subs", "Search subscriptions by vendor or plan…")
      + adPlanFilterRow("subs") + adDateRangeRow("subs")
      + (subs.length ? `<div class="card"><h3 style="margin-top:0">Vendor subscriptions</h3><div class="table-wrap"><table><tr><th>Vendor</th><th>City</th><th>Service</th><th>Plan</th><th>Billing</th><th>Status</th><th>Amount</th><th>Since</th></tr>${subs.map(s => `<tr><td>${esc(s.vendor_name || s.vendor_id || "")}</td><td>${esc(s.city || "")}</td><td>${esc(s.category || "")}</td><td>${esc(s.plan || "")}</td><td>${esc(s.billing || "")}</td><td>${esc(s.status || "")}</td><td>${money(s.amount || 0, user.country)}</td><td>${esc(s.created_at ? fmtDate(s.created_at) : "")}</td></tr>`).join("")}</table></div></div>` : adEmpty("vendor subscriptions"))
      + adPager(d.total || 0, d.page || st.page, d.per || st.per, d.pages || 1, "subs");
    wireAdSearch("subs"); wireAdPager("subs"); wireAdPlanFilter("subs"); wireAdDateRange("subs");
  }
  if (adminTab === "Campaigns/Ads"){
    const st = adList.camps;
    const d = await apiGet("/api/admin/campaigns" + adQuery({ q: st.q, page: st.page, per: st.per, from: st.from, to: st.to }));
    const camps = d.ok ? (d.campaigns || []) : [];
    body.innerHTML = adTitle("Campaigns/Ads", `Ad campaigns in <b>${esc(adScopeLabel())}</b> — newest first. Search by headline, vendor or city.`)
      + adSearchRow("camps", "Search campaigns by headline, vendor or city…")
      + adDateRangeRow("camps")
      + (camps.length ? `<div class="card"><div class="table-wrap"><table><tr><th>Campaign</th><th>Vendor</th><th>Service</th><th>City</th><th>Status</th><th>Placement</th><th>Daily budget</th><th>Total budget</th><th>Radius</th><th>Views</th><th>Clicks</th><th>Messages</th><th>Leads</th></tr>${camps.map(c => `<tr><td><b>${esc(c.headline || "Untitled campaign")}</b></td><td>${esc(c.vendor_name || "")}</td><td>${esc(c.category || "")}</td><td>${esc(c.city || "")}</td><td>${esc(c.status || "")}</td><td>${esc(c.placement || "")}</td><td>${money(c.daily_budget || 0, user.country)}</td><td>${money(c.total_budget || 0, user.country)}</td><td>${esc(String(c.radius_km || ""))} km</td><td>${esc(String(c.views ?? 0))}</td><td>${esc(String(c.clicks ?? 0))}</td><td>${esc(String(c.messages ?? 0))}</td><td>${esc(String(c.leads ?? 0))}</td></tr>`).join("")}</table></div></div>` : adEmpty("ad campaigns"))
      + adPager(d.total || 0, d.page || st.page, d.per || st.per, d.pages || 1, "camps");
    wireAdSearch("camps"); wireAdPager("camps"); wireAdDateRange("camps");
  }
  if (adminTab === "Earnings"){
    const d = await apiGet("/api/admin/earnings" + adQuery());
    const e = d.ok ? (d.earnings || {}) : {};
    /* Compact earnings: three stat cards + ONE table with a By plan /
       By service / By city / By country switcher. Subscriptions +
       campaigns only — no commission, ever. */
    const tbl = (key, title, sub, head, rows) => `<div class="ad-bd" data-bd="${key}" ${key === "plan" ? "" : "hidden"}>${rows.length ? `<div class="card"><h3 style="margin-top:0">${esc(title)}</h3><p class="muted small">${esc(sub)}</p><div class="table-wrap"><table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${rows}</div></div>` : `<div class="empty">No ${esc(title.toLowerCase())} in ${esc(adScopeLabel())} yet.</div>`}</div>`;
    body.innerHTML = adTitle("Earnings", `Earnings in <b>${esc(adScopeLabel())}</b> — GetTogether earns only from vendor subscriptions and ad campaigns. There is no commission on gifts, bookings or any other payment — all payments happen in cash, outside the app.`)
    + `<div class="ad-stat4">
      ${[["Subscriptions", money(e.subscriptions || 0, user.country)], ["Campaign ad spend", money(e.adSpend || 0, user.country)], ["Total earnings", money(e.total || 0, user.country)]].map(([l, v]) => `<div class="ad-stat"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("")}</div>
    <div class="tabs ad-bd-tabs" id="ad-earn-tabs">${[["plan", "By plan"], ["service", "By service"], ["city", "By city"], ["country", "By country"]].map(([k, l]) => `<button type="button" data-bd="${k}" class="${k === "plan" ? "on" : ""}">${l}</button>`).join("")}</div>
    ${tbl("plan", "Earnings by plan", "Active subscriptions grouped by plan.", ["Plan", "Active", "Amount"], (e.byPlan || []).map((r) => `<tr><td><b>${esc(r.plan)}</b></td><td>${r.count}</td><td>${money(r.amount, user.country)}</td></tr>`).join(""))}
    ${tbl("service", "Earnings by service", "Subscriptions + ad spend grouped by service category.", ["Service", "Subscriptions", "Ad spend", "Total"], (e.byCategory || []).map((r) => `<tr><td><b>${esc(r.category)}</b></td><td>${money(r.subscriptions, user.country)}</td><td>${money(r.adSpend, user.country)}</td><td><b>${money(r.total, user.country)}</b></td></tr>`).join(""))}
    ${tbl("city", "Earnings by city", "Subscriptions + ad spend grouped by city.", ["City", "Subscriptions", "Ad spend", "Total"], (e.byCity || []).map((r) => `<tr><td><b>${esc(r.city)}</b></td><td>${money(r.subscriptions, user.country)}</td><td>${money(r.adSpend, user.country)}</td><td><b>${money(r.total, user.country)}</b></td></tr>`).join(""))}
    ${tbl("country", "Earnings by country", "Subscriptions + ad spend grouped by country.", ["Country", "Subscriptions", "Ad spend", "Total"], (e.byCountry || []).map((r) => `<tr><td><b>${esc(r.country)}</b></td><td>${money(r.subscriptions, user.country)}</td><td>${money(r.adSpend, user.country)}</td><td><b>${money(r.total, user.country)}</b></td></tr>`).join(""))}`;
    $$("#ad-earn-tabs button").forEach(b => b.addEventListener("click", () => {
      $$("#ad-earn-tabs button").forEach(x => x.classList.toggle("on", x === b));
      $$("#ad-body .ad-bd").forEach(x => { x.hidden = x.dataset.bd !== b.dataset.bd; });
    }));
  }
  if (adminTab === "Reports"){
    /* v16: downloadable reports — CSV download + print (the same
       pattern as the campaign report). PDF/Excel are NOT offered as
       native downloads: the CSV opens in Excel, and Print saves as
       PDF from the browser. The preview shows the first 25 rows; the
       CSV has them all. Scope filters (country/city/category) apply. */
    const types = [["vendors", "Vendors"], ["events", "Events"], ["users", "Users"], ["earnings", "Earnings"], ["campaigns", "Campaigns"]];
    const type = types.some(([k]) => k === adminSubTab) ? adminSubTab : "vendors";
    let rows = [], head = "", csvRows = [], tableHead = [], tableRows = "", note = "";
    if (type === "vendors"){
      rows = await adFetchAll("/api/admin/providers", "providers");
      head = "name,service,city,area,source,plan,verified,email,phone,joined";
      csvRows = rows.map((r) => [r.name, r.category, r.city, r.area, r.source, r.plan || "", r.verified ? "Yes" : "No", r.email || "", r.phone || "", r.created_at ? fmtDate(r.created_at) : ""]);
      tableHead = ["Name", "Service", "City", "Source", "Plan", "Verified", "Email", "Phone", "Joined"];
      tableRows = rows.slice(0, 25).map((r) => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.category || "")}</td><td>${esc(r.city || "")}</td><td>${esc(r.source || "")}</td><td>${esc(r.plan || "—")}</td><td>${r.verified ? "Yes" : "No"}</td><td>${esc(r.email || "")}</td><td>${esc(r.phone || "")}</td><td>${esc(r.created_at ? fmtDate(r.created_at) : "")}</td></tr>`).join("");
    } else if (type === "events"){
      rows = await adFetchAll("/api/admin/events", "events");
      head = "title,type,religion,country,city,date,venue,guests,waiting,owner";
      csvRows = rows.map((r) => [r.title, r.event_type, r.religion, r.country, r.city, r.dateText || "", r.venue || "", r.guestsTotal ?? "", r.guestsWaiting ?? "", r.ownerName || ""]);
      tableHead = ["Title", "Type", "Country", "City", "Date", "Venue", "Guests", "Owner"];
      tableRows = rows.slice(0, 25).map((r) => `<tr><td><b>${esc(r.title)}</b></td><td>${esc(r.event_type || "")}</td><td>${esc(r.country || "")}</td><td>${esc(r.city || "")}</td><td>${esc(r.dateText ? fmtDate(r.dateText) : "")}</td><td>${esc(r.venue || "")}</td><td>${esc(String(r.guestsTotal ?? ""))}</td><td>${esc(r.ownerName || "")}</td></tr>`).join("");
    } else if (type === "users"){
      rows = await adFetchAll("/api/admin/users", "users");
      head = "name,email,phone,role,country,city,joined";
      csvRows = rows.map((u) => [u.name, u.email, u.phone, u.role, u.country, u.city, u.createdAt ? fmtDate(u.createdAt) : ""]);
      tableHead = ["Name", "Email", "Phone", "Role", "Country", "City", "Joined"];
      tableRows = rows.slice(0, 25).map((u) => `<tr><td>${esc(u.name || "")}</td><td>${esc(u.email || "")}</td><td>${esc(u.phone || "")}</td><td>${esc(u.role || "")}</td><td>${esc(u.country || "")}</td><td>${esc(u.city || "")}</td><td>${esc(u.createdAt ? fmtDate(u.createdAt) : "")}</td></tr>`).join("");
    } else if (type === "earnings"){
      const d = await apiGet("/api/admin/earnings" + adQuery());
      const e = d.ok ? (d.earnings || {}) : {};
      head = "group,name,subscriptions,ad_spend,total";
      csvRows = [
        ...((e.byPlan || []).map((r) => ["plan", r.plan, "", "", r.amount])),
        ...((e.byCategory || []).map((r) => ["service", r.category, r.subscriptions, r.adSpend, r.total])),
        ...((e.byCity || []).map((r) => ["city", r.city, r.subscriptions, r.adSpend, r.total])),
        ...((e.byCountry || []).map((r) => ["country", r.country, r.subscriptions, r.adSpend, r.total])),
      ];
      rows = csvRows;
      tableHead = ["Group", "Name", "Subscriptions", "Ad spend", "Total"];
      tableRows = csvRows.slice(0, 25).map((r) => `<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td><td>${esc(money(r[2] || 0, user.country))}</td><td>${esc(money(r[3] || 0, user.country))}</td><td><b>${esc(money(r[4] || 0, user.country))}</b></td></tr>`).join("");
      note = `Total earnings ${money(e.total || 0, user.country)} — ${money(e.subscriptions || 0, user.country)} subscriptions · ${money(e.adSpend || 0, user.country)} ad spend. Earnings come only from subscriptions and campaigns — no commission.`;
    } else if (type === "campaigns"){
      rows = await adFetchAll("/api/admin/campaigns", "campaigns");
      head = "headline,vendor,service,city,status,placement,daily_budget,total_budget,views,clicks,messages,leads";
      csvRows = rows.map((c) => [c.headline, c.vendor_name, c.category, c.city, c.status, c.placement, c.daily_budget, c.total_budget, c.views ?? 0, c.clicks ?? 0, c.messages ?? 0, c.leads ?? 0]);
      tableHead = ["Campaign", "Vendor", "Service", "City", "Status", "Views", "Clicks", "Messages", "Leads"];
      tableRows = rows.slice(0, 25).map((c) => `<tr><td><b>${esc(c.headline || "Untitled")}</b></td><td>${esc(c.vendor_name || "")}</td><td>${esc(c.category || "")}</td><td>${esc(c.city || "")}</td><td>${esc(c.status || "")}</td><td>${esc(String(c.views ?? 0))}</td><td>${esc(String(c.clicks ?? 0))}</td><td>${esc(String(c.messages ?? 0))}</td><td>${esc(String(c.leads ?? 0))}</td></tr>`).join("");
    }
    body.innerHTML = adTitle("Reports", `Downloadable reports in <b>${esc(adScopeLabel())}</b> — CSV download or print. The preview shows the first 25 rows; the CSV has them all.`)
      + adSubTabs(types, type)
      + `<div class="btn-row"><button class="btn" id="ad-rep-csv" type="button">Download report (CSV)</button><button class="btn ghost" onclick="window.print()" type="button">Print report (PDF)</button></div>
      <p class="muted small">${rows.length} rows · generated ${esc(new Date().toLocaleString("en-GB"))}${note ? ` · ${esc(note)}` : ""}</p>`
      + (rows.length ? `<div class="card ad-report"><div class="table-wrap"><table><tr>${tableHead.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${tableRows}</table></div></div>${rows.length > 25 ? `<p class="muted small">Showing 25 of ${rows.length} rows — the CSV has them all.</p>` : ""}` : adEmpty("rows in this report"));
    wireAdSubTabs();
    const csvBtn = $("#ad-rep-csv");
    if (csvBtn) csvBtn.addEventListener("click", () => adDownloadCSV(`gettogether-${type}-report.csv`, head, csvRows));
  }
  if (adminTab === "Analytics"){
    /* v16: dedicated analytics — key numbers + real charts, in tabs.
       Every number comes from /api/admin/analytics (live data); a
       month with no sign-ups shows 0. */
    const [d, an] = await Promise.all([apiGet("/api/admin/overview" + adQuery()), apiGet("/api/admin/analytics" + adQuery())]);
    if (!an.ok){ body.innerHTML = adTitle("Analytics", "") + `<div class="empty">Could not load analytics: ${esc(an.error || "please unlock again.")}</div>`; return; }
    const a = an;
    const t = a.totals || {};
    const monthly = a.monthly || [];
    const tabs = [["overview", "Overview"], ["audience", "Audience"], ["revenue", "Revenue"], ["campaigns", "Campaigns"]];
    const tab = tabs.some(([k]) => k === adminSubTab) ? adminSubTab : "overview";
    let content = "";
    if (tab === "overview"){
      content = `<div class="ad-stat4">
        <div class="ad-stat"><span>Total users</span><b>${esc(String(t.users ?? 0))}</b></div>
        <div class="ad-stat"><span>Total events</span><b>${esc(String(t.events ?? 0))}</b></div>
        <div class="ad-stat"><span>Total vendors</span><b>${esc(String(t.vendors ?? 0))}</b></div>
        <div class="ad-stat"><span>Total revenue (PKR)</span><b>${esc(money(t.revenue || 0, user.country))}</b></div>
      </div>
      <div class="ad-charts">${adLineChartSVG("Events per month", monthly.map((m) => ({ label: m.label, value: m.events })))}${adLineChartSVG("New users per month", monthly.map((m) => ({ label: m.label, value: m.users })))}</div>
      <div class="ad-charts">${adBarChartSVG("New vendors per month", monthly.map((m) => ({ label: m.label, value: m.vendors })))}${adHBarChart("Vendors by city", (a.vendorsByCity || []).map((r) => ({ label: r.city, value: r.n })))}</div>`;
    } else if (tab === "audience"){
      content = `<div class="ad-charts">${adHBarChart("Users by country", (a.usersByCountry || []).map((r) => ({ label: r.country, value: r.n })))}${adHBarChart("Vendors by category", (a.vendorsByCategory || []).map((r) => ({ label: r.category, value: r.n })))}</div>
      <div class="card"><h3 style="margin-top:0">Top locations</h3>${(a.topLocations || []).length ? `<div class="table-wrap"><table><tr><th>City</th><th>Users</th><th>Vendors</th><th>Events</th></tr>${a.topLocations.map((r) => `<tr><td><b>${esc(r.city)}</b></td><td>${r.users}</td><td>${r.vendors}</td><td>${r.events}</td></tr>`).join("")}</table></div>` : `<p class="muted">No locations yet.</p>`}</div>`;
    } else if (tab === "revenue"){
      const earn = (d.ok ? d.earnings : {}) || {};
      content = `<div class="ad-charts">${adBarChartSVG("Subscription revenue at signup (PKR)", monthly.map((m) => ({ label: m.label, value: m.subscriptionRevenue })))}${adDonutSVG("Subscription mix", (a.planMix || []).map((r) => ({ label: r.plan, value: r.count, extra: money(r.amount, user.country) })))}</div>
      <div class="card"><h3 style="margin-top:0">Earnings by plan</h3>${(a.planMix || []).length ? `<div class="table-wrap"><table><tr><th>Plan</th><th>Active</th><th>Amount</th></tr>${a.planMix.map((r) => `<tr><td><b>${esc(r.plan)}</b></td><td>${r.count}</td><td>${esc(money(r.amount, user.country))}</td></tr>`).join("")}</table></div>` : `<p class="muted">No subscriptions yet.</p>`}<p class="muted small">Total earnings ${esc(money(earn.total || 0, user.country))} — subscriptions ${esc(money(earn.subscriptions || 0, user.country))} · ad spend ${esc(money(earn.adSpend || 0, user.country))}. No commission on anything else.</p></div>`;
    } else if (tab === "campaigns"){
      const c = a.campaigns || { totals: {}, byCategory: [] };
      const ct = c.totals || {};
      content = `<div class="ad-stat4">
        <div class="ad-stat"><span>Campaigns</span><b>${esc(String(ct.total ?? 0))}</b><span class="ad-sub">${esc(String(ct.active ?? 0))} active</span></div>
        <div class="ad-stat"><span>Views</span><b>${esc(String(ct.views ?? 0))}</b></div>
        <div class="ad-stat"><span>Clicks</span><b>${esc(String(ct.clicks ?? 0))}</b></div>
        <div class="ad-stat"><span>Leads</span><b>${esc(String(ct.leads ?? 0))}</b><span class="ad-sub">${esc(String(ct.messages ?? 0))} messages</span></div>
      </div>
      <div class="ad-charts">${adHBarChart("Campaign views by service", (c.byCategory || []).map((r) => ({ label: r.category, value: r.views })))}${adHBarChart("Campaign leads by service", (c.byCategory || []).map((r) => ({ label: r.category, value: r.leads })))}</div>
      <div class="card"><h3 style="margin-top:0">Campaigns by service</h3>${(c.byCategory || []).length ? `<div class="table-wrap"><table><tr><th>Service</th><th>Campaigns</th><th>Views</th><th>Clicks</th><th>Messages</th><th>Leads</th></tr>${c.byCategory.map((r) => `<tr><td><b>${esc(r.category)}</b></td><td>${r.campaigns}</td><td>${r.views}</td><td>${r.clicks}</td><td>${r.messages}</td><td>${r.leads}</td></tr>`).join("")}</table></div>` : `<p class="muted">No campaigns yet.</p>`}</div>`;
    }
    body.innerHTML = adTitle("Analytics", `Real numbers from <b>${esc(adScopeLabel())}</b> — every chart is built from live data, nothing is sampled or invented.`)
      + adSubTabs(tabs, tab) + content;
    wireAdSubTabs();
  }
  if (adminTab === "Settings"){
    body.innerHTML = adTitle("Settings", "Dashboard access and session.") + `<div class="card"><h3 style="margin-top:0">Dashboard access</h3><p class="muted small">Change the Dashboard ID and password used to unlock this dashboard. Signed in as ${esc(user.email || "")}.</p><form id="ad-settings"><label for="set-id">Dashboard ID</label><input id="set-id" required placeholder="Your dashboard ID"><label for="set-pw">New password</label><input id="set-pw" type="password" required minlength="6" placeholder="At least 6 characters"><div class="btn-row"><button class="btn" type="submit">Save new ID and password</button></div><div id="set-err"></div></form></div>
    <div class="card"><h3 style="margin-top:0">Session</h3><p class="muted small">Lock the dashboard when you step away. You will need your Dashboard ID and password to unlock it again.</p><div class="btn-row"><button class="btn ghost" id="set-lock">Lock dashboard</button></div></div>`;
    $("#ad-settings").addEventListener("submit", async e => { e.preventDefault(); const adminId = $("#set-id").value.trim(), password = $("#set-pw").value; const r = await apiPut("/api/admin/credentials", { adminId, password }); if (r.ok){ toast("Dashboard ID and password updated."); $("#set-pw").value = ""; } else $("#set-err").innerHTML = `<div class="err">${esc(r.error || "Could not save.")}</div>`; });
    $("#set-lock").addEventListener("click", () => { adminUnlocked = false; renderAdmin(); });
  }
}
async function setUserRole(id, role){
  const d = await apiPut("/api/admin/users/" + encodeURIComponent(id) + "/role", { role });
  toast(d.ok ? "Role updated." : (d.error || "Could not update the role."));
}
/* v12: Super Admin resets a user's sign-in. Login is OTP-only now, so
   the server issues a real one-time 6-digit sign-in code and returns
   it ONCE — the admin copies it and shares it with the user outside
   the app. It works once and expires in 15 minutes. */
async function resetUserPassword(id, name){
  const note = document.getElementById("ad-user-reset-note");
  if (!confirm("Send a one-time sign-in code to " + (name || "this user") + "? They will be signed out everywhere. The code works once and expires in 15 minutes.")) return;
  const d = await apiPost("/api/admin/users/" + encodeURIComponent(id) + "/reset-password", {});
  if (!d.ok){ toast(d.error || "Could not create a sign-in code."); return; }
  if (note) note.innerHTML = `<div class="card"><h3 style="margin-top:0">One-time sign-in code for ${esc(name || "the user")}</h3><p class="small">Share this code with the user outside the app — it will not be shown again. They sign in with it on the login screen (email + code). It works once and expires in 15 minutes.</p><div class="kv"><span>Sign-in code</span><b><code id="ad-temp-pw">${esc(d.signInCode || "")}</code></b></div><div class="btn-row"><button class="btn" type="button" onclick="navigator.clipboard && navigator.clipboard.writeText(document.getElementById('ad-temp-pw').textContent); toast('Sign-in code copied.')">Copy code</button></div></div>`;
  toast("Sign-in code created — copy it and share it with the user.");
}
async function verifyVendor(id, verified){
  const d = await apiPut("/api/admin/verify-vendor", { vendorId: id, verified });
  toast(d.ok ? (verified ? "Vendor verified." : "Vendor unverified.") : (d.error || "Could not update."));
  renderAdmin();
}

/* ---------- boot ---------- */
async function boot(){
  /* Boot must never die before routing: if /api/auth/me fails, the old
     code rejected here, route() never ran and the splash stayed up
     forever — the app showed nothing. loadMe() now retries and never
     throws; this try/catch is the last safety net so the app always
     routes (to Home when signed in, to Login when not). */
  try { await loadMe(); } catch (e) { user = null; }
  const splash = $("#splash");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => { splash.classList.add("hide"); setTimeout(() => splash.remove(), 700); splashDone = true; route(); }, reduced ? 300 : 2000);
  // Route immediately underneath the splash so the first screen is ready when it fades.
  route();
}
document.addEventListener("DOMContentLoaded", boot);
