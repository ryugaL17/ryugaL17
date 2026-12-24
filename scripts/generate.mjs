// Generates assets/cards/*.svg for the profile README.
// Usage: GH_TOKEN=$(gh auth token) node scripts/generate.mjs
// Needs a token that can read the owner's repos (private repos only count with `repo` scope).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OWNER = "ryugaL17";
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
if (!token) throw new Error("GH_TOKEN is required");

const C = {
  bg: "#0b0907", card: "#110e0b", line: "#efe6d4", brown: "#b87a45", brownDeep: "#5c3a21",
  beige: "#e6d5b8", text: "#efe6d4", muted: "#8f8470",
};
const font = (f) => readFileSync(join(root, "scripts/fonts", f)).toString("base64");
const FONTS = `@font-face{font-family:D;src:url(data:font/woff2;base64,${font("bricolage-800.woff2")}) format("woff2");font-weight:800}
@font-face{font-family:M;src:url(data:font/woff2;base64,${font("jetbrains-mono-500.woff2")}) format("woff2");font-weight:500}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (n) => n.toLocaleString("en-US");

function svg(w, h, label, body, extraDefs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>${FONTS}
.d{font-family:D,'Helvetica Neue',Arial,sans-serif;font-weight:800}
.m{font-family:M,'SF Mono',Menlo,Consolas,monospace;font-weight:500}
.rise{animation:rise .7s cubic-bezier(.2,.8,.2,1) both}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes grow{from{transform:scaleX(0)}to{transform:none}}
.bar{transform-box:fill-box;transform-origin:left;animation:grow .9s cubic-bezier(.2,.8,.2,1) both}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="${C.beige}"/><stop offset="1" stop-color="${C.brown}"/></linearGradient>
<radialGradient id="glow" cx="1" cy="0" r="1"><stop offset="0" stop-color="${C.brown}" stop-opacity=".22"/><stop offset="1" stop-color="${C.brown}" stop-opacity="0"/></radialGradient>
<clipPath id="c"><rect width="${w}" height="${h}" rx="22"/></clipPath>${extraDefs}</defs>
<g clip-path="url(#c)"><rect width="${w}" height="${h}" fill="${C.card}"/><rect width="${w}" height="${h}" fill="url(#glow)"/></g>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="21.5" fill="none" stroke="${C.line}" stroke-opacity=".10"/>
${body}
</svg>
`;
}
const tag = (x, y, t) => `<text x="${x}" y="${y}" class="m" font-size="12" letter-spacing="2" fill="${C.brown}">${esc(t)}</text>`;

// ---------- data ----------
async function gql(query, variables = {}) {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}
const { user } = await gql(
  `query($login:String!){user(login:$login){
    followers{totalCount}
    contributionsCollection{
      totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions restrictedContributionsCount
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}
    }
    repositories(ownerAffiliations:OWNER,isFork:false,first:100){totalCount nodes{stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}
  }}`,
  { login: OWNER },
);
const cc = user.contributionsCollection;
const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const today = new Date().toISOString().slice(0, 10);
const past = days.filter((d) => d.date <= today);

let longest = 0, run = 0, longestEnd = null, longestStart = null, runStart = null;
for (const d of past) {
  if (d.contributionCount > 0) { if (!run) runStart = d.date; run++; if (run > longest) { longest = run; longestStart = runStart; longestEnd = d.date; } }
  else run = 0;
}
let current = 0, curStart = null;
for (let i = past.length - 1; i >= 0; i--) {
  if (past[i].contributionCount > 0) { current++; curStart = past[i].date; }
  else if (i === past.length - 1) continue; // today may still be empty
  else break;
}
const stars = user.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0);
const langBytes = new Map();
for (const r of user.repositories.nodes) for (const e of r.languages.edges) langBytes.set(e.node.name, (langBytes.get(e.node.name) || 0) + e.size);
const langTotal = [...langBytes.values()].reduce((a, b) => a + b, 0);
const langs = [...langBytes].sort((a, b) => b[1] - a[1]);
const top = langs.slice(0, 5);
const rest = langs.slice(5).reduce((a, [, b]) => a + b, 0);
if (rest > 0) top.push(["Other", rest]);

