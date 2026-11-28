import * as cheerio from "cheerio";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
const UA = "Mozilla/5.0 (compatible; SightlineAuditBot/1.0)";

const reply = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body),
});

/* ---------- helpers ---------- */

async function timedFetch(url, opts = {}, ms = 7000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

// Basic SSRF guard: refuse localhost / private ranges. (Doesn't cover DNS rebinding; fine for a public audit tool.)
const PRIVATE = /^(localhost|.*\.(local|internal|localhost))$|^(127\.|10\.|0\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)|^\[/i;

function parseTarget(raw) {
  let v = String(raw || "").trim();
  if (!/^https?:\/\//i.test(v)) v = "https://" + v;
  const u = new URL(v);
  if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".") || PRIVATE.test(u.hostname)) {
    throw new Error("Unsupported URL");
  }
  return u;
}

const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

/* ---------- scraping ---------- */

async function scrape(u) {
  const res = await timedFetch(u.href, {
    redirect: "follow",
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9" },
  });
  const html = (await res.text()).slice(0, 1_500_000);
  const challenge = /just a moment|cf-chl|attention required|enable javascript and cookies|captcha|access denied/i.test(html.slice(0, 8000));
  if (!res.ok || html.length < 500 || (challenge && html.length < 60000)) {
    throw new Error(`Blocked or unreadable (HTTP ${res.status})`);
  }
  return { html, finalUrl: res.url };
}

function extract(html, finalUrl) {
  const $ = cheerio.load(html);
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const meta = (n) => clean($(`meta[name="${n}"]`).attr("content"));
  const og = (p) => clean($(`meta[property="${p}"]`).attr("content"));

  const jsonLd = $('script[type="application/ld+json"]').length;
  $("script, style, noscript, svg, iframe, template").remove();

  const imgs = $("img");
  const missingAlt = imgs.filter((_, e) => !clean($(e).attr("alt"))).length;
  const ctaEls = $("button, a[role=button], a[class*=btn], a[class*=button], a[class*=cta], input[type=submit]");
  const ctas = [
    ...new Set(ctaEls.map((_, e) => clean($(e).is("input") ? $(e).attr("value") : $(e).text())).get().filter((t) => t && t.length < 60)),
  ].slice(0, 15);

  const body = clean($("main").text() || $("body").text());
  const lower = body.toLowerCase();

  return {
    url: finalUrl,
    https: finalUrl.startsWith("https://"),
    lang: $("html").attr("lang") || "",
    title: clean($("title").first().text()),
    metaDescription: meta("description"),
    canonical: clean($('link[rel="canonical"]').attr("href")),
    viewport: !!meta("viewport"),
    robots: meta("robots"),
    openGraph: { title: og("og:title"), description: og("og:description"), image: !!og("og:image") },
    structuredDataBlocks: jsonLd,
    h1: $("h1").map((_, e) => clean($(e).text())).get().filter(Boolean).slice(0, 5),
    h2: $("h2").map((_, e) => clean($(e).text())).get().filter(Boolean).slice(0, 12),
    ctaTexts: ctas,
    forms: $("form").length,
    images: { total: imgs.length, missingAlt },
    links: { internal: $("a[href^='/']").length, total: $("a[href]").length },
    trustSignals: {
      mentionsTestimonialsOrReviews: /testimonial|trusted by|reviews?|rated|case stud|customers/.test(lower),
      privacyLink: $("a[href*='privacy']").length > 0,
      contactLink: $("a[href^='mailto:'], a[href^='tel:'], a[href*='contact']").length > 0,
    },
    wordCount: body ? body.split(" ").length : 0,
    bodyCopySample: body.slice(0, 3000),
  };
}

/* ---------- Gemini ---------- */

const finding = {
  type: "OBJECT",
  properties: { title: { type: "STRING" }, why: { type: "STRING" }, fix: { type: "STRING" } },
  required: ["title", "why", "fix"],
};
const list = { type: "ARRAY", items: finding };
const SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    categories: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          key: { type: "STRING", enum: ["messaging", "conversion", "technical"] },
          score: { type: "INTEGER" },
          verdict: { type: "STRING" },
        },
        required: ["key", "score", "verdict"],
      },
    },
    critical: list,
    quickWins: list,
    working: list,
  },
  required: ["summary", "categories", "critical", "quickWins", "working"],
};

