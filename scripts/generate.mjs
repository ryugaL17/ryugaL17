// Generates the README artwork in assets/ from the MIT-licensed templates in scripts/templates
// (awesome-github-profile by its contributors, see scripts/templates/LICENSE), recolored to black / brown / beige.
//   assets/banner.svg    <- dark-elegant
//   assets/sphere.svg    <- tech-sphere
//   assets/dashboard.svg <- analytics-grid, filled with live GitHub data
//   assets/stack.svg     <- built here from simple-icons
// Usage: cd scripts && npm i && cd .. && GH_TOKEN=$(gh auth token) node scripts/generate.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OWNER = "ryugaL17";
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
if (!token) throw new Error("GH_TOKEN is required");
const tpl = (n) => readFileSync(join(root, "scripts/templates", n), "utf8");
mkdirSync(join(root, "assets"), { recursive: true });
const out = (n, s) => writeFileSync(join(root, "assets", n), s);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmtN = (n) => n.toLocaleString("en-US");

const recolor = (svg, map) => svg.replace(/#[0-9a-fA-F]{6}\b/g, (m) => map[m.toLowerCase()] ?? m);
function setSlot(svg, slot, value) {
  const re = new RegExp(`(<(text|tspan)\\b[^>]*data-slot="${slot}"[^>]*>)[^<]*(</\\2>)`, "g");
  let n = 0;
  const r = svg.replace(re, (_, a, __, c) => (n++, a + esc(value) + c));
  if (!n) throw new Error(`slot not found: ${slot}`);
  return r;
}
function setLine(svg, slot, inner) {
  const re = new RegExp(`(<text\\b[^>]*>)(?:(?!</text>)[\\s\\S])*data-slot="${slot}"[\\s\\S]*?(</text>)`);
  if (!re.test(svg)) throw new Error(`line not found: ${slot}`);
  return svg.replace(re, (_, a, c) => a + inner + c);
}
function sub(svg, from, to) {
  if (!svg.includes(from)) throw new Error(`text not found: ${from}`);
  return svg.split(from).join(to);
}
function mustReplace(svg, re, to) {
  if (!re.test(svg)) throw new Error(`pattern not found: ${re}`);
  return svg.replace(re, to);
}

const WARM = { "#fde68a": "#f1e2c4", "#d4af37": "#b98a55", "#a07c1f": "#6e4a2a", "#0c0c0e": "#0b0907", "#f5f5f0": "#efe6d4", "#a3a3a3": "#a39682" };
const SPHERE = {
  "#5cffd9": "#e6d5b8", "#a78bfa": "#b87a45", "#cbd5e1": "#d8cbb3", "#fef3c7": "#f6ecd6", "#1a2238": "#2a2018", "#040614": "#0b0907",
  "#e8edff": "#efe6d4", "#a5b4cf": "#bfb29a", "#5a648b": "#8f8470", "#1a2a52": "#3a2a1c", "#0a1230": "#1a120c", "#0a0f24": "#110d0a",
};
const GRID = {
  "#a78bfa": "#b87a45", "#67e8f9": "#e6d5b8", "#64748b": "#8f8470", "#4ade80": "#d9b77a", "#1f2540": "#2a2018", "#fcd34d": "#c9a56a",
  "#f1f5f9": "#efe6d4", "#1a2540": "#2a2018", "#fef3c7": "#f6ecd6", "#94a3b8": "#a39682", "#e2e8f0": "#e6dccb", "#475569": "#6b5d4c",
  "#15192e": "#1a140f", "#0e1224": "#120e0b", "#0a0f1f": "#0d0a08", "#070a16": "#0b0907",
};

// ---------- banner (Dark Elegant) ----------
{
  let s = recolor(tpl("dark-elegant.svg"), WARM);
  s = setSlot(s, "monogram", "YR");
  s = setSlot(s, "name", "Yuvraj");
  s = setSlot(s, "tagline", "FULL-STACK ENGINEER · WEB · MOBILE · AI");
  s = setSlot(s, "epigraph", "build it end to end, then make it feel good.");
  s = setSlot(s, "est_year", "2026");
  s = sub(s, "ATELIER · ", "GITHUB · @");
  s = setSlot(s, "locations", OWNER);
  s = setLine(s, "website", `GITHUB.COM/${OWNER.toUpperCase()}`);
  out("banner.svg", s);
}

// ---------- tech sphere ----------
{
  let s = recolor(tpl("tech-sphere.svg"), SPHERE);
  const v = {
    name: "Yuvraj", role: "FULL-STACK · MOBILE · AI",
    bio_line_one: "Web, mobile and AI in one orbit. The wider the", bio_line_two: "ring, the longer I have leaned on it:",
    bio_line_three: "outer is second nature, inner is still", bio_line_four: "new. The centre is whatever is this week.",
    ring_outer: "react · ts · node", ring_middle: "python · dart", ring_inner: "supabase · gemini",
    orbit_outer_one: "react", orbit_outer_two: "ts", orbit_outer_three: "node",
    orbit_middle_one: "py", orbit_middle_two: "dart", orbit_inner_one: "supabase", orbit_inner_two: "gemini",
  };
  for (const [k, val] of Object.entries(v)) s = setSlot(s, k, val);
  s = setLine(s, "website", `GITHUB.COM/${OWNER.toUpperCase()}`);
  out("sphere.svg", s);
}

// ---------- GitHub data ----------
async function gql(query, variables = {}) {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-art" },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}
const { user } = await gql(
  `query($login:String!){user(login:$login){contributionsCollection{
    totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}}}}`,
  { login: OWNER },
);
const cc = user.contributionsCollection;
const today = new Date().toISOString().slice(0, 10);
const past = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays).filter((d) => d.date <= today);
const counts = past.map((d) => d.contributionCount);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const last = (n, off = 0) => counts.slice(Math.max(counts.length - n - off, 0), counts.length - off);

let longest = 0, run = 0, longestEnd = "";
for (const d of past) {
  if (d.contributionCount > 0) { run++; if (run > longest) { longest = run; longestEnd = d.date; } } else run = 0;
}
let current = 0;
for (let i = past.length - 1; i >= 0; i--) {
  if (past[i].contributionCount > 0) current++;
  else if (i !== past.length - 1) break;
}
// n buckets of `size` days over the most recent n*size days (left-padded with zeros)
const bin = (arr, n, size) => {
  const need = n * size;
  const a = Array(Math.max(need - arr.length, 0)).fill(0).concat(arr.slice(-need));
  return Array.from({ length: n }, (_, i) => sum(a.slice(i * size, (i + 1) * size)));
};
const points = (vals, x0, dx, yBase, yTop) => {
  const max = Math.max(...vals, 1);
  return vals.map((v, i) => `${(x0 + i * dx).toFixed(1)},${(yBase - (v / max) * (yBase - yTop)).toFixed(1)}`).join(" ");
};

// ---------- dashboard (Analytics Grid) ----------
{
  let s = recolor(tpl("analytics-grid.svg"), GRID);
  const c30 = sum(last(30)), p30 = sum(last(30, 30));
  s = sub(s, "LIVE · UPDATED 14s AGO", `UPDATED ${today}`);
  s = sub(s, "DASHBOARD · 2026 Q2", `DASHBOARD · ${today.slice(0, 4)} Q${Math.floor(new Date().getUTCMonth() / 3) + 1}`);
  s = sub(s, "COMMIT VELOCITY · STREAK · MERGES · CADENCE", "CONTRIBUTIONS · STREAK · PULL REQUESTS · CADENCE");
  s = setSlot(s, "name", "YUVRAJ");
  // tile 1: contributions, last 30 days (10 buckets of 3 days)
  s = sub(s, "COMMITS · 30D", "CONTRIBUTIONS · 30D");
  s = setSlot(s, "kpi_commits", fmtN(c30));
  s = setSlot(s, "commits_delta", p30 >= 5 ? `${Math.round(((c30 - p30) / p30) * 100)}%` : "new");
  const spark = points(bin(last(30), 10, 3), 18, 220 / 9, 122, 100);
  s = mustReplace(s, /(<polyline points=")[^"]*(" fill="none" stroke="#d9b77a")/, `$1${spark}$2`);
  s = mustReplace(s, /(<polyline points=")[^"]*( 238,123 18,123" fill="url\(#ag-spark1\)")/, `$1${spark}$2`);
  // tile 2: streak
  s = setSlot(s, "kpi_streak", String(current));
  s = setSlot(s, "streak_longest", `${longest}d`);
  s = setSlot(s, "streak_longest_year", (longestEnd || today).slice(0, 4));
  // tile 3: pull requests over the year (a total only, so no trend line)
  s = sub(s, "PRs MERGED · 30D", "PULL REQUESTS · YEAR");
  s = setSlot(s, "kpi_merges", fmtN(cc.totalPullRequestContributions));
  s = setLine(s, "merges_delta", `→ ${fmtN(cc.totalIssueContributions)} issues · ${fmtN(cc.totalPullRequestReviewContributions)} reviews`);
  s = mustReplace(s, /\s*<!-- sparkline -->\s*<polyline points="18,122 38,117\.9[^>]*\/>\s*<polyline[^>]*ag-spark3[^>]*\/>/, "");
  // tile 4: weekday cadence over the last 90 days
  const wk = Array(7).fill(0);
  for (const d of past.slice(-90)) wk[(d.weekday + 6) % 7] += d.contributionCount;
  const wMax = Math.max(...wk, 1), wSum = sum(wk) || 1;
  s = sub(s, "CADENCE · 7D", "CADENCE · 90D");
  s = setSlot(s, "kpi_cadence", ["mon", "tue", "wed", "thu", "fri", "sat", "sun"][wk.indexOf(wMax)]);
  s = setSlot(s, "cadence_note", `busiest day · ${Math.round((wMax / wSum) * 100)}%`);
  let i = 0;
  s = s.replace(/<circle cx="(\d+)" cy="106" r="5"[^>]*\/>/g, (_, cx) => {
    const r = wk[i++] / wMax;
    return r > 0
      ? `<circle cx="${cx}" cy="106" r="5" fill="#e6d5b8" opacity="${(0.35 + 0.65 * r).toFixed(2)}"/>`
      : `<circle cx="${cx}" cy="106" r="5" fill="#2a2018"/>`;
  });
  // trend: 90 days in 30 three-day buckets
  const vel = points(bin(last(90), 30, 3), 18, (1062 - 18) / 29, 70, 14);
  const lastPt = vel.split(" ").pop().split(",");
  s = mustReplace(s, /<polyline points="18,68 50,60[^"]*"/g, `<polyline points="${vel}"`);
  s = s.split('cx="1062" cy="40"').join(`cx="${lastPt[0]}" cy="${lastPt[1]}"`);
  s = setSlot(s, "velocity_peak", String(Math.max(...last(90), 0)));
  s = sub(s, "peak · today ·", "peak day ·");
  s = setLine(s, "website", `GITHUB.COM/${OWNER.toUpperCase()}  ·  PAST 12 MONTHS: ${fmtN(cc.contributionCalendar.totalContributions)} CONTRIBUTIONS`);
  out("dashboard.svg", s);
}

// ---------- tech stack chips ----------
{
  const C = { line: "#efe6d4", brown: "#b87a45", beige: "#e6d5b8", text: "#efe6d4", card: "#0d0a08" };
  const iconDir = join(root, "scripts/node_modules/simple-icons/icons");
  const groups = [
    ["LANGUAGES", [["TypeScript", "typescript"], ["JavaScript", "javascript"], ["Python", "python"], ["Dart", "dart"]]],
    ["FRONTEND", [["React", "react"], ["Next.js", "nextdotjs"], ["Vite", "vite"], ["Tailwind CSS", "tailwindcss"], ["Three.js", "threedotjs"], ["Framer Motion", "framer"]]],
    ["MOBILE", [["Flutter", "flutter"], ["React Native", "react"], ["Expo", "expo"]]],
    ["BACKEND", [["Node.js", "nodedotjs"], ["Express", "express"], ["FastAPI", "fastapi"], ["Flask", "flask"], ["Puppeteer", "puppeteer"]]],
    ["DATA", [["Supabase", "supabase"], ["PostgreSQL", "postgresql"], ["Prisma", "prisma"], ["SQLAlchemy", "sqlalchemy"], ["Redis", "redis"], ["Pandas", "pandas"]]],
    ["AI", [["Gemini API", "googlegemini"], ["PyTorch", "pytorch"], ["Transformers", "huggingface"]]],
    ["TOOLING", [["Docker", "docker"], ["Git", "git"], ["GitHub", "github"], ["Razorpay", "razorpay"]]],
  ];
  const mono = "'JetBrains Mono','SF Mono',Menlo,Consolas,monospace";
  let b = "", y = 30;
  for (const [g, items] of groups) {
    b += `<text x="40" y="${y + 21}" font-family="${mono}" font-size="11" letter-spacing="3" fill="${C.brown}">${g}</text>`;
    let x = 170;
    for (const [name, slug] of items) {
      const w = 46 + name.length * 7.9;
      const p = existsSync(join(iconDir, slug + ".svg")) ? readFileSync(join(iconDir, slug + ".svg"), "utf8").match(/ d="([^"]+)"/)?.[1] : null;
      b += `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="32" rx="16" fill="${C.line}" fill-opacity=".04" stroke="${C.line}" stroke-opacity=".16"/>`;
      if (p) b += `<path d="${p}" transform="translate(${x + 14} ${y + 8}) scale(${16 / 24})" fill="${C.beige}"/>`;
      b += `<text x="${x + 38}" y="${y + 21}" font-family="${mono}" font-size="13" fill="${C.text}">${esc(name)}</text>`;
      x += w + 10;
    }
    y += 50;
  }
  const W = 1200, h = y + 10;
  out("stack.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="Tech stack: ${esc(groups.flatMap(([, it]) => it.map(([n]) => n)).join(", "))}"><rect width="${W}" height="${h}" fill="${C.card}"/>${b}</svg>\n`);
}

console.log({ total: cc.contributionCalendar.totalContributions, current, longest, last30: sum(last(30)) });