const outDir = join(root, "assets/cards");
mkdirSync(outDir, { recursive: true });
const write = (name, s) => writeFileSync(join(outDir, name), s);
const shortDate = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// ---------- stats ----------
{
  const total = cc.contributionCalendar.totalContributions;
  const cells = [
    ["Contributions", total], ["Commits", cc.totalCommitContributions],
    ["Pull requests", cc.totalPullRequestContributions], ["Issues", cc.totalIssueContributions],
    ["Repositories", user.repositories.totalCount], ["Followers", user.followers.totalCount],
  ];
  let b = tag(36, 46, "GITHUB STATS");
  cells.forEach(([l, v], i) => {
    const x = 36 + (i % 2) * 220, y = 100 + Math.floor(i / 2) * 62;
    b += `<g class="rise" style="animation-delay:${i * 0.06}s"><text x="${x}" y="${y + 18}" class="d" font-size="38" fill="${i === 0 ? "url(#g)" : C.text}">${fmt(v)}</text><text x="${x}" y="${y + 38}" class="m" font-size="12" fill="${C.muted}">${l}</text></g>`;
  });
  write("stats.svg", svg(490, 276, `GitHub stats: ${total} contributions in the last year`, b));
}

// ---------- languages ----------
{
  const tones = [C.brown, C.beige, "#8a5a32", "#cdb48a", "#5c3a21", "#a39682"];
  let b = tag(36, 46, "TOP LANGUAGES");
  const barX = 36, barW = 418, barY = 70;
  b += `<clipPath id="bar"><rect x="${barX}" y="${barY}" width="${barW}" height="14" rx="7"/></clipPath><rect x="${barX}" y="${barY}" width="${barW}" height="14" rx="7" fill="${C.line}" fill-opacity=".06"/><g clip-path="url(#bar)">`;
  let x = barX;
  top.forEach(([, v], i) => {
    const w = (v / langTotal) * barW;
    b += `<rect class="bar" x="${x.toFixed(2)}" y="${barY}" width="${Math.max(w - 2, 1).toFixed(2)}" height="14" fill="${tones[i]}" style="animation-delay:${i * 0.08}s"/>`;
    x += w;
  });
  b += `</g>`;
  top.forEach(([n, v], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const lx = 36 + col * 220, ly = 128 + row * 50;
    b += `<g class="rise" style="animation-delay:${i * 0.06}s"><circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${tones[i]}"/><text x="${lx + 20}" y="${ly}" class="m" font-size="14" fill="${C.text}">${esc(n)}</text><text x="${lx + 20}" y="${ly + 22}" class="d" font-size="20" fill="${C.beige}">${((v / langTotal) * 100).toFixed(1)}%</text></g>`;
  });
  write("languages.svg", svg(490, 276, `Top languages: ${top.map(([n]) => n).join(", ")}`, b));
}