const SYSTEM = `You are a Senior Conversion Rate Optimization (CRO) Strategist auditing a live website for a founder.
You receive JSON extracted from the real page. Base every finding on that data; quote the actual headline, CTA text or meta tag when relevant. Never invent facts that are not in the data.
Score three categories 0-100: "messaging" (Messaging & Copy Clarity), "conversion" (Conversion & CTA Architecture), "technical" (Technical SEO & Performance Basics). Be honest: most sites land between 45 and 85.
Return 2-4 "critical" (high impact), 3-5 "quickWins", and 2-4 "working" (genuine strengths). For each: a specific title, "why" (the business cost, 1-2 sentences) and "fix" (a concrete action, ideally with example copy). In "working" items, "fix" means what to keep doing or double down on.
"summary" is 2 sentences, direct, consultant tone. No fluff, no emojis. Return JSON only.`;

async function callGemini(data) {
  const res = await timedFetch(
    GEMINI_URL,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: JSON.stringify(data) }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
          responseSchema: SCHEMA,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    },
    18000
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const out = await res.json();
  const text = out?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty Gemini response");
  return JSON.parse(text);
}

/* ---------- report shaping & fallbacks ---------- */

const LABELS = { messaging: "Messaging & Copy Clarity", conversion: "Conversion & CTA Architecture", technical: "Technical SEO & Performance Basics" };
const WEIGHTS = { messaging: 0.35, conversion: 0.4, technical: 0.25 };

function normalize(r) {
  const cats = ["messaging", "conversion", "technical"].map((key) => {
    const c = (r.categories || []).find((x) => x.key === key) || {};
    return { key, label: LABELS[key], score: clamp(c.score ?? 60), verdict: c.verdict || "" };
  });
  const overall = clamp(cats.reduce((s, c) => s + c.score * WEIGHTS[c.key], 0));
  const cut = (a, n) => (Array.isArray(a) ? a.filter((f) => f?.title).slice(0, n) : []);
  return { overallScore: overall, summary: r.summary || "", categories: cats, critical: cut(r.critical, 4), quickWins: cut(r.quickWins, 5), working: cut(r.working, 4) };
}

// Rules-based report from real scraped data (used if Gemini is unavailable).
function heuristicReport(d) {
  const f = (title, why, fix) => ({ title, why, fix });
  const critical = [], quick = [], working = [];
  let m = 72, c = 70, t = 72;

  if (!d.h1.length) { critical.push(f("No H1 headline detected", "Visitors and search engines can't instantly tell what the page is about.", "Add one H1 that states who you help and the outcome you deliver.")); m -= 18; }
  else if (d.h1.length > 1) { quick.push(f(`Multiple H1 tags (${d.h1.length})`, "Competing headlines dilute your primary message and SEO focus.", "Keep one H1 and demote the others to H2.")); m -= 5; }
  else working.push(f(`Single, clear H1: "${d.h1[0].slice(0, 80)}"`, "A single headline gives the page a clear anchor.", "Make sure it names the audience and the outcome."));

  if (!d.ctaTexts.length) { critical.push(f("No clear call-to-action found", "Interested visitors have no obvious next step, so they leave.", "Add one primary CTA above the fold with a specific verb, e.g. \"Get your free quote\".")); c -= 22; }
  else if (d.ctaTexts.filter((x) => /^(submit|click here|learn more|read more)$/i.test(x)).length) { quick.push(f("Generic CTA labels", "Vague buttons like \"Learn more\" give no reason to click.", "Rewrite buttons to state the outcome, e.g. \"See pricing\" or \"Book a demo\".")); c -= 6; }
  else working.push(f(`Action-oriented CTAs (e.g. "${d.ctaTexts[0]}")`, "Specific buttons reduce hesitation.", "Keep one primary CTA style and repeat it down the page."));

  if (!d.metaDescription) { quick.push(f("Missing meta description", "Search results will show random page text, lowering click-through.", "Write a 140-160 character description with your main benefit and a nudge to click.")); t -= 8; }
  else working.push(f("Meta description present", "It controls your search snippet.", "Check it's under 160 characters and includes your key benefit."));

  if (!d.title || d.title.length < 20 || d.title.length > 65) { quick.push(f("Title tag length needs work", "Titles outside ~30-60 characters get truncated or underuse the keyword space.", "Rewrite as \"Primary keyword + benefit | Brand\" within 60 characters.")); t -= 5; }
  if (d.images.missingAlt > 0) { quick.push(f(`${d.images.missingAlt} of ${d.images.total} images lack alt text`, "Hurts accessibility and image search visibility.", "Add short, descriptive alt text to every meaningful image.")); t -= Math.min(10, d.images.missingAlt); }
  if (!d.viewport) { critical.push(f("No mobile viewport tag", "The page may render as a shrunken desktop site on phones.", "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.")); t -= 15; }
  if (!d.structuredDataBlocks) { quick.push(f("No structured data (JSON-LD)", "You're missing eligibility for rich results.", "Add Organization and, where relevant, Product or FAQ schema.")); t -= 4; }
  if (!d.trustSignals.mentionsTestimonialsOrReviews) { critical.push(f("No visible social proof", "Buyers look for evidence that others trusted you first.", "Add logos, a named testimonial or a result stat near your main CTA.")); c -= 10; m -= 4; }
  else working.push(f("Social proof language present", "Proof reduces perceived risk.", "Move your strongest proof closer to the primary CTA."));
  if (d.https) working.push(f("Served over HTTPS", "A baseline trust and ranking requirement.", "Keep redirects from http to https enforced."));

  return {
    summary: `Estimated from the live HTML of this page using rule-based checks. Re-run shortly for the full strategist-level review.`,
    categories: [
      { key: "messaging", score: m, verdict: "Based on headline structure and proof language." },
      { key: "conversion", score: c, verdict: "Based on CTA clarity and trust signals." },
      { key: "technical", score: t, verdict: "Based on meta tags, alt text, schema and mobile setup." },
    ],
    critical: critical.slice(0, 4), quickWins: quick.slice(0, 5), working: working.slice(0, 4),
  };
}

