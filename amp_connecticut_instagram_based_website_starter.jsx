import React, { useEffect, useRef, useState } from "react";
import { Instagram, Mail, Calendar, ExternalLink, HeartHandshake, Users, Pin, Search, Building2, Store } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion } from "framer-motion";

// =============================================================
// AMP Connecticut — Bright Theme (Red/Gold) + Robust IG Auto-Fetch
// Fixes & Hardening
// - Bright design (white base) with red/gold accents
// - Centered mission statement (no mention of Instagram)
// - Transparent protest-photo montage background (rotates every 4s)
// - No window access at module scope (avoids "shared Env not inited yet")
// - Single-load Instagram embed.js (unique script id)
// - Graceful fallback when /api/instagram-feed is missing (no throw)
// - Boycott in CT section with search & filters (CSV/JSON auto-load)
// - Added runtime tests (“diagnostics”) incl. CSV parse cases
// =============================================================

const INSTAGRAM_HANDLE = "ampconnecticut";
const PARENT_HANDLE = "ampalestine";

// Logos (place in /public)
const LOGO_URL = "/amp-logo.png";        // gold/black (default)
const ALT_LOGO_URL = "/amp-logo-alt.png"; // red/white (alternate)

// Backend endpoint for feed (Next.js API you will add)
const FEED_ENDPOINT = "/api/instagram-feed"; // keep in sync with your server route
const FEED_LIMIT = 8;  // posts to show
const REELS_LIMIT = 4; // reels to show

// Types expected from FEED_ENDPOINT
export interface IGPost { id: string; caption: string; media_url: string; permalink: string; }
export interface IGReel { id: string; caption: string; permalink: string; }

// Boycott directory types
export type BoycottType = "company" | "store" | "product";
export interface BoycottItem { name: string; type: BoycottType; city?: string; notes?: string; url?: string; }

const LINKS = {
  instagram: `https://instagram.com/${INSTAGRAM_HANDLE}`,
  linktree: "https://linktr.ee/ampconnecticut",
  email: "ampconnecticut@gmail.com",
  donate: "https://www.paypal.com/donate/?hosted_button_id=YOUR_BUTTON_ID",
  volunteerForm: "https://forms.gle/YOUR_VOLUNTEER_FORM",
  newsletter: "https://buttondown.email/ampconnecticut",
  parentInstagram: `https://instagram.com/${PARENT_HANDLE}`,
};

// ------- Fallback content (keeps UI alive if fetch fails) -------
const FALLBACK_POSTS: IGPost[] = [
  { id: "f1", caption: "Stand with Palestine — Join our next action in CT.", media_url: "https://placehold.co/600x600?text=Post+1", permalink: LINKS.instagram },
  { id: "f2", caption: "Community teach‑in this weekend. All welcome.", media_url: "https://placehold.co/600x600?text=Post+2", permalink: LINKS.instagram },
  { id: "f3", caption: "Phone‑bank recap — thank you, volunteers!", media_url: "https://placehold.co/600x600?text=Post+3", permalink: LINKS.instagram },
  { id: "f4", caption: "CT city council outreach: get involved.", media_url: "https://placehold.co/600x600?text=Post+4", permalink: LINKS.instagram },
];
const FALLBACK_REELS: IGReel[] = [
  { id: "r1", caption: "Rally highlights (sample)", permalink: "https://www.instagram.com/reel/REEL_ID_1/" },
  { id: "r2", caption: "Teach‑in recap (sample)", permalink: "https://www.instagram.com/reel/REEL_ID_2/" },
];

// Pinned items from national account (fallback)
const PARENT_PINNED = [
  { id: "p1", caption: "National Toolkit", img: "https://placehold.co/600x600?text=AMP+National+1", url: LINKS.parentInstagram },
  { id: "p2", caption: "Divestment Wins", img: "https://placehold.co/600x600?text=AMP+National+2", url: LINKS.parentInstagram },
  { id: "p3", caption: "Day of Action", img: "https://placehold.co/600x600?text=AMP+National+3", url: LINKS.parentInstagram },
];