// ---------- streak ----------
{
  const col = (cx, big, label, sub, ring) => `<g class="rise">${ring ? `<circle cx="${cx}" cy="86" r="48" fill="none" stroke="${C.line}" stroke-opacity=".08" stroke-width="6"/><circle cx="${cx}" cy="86" r="48" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${Math.min(current / 30, 1) * 301.6} 301.6" transform="rotate(-90 ${cx} 86)"/>` : ""}
    <text x="${cx}" y="${ring ? 98 : 98}" text-anchor="middle" class="d" font-size="${ring ? 40 : 44}" fill="${ring ? C.text : C.beige}">${fmt(big)}</text>
    <text x="${cx}" y="158" text-anchor="middle" class="m" font-size="13" letter-spacing="1.5" fill="${C.brown}">${label}</text>
    <text x="${cx}" y="178" text-anchor="middle" class="m" font-size="12" fill="${C.muted}">${esc(sub)}</text></g>`;
  let b = col(166, cc.contributionCalendar.totalContributions, "TOTAL CONTRIBUTIONS", "past 12 months", false);
  b += col(500, current, "CURRENT STREAK", current ? `${shortDate(curStart)} - Present` : "no active streak", true);
  b += col(834, longest, "LONGEST STREAK", longest ? `${shortDate(longestStart)} - ${shortDate(longestEnd)}` : "-", false);
  b += `<rect x="333" y="48" width="1" height="130" fill="${C.line}" fill-opacity=".10"/><rect x="667" y="48" width="1" height="130" fill="${C.line}" fill-opacity=".10"/>`;
  b += tag(36, 40, "CONTRIBUTION STREAK");
  write("streak.svg", svg(1000, 210, `Contributions: ${cc.contributionCalendar.totalContributions}. Current streak ${current} days. Longest streak ${longest} days.`, b));
}

// ---------- tech stack ----------
{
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
  const CW = 7.8 * 1; // JetBrains Mono advance at 13px = 0.6em
  let b = "", y = 38, i = 0;
  for (const [g, items] of groups) {
    b += `<text x="36" y="${y + 22}" class="m" font-size="12" letter-spacing="2" fill="${C.brown}">${g}</text>`;
    let x = 170;
    for (const [name, slug] of items) {
      const w = 46 + name.length * CW;
      const p = existsSync(join(iconDir, slug + ".svg")) ? readFileSync(join(iconDir, slug + ".svg"), "utf8").match(/ d="([^"]+)"/)?.[1] : null;
      b += `<g class="rise" style="animation-delay:${(i++ * 0.03).toFixed(2)}s"><rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="34" rx="17" fill="${C.line}" fill-opacity=".04" stroke="${C.line}" stroke-opacity=".14"/>`;
      if (p) b += `<path d="${p}" transform="translate(${x + 14} ${y + 9}) scale(${16 / 24})" fill="${C.beige}"/>`;
      b += `<text x="${x + 38}" y="${y + 22}" class="m" font-size="13" fill="${C.text}">${esc(name)}</text></g>`;
      x += w + 10;
    }
    y += 54;
  }
  write("stack.svg", svg(1000, y + 6, `Tech stack: ${groups.flatMap(([, it]) => it.map(([n]) => n)).join(", ")}`, b));
}

// ---------- section headers ----------
for (const [file, label, n] of [["h-about.svg", "About", "01"], ["h-stack.svg", "Tech stack", "02"], ["h-stats.svg", "Stats", "03"]]) {
  const b = `<text x="4" y="40" class="m" font-size="14" letter-spacing="2" fill="${C.brown}">${n}</text>
<text x="46" y="42" class="d" font-size="32" fill="${C.text}" letter-spacing="-1">${label}</text>
<rect x="${46 + label.length * 19 + 24}" y="34" width="${1000 - (46 + label.length * 19 + 24)}" height="2" rx="1" fill="url(#hl)"/>`;
  const defs = `<linearGradient id="hl" x1="0" x2="1"><stop offset="0" stop-color="${C.brown}"/><stop offset="1" stop-color="${C.brown}" stop-opacity="0"/></linearGradient>`;
  write(file, `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="64" viewBox="0 0 1000 64" role="img" aria-label="${label}"><title>${label}</title><style>${FONTS}.d{font-family:D,'Helvetica Neue',Arial,sans-serif;font-weight:800}.m{font-family:M,'SF Mono',Menlo,monospace;font-weight:500}</style><defs>${defs}</defs>${b}</svg>\n`);
}

console.log({ total: cc.contributionCalendar.totalContributions, current, longest, stars, langs: top.map(([n, v]) => `${n} ${((v / langTotal) * 100).toFixed(1)}%`) });