// Used when the target site blocks scraping. Clearly labelled as illustrative.
function demoReport() {
  return {
    summary: "Illustrative sample. We couldn't read your live page, so this shows the structure of a full audit using common patterns we see on B2B sites.",
    categories: [
      { key: "messaging", score: 68, verdict: "Typical: clear product description, weak outcome framing." },
      { key: "conversion", score: 61, verdict: "Typical: several competing CTAs above the fold." },
      { key: "technical", score: 78, verdict: "Typical: solid basics, gaps in schema and image alt text." },
    ],
    critical: [
      { title: "Headline describes the product, not the outcome", why: "Visitors decide in seconds whether the page solves their problem. Feature-led headlines make them work for it.", fix: "Rewrite the H1 as who you help + result, e.g. \"Cut invoice chasing from 6 hours a week to 20 minutes\"." },
      { title: "Competing calls-to-action above the fold", why: "Three equal buttons split attention, so fewer people take any step.", fix: "Pick one primary CTA, style the rest as text links." },
    ],
    quickWins: [
      { title: "Add descriptive alt text to hero and product images", why: "Improves accessibility and image search traffic.", fix: "Write 6-12 word descriptions of what the image shows." },
      { title: "Tighten the meta description", why: "It's your search-result ad copy.", fix: "Lead with the benefit, stay under 160 characters, end with a nudge." },
    ],
    working: [
      { title: "Fast, readable layout", why: "Clean structure keeps visitors reading.", fix: "Preserve the whitespace and type hierarchy as you add content." },
      { title: "HTTPS and mobile setup in place", why: "Baseline trust and ranking requirements are met.", fix: "Keep monitoring Core Web Vitals after design changes." },
    ],
  };
}

/* ---------- lead capture ---------- */

async function pushLead(payload) {
  if (!process.env.CRM_WEBHOOK_URL) return;
  try {
    await timedFetch(process.env.CRM_WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }, 3000);
  } catch (e) {
    console.warn("CRM webhook failed:", e.message);
  }
}

/* ---------- handler ---------- */

export const handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { error: "Method not allowed" });

  let body;
  try { body = JSON.parse(event.body || "{}"); } catch { return reply(400, { error: "Invalid request body." }); }

  const email = String(body.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply(400, { error: "Please enter a valid work email." });

  let target;
  try { target = parseTarget(body.url); } catch { return reply(400, { error: "That doesn't look like a public website address." }); }

  const host = target.hostname.replace(/^www\./, "");
  let mode = "live", notice = "", raw;

  let data = null;
  try {
    const { html, finalUrl } = await scrape(target);
    data = extract(html, finalUrl);
  } catch (e) {
    console.warn("Scrape failed:", e.message);
  }

  if (!data) {
    mode = "demo";
    notice = `${host} blocks automated readers (often Cloudflare or bot protection), so this is an illustrative sample report, not a verdict on your site. Try your homepage on a different domain, or contact us for a manual audit.`;
    raw = demoReport();
  } else if (!process.env.GEMINI_API_KEY) {
    mode = "estimated";
    notice = "AI analysis isn't configured, so this report uses rule-based checks on your live HTML.";
    raw = heuristicReport(data);
  } else {
    try {
      raw = await callGemini(data);
    } catch (e) {
      console.warn("Gemini failed:", e.message);
      mode = "estimated";
      notice = "Our AI strategist was unavailable, so this report uses rule-based checks on your live HTML. Run it again in a minute for the full review.";
      raw = heuristicReport(data);
    }
  }

  const report = normalize(raw);
  await pushLead({ email, url: target.href, score: report.overallScore, mode, timestamp: new Date().toISOString() });

  return reply(200, { mode, notice, host, report });
};