// Boycott fallback
const BOYCOTT_FALLBACK: BoycottItem[] = [
  { name: "Example Company", type: "company", city: "Statewide", notes: "Listed supplier — consider alternatives.", url: "#" },
  { name: "Example Store - Hartford", type: "store", city: "Hartford", notes: "Stocks targeted products.", url: "#" },
  { name: "Example Product", type: "product", city: "Statewide", notes: "Common on big-box shelves.", url: "#" },
];

// Optional external boycott source (choose one)
const BOYCOTT_SOURCE = {
  type: "json" as "csv" | "json" | "none",
  csvUrl: "",                  // e.g. https://docs.google.com/spreadsheets/d/XXXX/pub?output=csv
  jsonUrl: "/boycott-ct.json", // public JSON file served by your app
};

// ------------------ Diagnostics ("tests") ------------------
function assert(cond: boolean, msg: string): void {
  if (!cond) console.warn("[Test]", msg);
}
function runDiagnostics(samplePosts: IGPost[], sampleReels: IGReel[], sampleBoycott: BoycottItem[]): void {
  // Test: logo paths are strings
  assert(typeof LOGO_URL === "string" && LOGO_URL.length > 0, "LOGO_URL must be a non-empty string");
  assert(typeof ALT_LOGO_URL === "string" && ALT_LOGO_URL.length > 0, "ALT_LOGO_URL must be a non-empty string");
  // Test: posts shape
  samplePosts.forEach((p, i) => {
    assert(!!p.id, `Post[${i}] missing id`);
    assert(!!p.media_url, `Post[${i}] missing media_url`);
    assert(/^https?:\/\//.test(p.permalink), `Post[${i}] permalink should be absolute URL`);
  });
  // Test: reels shape
  sampleReels.forEach((r, i) => {
    assert(!!r.id, `Reel[${i}] missing id`);
    assert(/\/reel\//.test(r.permalink), `Reel[${i}] permalink should look like an Instagram reel URL`);
  });
  // Test: boycott shape
  sampleBoycott.forEach((b, i) => {
    assert(!!b.name, `Boycott[${i}] missing name`);
    assert(["company","store","product"].includes(b.type), `Boycott[${i}] bad type`);
  });
  // Relative endpoint & single embed script
  assert(/^\//.test(FEED_ENDPOINT), "FEED_ENDPOINT should be a relative path");
  const scripts = typeof document !== "undefined" ? document.querySelectorAll('#ig-embed-script') : null;
  if (scripts) assert(scripts.length <= 1, "Instagram embed script loaded more than once");

  // Extra test: CSV parser quick sanity
  const csvSample = "name,type,city,notes,url\nBrand A,company,Statewide,Supplier,#\nHartford Shop,store,Hartford,Stocks products,#";
  const parsed = parseCSV(csvSample);
  assert(parsed.length === 2 && parsed[0].type === "company" && parsed[1].type === "store", "CSV parse sample failed");
}

// --- Utilities for Boycott CSV/JSON ---
function parseCSV(csv: string): BoycottItem[] {
  const lines = csv.trim().split(/\r?\n/);
  if (!lines.length) return [];
  const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
  const idx = (k: string) => headers.indexOf(k);
  const out: BoycottItem[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cols = lines[i].split(",").map(c => c.trim());
    const name = cols[idx('name')] || '';
    const type = (cols[idx('type')] || '') as BoycottType;
    if (!name || !['company','store','product'].includes(type)) continue;
    out.push({
      name,
      type,
      city: cols[idx('city')] || undefined,
      notes: cols[idx('notes')] || undefined,
      url: cols[idx('url')] || undefined,
    });
  }
  return out;
}

export default function AMPConnecticutSite() {
  // Background rotation
  const bgImages = ["/bg-protest-1.jpg","/bg-protest-2.jpg","/bg-protest-3.jpg"];
  const [bgIndex, setBgIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setBgIndex(i => (i + 1) % bgImages.length), 4000);
    return () => clearInterval(id);
  }, [bgImages.length]);

  // Compute logo AFTER mount to avoid reading window during SSR/init
  const [activeLogoUrl, setActiveLogoUrl] = useState<string>(LOGO_URL);

  const [email, setEmail] = useState("");
  const [posts, setPosts] = useState<IGPost[]>(FALLBACK_POSTS);
  const [reels, setReels] = useState<IGReel[]>(FALLBACK_REELS);
  const [boycott, setBoycott] = useState<BoycottItem[]>(BOYCOTT_FALLBACK);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [debugOn, setDebugOn] = useState(false);

  // Boycott controls state
  const [q, setQ] = useState("");
  const [t, setT] = useState<BoycottType | "all">("all");

  const abortRef = useRef<AbortController | null>(null);

  // Init logo & debug flag on client
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("logo") === "alt") setActiveLogoUrl(ALT_LOGO_URL);
      setDebugOn(params.get("debug") === "1");
    } catch {}
  }, []);

  // Fetch latest posts & reels from backend API (if present)
  useEffect(() => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    (async () => {
      try {
        const url = `${FEED_ENDPOINT}?handle=${encodeURIComponent(INSTAGRAM_HANDLE)}&posts=${FEED_LIMIT}&reels=${REELS_LIMIT}`;
        const res = await fetch(url, { signal: ac.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        // Expecting { posts: IGPost[], reels: IGReel[] }
        if (Array.isArray(data.posts) && data.posts.length) setPosts(data.posts as IGPost[]);
        if (Array.isArray(data.reels) && data.reels.length) setReels(data.reels as IGReel[]);
        setFeedError(null);
      } catch (err: any) {
        // Do NOT throw; keep UI alive with fallbacks
        setFeedError("Failed to fetch Instagram feed");
        if (debugOn) console.warn("Feed fetch failed, using fallbacks.", err);
      }
    })();
    return () => ac.abort();
  }, [debugOn]);

  // Fetch Boycott data (CSV or JSON) with graceful fallback
  useEffect(() => {
    (async () => {
      try {
        if (BOYCOTT_SOURCE.type === 'csv' && BOYCOTT_SOURCE.csvUrl) {
          const res = await fetch(BOYCOTT_SOURCE.csvUrl);
          if (!res.ok) throw new Error('csv fetch');
          const text = await res.text();
          const items = parseCSV(text);
          if (items.length) setBoycott(items);
        } else if (BOYCOTT_SOURCE.type === 'json' && BOYCOTT_SOURCE.jsonUrl) {
          const res = await fetch(BOYCOTT_SOURCE.jsonUrl);
          if (!res.ok) throw new Error('json fetch');
          const items = await res.json();
          if (Array.isArray(items) && items.length) setBoycott(items as BoycottItem[]);
        }
      } catch (e) {
        if (debugOn) console.warn('Boycott auto-load failed; using fallback.', e);
      }
    })();
  }, [debugOn]);

  // Load Instagram embed.js so Reels render, process after reels change
  useEffect(() => {
    if (typeof document === "undefined") return;
    let script = document.querySelector('#ig-embed-script') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = "ig-embed-script"; // unique id prevents duplicates
      script.src = "https://www.instagram.com/embed.js";
      script.async = true;
      document.body.appendChild(script);
      script.onload = () => {
        // @ts-ignore
        if (window.instgrm?.Embeds?.process) window.instgrm.Embeds.process();
      };
    } else {
      // @ts-ignore
      if (window.instgrm?.Embeds?.process) window.instgrm.Embeds.process();
    }
  }, [reels]);

  // Run diagnostics (acts like simple test cases)
  useEffect(() => {
    runDiagnostics(posts.slice(0, 2), reels.slice(0, 2), boycott.slice(0, 2));
  }, [posts, reels, boycott]);

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 w-full border-b border-neutral-200 bg-white/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="#" className="flex items-center gap-3">
            <img src={activeLogoUrl} alt="AMP Connecticut Logo" className="h-9 w-auto rounded-md" />
            <div className="leading-tight">
              <p className="font-semibold tracking-wide">AMP Connecticut</p>
              <p className="text-xs text-neutral-500">American Muslims for Palestine</p>
            </div>
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm">
            <a href="#events" className="hover:text-neutral-900 text-neutral-700">Events</a>
            <a href="#boycott" className="hover:text-neutral-900 text-neutral-700">Boycott CT</a>
            <a href="#allies" className="hover:text-neutral-900 text-neutral-700">Allied Orgs</a>
            <a href="#parent-pins" className="hover:text-neutral-900 text-neutral-700">AMP National</a>
            <a href="#about" className="hover:text-neutral-900 text-neutral-700">About</a>
            <a href="#instagram" className="hover:text-neutral-900 text-neutral-700">Instagram</a>
            <a href={LINKS.donate} className="hover:text-neutral-900 text-neutral-700">Donate</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild className="rounded-xl">
              <a href={LINKS.instagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
                <Instagram className="size-4" /> Follow
              </a>
            </Button>
          </div>
        </div>
      </header>

      {/* HERO with subtle protest montage */}
      <section className="relative overflow-hidden border-b border-neutral-200">
        {/* Background photo montage with soft overlay */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-br from-red-100 via-white to-yellow-100" />
          <div className="absolute inset-0">
            {bgImages.map((src, i) => (
              <img
                key={src}
                src={src}
                alt=""
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${i === bgIndex ? 'opacity-25' : 'opacity-0'}`}
              />
            ))}
          </div>
          <div className="absolute inset-0 bg-white/50" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-20 sm:py-28 text-center"
        >
          <img src={activeLogoUrl} alt="AMP Connecticut Logo" className="mx-auto h-14 w-auto mb-5" />
          <h1 className="text-4xl sm:text-6xl/tight font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-red-600 via-amber-600 to-yellow-500">
            AMP Connecticut
          </h1>
          <p className="mt-6 text-lg sm:text-xl mx-auto max-w-3xl">
            We educate our communities, advocate for policy change, and organize principled, non‑violent action in solidarity with the Palestinian people. Together, we build power for justice and freedom in Connecticut.
          </p>
          <div className="mt-9 flex flex-wrap justify-center items-center gap-3">
            <Button asChild size="lg" className="rounded-2xl">
              <a href="#events" className="inline-flex items-center gap-2">
                <Calendar className="size-4" /> Upcoming Events
              </a>
            </Button>
            <Button asChild variant="secondary" className="rounded-2xl">
              <a href={LINKS.donate} className="inline-flex items-center gap-2">
                <HeartHandshake className="size-4" /> Donate
              </a>
            </Button>
          </div>
        </motion.div>
      </section>

      {/* INSTAGRAM (posts + reels) */}
      <section id="instagram" className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold">Updates</h2>
              {feedError && (
                <p className="text-xs text-red-600 mt-2">{feedError} — showing placeholders. Ensure <code>/api/instagram-feed</code> is deployed and IG tokens are set.</p>
              )}
            </div>
            <Button asChild className="rounded-xl">
              <a href={LINKS.instagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
                <Instagram className="size-4" /> Open Instagram
              </a>
            </Button>
          </div>

          {/* Posts */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {posts.slice(0, FEED_LIMIT).map((p) => (
              <a key={p.id} href={p.permalink} target="_blank" rel="noreferrer" className="group relative overflow-hidden rounded-2xl border border-neutral-200">
                <img src={p.media_url} alt={p.caption} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                <div className="absolute bottom-0 p-3 text-xs text-neutral-800 opacity-0 group-hover:opacity-100 transition-opacity bg-white/70 backdrop-blur-sm">{p.caption}</div>
              </a>
            ))}
          </div>

          {/* Reels */}
          {reels.length > 0 && (
            <div className="mt-14">
              <h3 className="text-xl sm:text-2xl font-semibold mb-4">Videos</h3>
              <div className="grid md:grid-cols-2 gap-6">
                {reels.slice(0, REELS_LIMIT).map((r) => (
                  <div key={r.id} className="rounded-2xl border border-neutral-200 overflow-hidden bg-white">
                    <blockquote
                      className="instagram-media"
                      data-instgrm-permalink={r.permalink}
                      data-instgrm-version="14"
                      style={{ background: "#fff", border: 0, margin: 0, padding: 0, width: "100%" }}
                    >
                      <div style={{ padding: 16, color: "#444" }}>{r.caption}</div>
                    </blockquote>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* BOYCOTT IN CONNECTICUT */}
      <section id="boycott" className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex items-end justify-between gap-6 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold">Boycott in Connecticut</h2>
              <p className="text-neutral-600">Companies, stores, and products to avoid in CT; search and filter below.</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between mb-6">
            <div className="relative w-full md:max-w-md">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
              <input
                placeholder="Search by name, city, or note..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                onChange={(e) => setQ(e.target.value)}
                value={q}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(["all", "company", "store", "product"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setT(k)}
                  className={`px-3 py-2 rounded-xl border ${t===k?"bg-red-600 text-white border-red-600":"bg-white text-neutral-700 border-neutral-300 hover:border-neutral-400"}`}
                >
                  <span className="inline-flex items-center gap-2">
                    {k === "company" && <Building2 className="size-4" />}
                    {k === "store" && <Store className="size-4" />}
                    {k === "product" && <Pin className="size-4" />}
                    {k === "all" ? "All" : k.charAt(0).toUpperCase()+k.slice(1)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Filtered results */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {boycott
              .filter((b) => t === "all" || b.type === t)
              .filter((b) => {
                const s = `${b.name} ${b.city ?? ""} ${b.notes ?? ""}`.toLowerCase();
                return s.includes(q.toLowerCase());
              })
              .map((b) => (
                <Card key={`${b.type}-${b.name}`} className="rounded-2xl border-neutral-200 bg-white">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      {b.type === "company" && <Building2 className="size-5 text-red-600" />}
                      {b.type === "store" && <Store className="size-5 text-red-600" />}
                      {b.type === "product" && <Pin className="size-5 text-red-600" />}
                      {b.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-neutral-700 space-y-2">
                    {b.city && <p><span className="font-medium">City:</span> {b.city}</p>}
                    {b.notes && <p>{b.notes}</p>}
                    {b.url && <a href={b.url} className="inline-flex items-center gap-2 text-red-600 hover:underline">Details <ExternalLink className="size-4" /></a>}
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      </section>

      {/* ALLIES / ORGS */}
      <section id="allies" className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold inline-flex items-center gap-2"><Users className="size-6" /> Allied Orgs & Collaborators</h2>
            <p className="text-neutral-600 mt-2 max-w-prose">These are organizations AMP Connecticut follows, collaborates with, or highlights for their outreach across Connecticut.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {["CT Coalition for Justice", "SJP – Yale", "Faith Voices CT", "New London Solidarity Network"].map((name) => (
              <Card key={name} className="rounded-2xl border-neutral-200 bg-white">
                <CardHeader>
                  <CardTitle className="text-lg">{name}</CardTitle>
                </CardHeader>
                <CardContent className="text-neutral-700 text-sm space-y-2">
                  <p>Learn more via our Linktree or Instagram highlights.</p>
                  <a href={LINKS.linktree} className="text-neutral-900 hover:underline inline-flex items-center gap-2">Linktree <ExternalLink className="size-4" /></a>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* PARENT ORG PINNED POSTS */}
      <section id="parent-pins" className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold inline-flex items-center gap-2"><Pin className="size-6" /> Highlights from @{PARENT_HANDLE}</h2>
              <p className="text-neutral-600">Pinned posts from our national chapter.</p>
            </div>
            <Button asChild className="rounded-xl">
              <a href={LINKS.parentInstagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
                <Instagram className="size-4" /> Visit @{PARENT_HANDLE}
              </a>
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {PARENT_PINNED.map((p) => (
              <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="group relative overflow-hidden rounded-2xl border border-neutral-200">
                <img src={p.img} alt={p.caption} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                <div className="absolute bottom-0 p-3 text-xs text-neutral-800 opacity-0 group-hover:opacity-100 transition-opacity bg-white/70 backdrop-blur-sm">{p.caption}</div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ABOUT / JOIN */}
      <section id="about" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid lg:grid-cols-2 gap-10 items-start">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold">About AMP Connecticut</h2>
            <p className="mt-4 text-neutral-700">
              We educate our communities, advocate for policy change, and organize non‑violent actions in solidarity with the Palestinian people. Connect with us to volunteer, host a teach‑in, or bring a resolution to your city council.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="rounded-xl inline-flex gap-2">
                <a href={LINKS.donate}><HeartHandshake className="size-4" /> Donate</a>
              </Button>
              <Button asChild variant="secondary" className="rounded-2xl">
                <a href={LINKS.linktree} target="_blank" rel="noreferrer">All Links</a>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <a href={LINKS.instagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
                  <Instagram className="size-4" /> Instagram
                </a>
              </Button>
            </div>
          </div>
          <Card className="rounded-2xl border-neutral-200 bg-white">
            <CardHeader>
              <CardTitle>Join Our Email List</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  alert(`Thanks! We'll be in touch at ${email}.`);
                  setEmail("");
                }}
                className="space-y-3"
              >
                <Input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-xl bg-white border-neutral-300 text-neutral-900"
                />
                <Textarea placeholder="Optional message" className="rounded-xl bg-white border-neutral-300 text-neutral-900" />
                <Button type="submit" className="w-full rounded-xl inline-flex gap-2">
                  <Mail className="size-4" /> Subscribe
                </Button>
                <p className="text-xs text-neutral-500">We respect your privacy. Unsubscribe anytime.</p>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-neutral-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 text-sm text-neutral-600 flex flex-col md:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} AMP Connecticut. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <a href={LINKS.instagram} className="inline-flex items-center gap-2 hover:text-neutral-900">
              <Instagram className="size-4" /> @{INSTAGRAM_HANDLE}
            </a>
            <a href={`mailto:${LINKS.email}`} className="inline-flex items-center gap-2 hover:text-neutral-900">
              <Mail className="size-4" /> {LINKS.email}
            </a>
          </div>
        </div>
      </footer>

      {/* DEV DIAGNOSTICS (toggle with ?debug=1) */}
      {debugOn && (
        <div className="fixed bottom-4 right-4 max-w-sm text-xs bg-white/95 border border-neutral-300 rounded-xl p-3 shadow-xl">
          <div className="font-semibold mb-1">Diagnostics</div>
          <ul className="list-disc pl-4 space-y-1 text-neutral-700">
            <li>Endpoint: <code>{FEED_ENDPOINT}</code></li>
            <li>Posts: {posts.length} (showing {Math.min(posts.length, FEED_LIMIT)})</li>
            <li>Reels: {reels.length} (showing {Math.min(reels.length, REELS_LIMIT)})</li>
            <li>Boycott entries: {boycott.length}</li>
            {feedError && <li className="text-red-600">{feedError}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/*
============================================================
SERVER ENDPOINT (Next.js) — /pages/api/instagram-feed.ts
(Or /app/api/instagram-feed/route.ts for App Router)
Requires env vars:
  IG_TOKEN   = Long-lived Instagram Graph API access token
  IG_USER_ID = Business/Creator user id for @ampconnecticut
Returns JSON: { posts: IGPost[], reels: IGReel[] }
============================================================

// /pages/api/instagram-feed.ts
import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const token = process.env.IG_TOKEN as string;
  const userId = process.env.IG_USER_ID as string;
  const posts = Number(req.query.posts || 8);
  const reels = Number(req.query.reels || 4);
  if (!token || !userId) return res.status(200).json({ posts: [], reels: [] });

  const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
  const limit = Math.max(posts, reels, 12); // fetch enough once
  const url = `https://graph.instagram.com/${userId}/media?fields=${fields}&limit=${limit}&access_token=${token}`;

  try {
    const igRes = await fetch(url);
    const json = await igRes.json();
    const data = Array.isArray(json.data) ? json.data : [];

    const postsOut = data
      .filter((m: any) => m.media_type === 'IMAGE' || m.media_type === 'CAROUSEL_ALBUM')
      .slice(0, posts)
      .map((m: any) => ({ id: String(m.id), caption: m.caption || '', media_url: m.media_url || m.thumbnail_url, permalink: m.permalink }));

    const reelsOut = data
      .filter((m: any) => m.media_type === 'VIDEO')
      .slice(0, reels)
      .map((m: any) => ({ id: String(m.id), caption: m.caption || '', permalink: m.permalink }));

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ posts: postsOut, reels: reelsOut });
  } catch (e) {
    return res.status(200).json({ posts: [], reels: [] });
  }
}
*/
