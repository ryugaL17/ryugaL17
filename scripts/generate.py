#!/usr/bin/env python3
"""Generates the "classic desktop OS" README art into assets/os/.

Usage:  cd scripts && npm i && cd .. && python3 scripts/generate.py
Needs: `gh` logged in (for the GraphQL token), Pillow, and simple-icons from scripts/node_modules.
"""
import base64, datetime, json, os, re, subprocess, urllib.request
from io import BytesIO
from html import escape as esc
from PIL import Image

OWNER = "ryugaL17"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "os")
os.makedirs(OUT, exist_ok=True)

# palette
BG, PANEL, INK, MUTED = "#12141b", "#181b24", "#e8ecf4", "#8b93a7"
BLUE, YELLOW, SOFT = "#6ea8ff", "#f5c542", "#1a1d27"
LEVELS = ["#1e3a6e", "#2f5fb8", BLUE, YELLOW]

def font(name):
    with open(os.path.join(ROOT, "scripts/fonts", name), "rb") as f:
        return base64.b64encode(f.read()).decode()

F500, F800 = font("jetbrains-mono-500.woff2"), font("jetbrains-mono-800.woff2")
STYLE = (
    f'<style>@font-face{{font-family:M;src:url(data:font/woff2;base64,{F500}) format("woff2");font-weight:500}}'
    f'@font-face{{font-family:M;src:url(data:font/woff2;base64,{F800}) format("woff2");font-weight:800}}'
    ".m{font-family:M,'SF Mono',Menlo,Consolas,monospace}.b{font-weight:800}.s{font-family:Inter,'Helvetica Neue',Arial,sans-serif}"
    "@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>"
)

def write(name, w, h, label, body):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{esc(label)}">'
           f"<title>{esc(label)}</title>{STYLE}{body}</svg>\n")
    with open(os.path.join(OUT, name), "w") as f:
        f.write(svg)

# ---------- data ----------
token = subprocess.check_output(["gh", "auth", "token"], text=True).strip()
q = """query($l:String!){user(login:$l){followers{totalCount}
 contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}}
 repositories(ownerAffiliations:OWNER,isFork:false,first:100){nodes{languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}"""
req = urllib.request.Request("https://api.github.com/graphql", json.dumps({"query": q, "variables": {"l": OWNER}}).encode(),
                             {"Authorization": f"bearer {token}", "Content-Type": "application/json", "User-Agent": "os-skin"})
user = json.load(urllib.request.urlopen(req))["data"]["user"]
cal = user["contributionsCollection"]["contributionCalendar"]
weeks = cal["weeks"]
today = datetime.date.today().isoformat()
days = [d for w in weeks for d in w["contributionDays"] if d["date"] <= today]
total = cal["totalContributions"]
followers = user["followers"]["totalCount"]
langs = {}
for r in user["repositories"]["nodes"]:
    for e in r["languages"]["edges"]:
        langs[e["node"]["name"]] = langs.get(e["node"]["name"], 0) + e["size"]
top_langs = [n for n, _ in sorted(langs.items(), key=lambda kv: -kv[1])[:3]]
longest = run = 0
for d in days:
    run = run + 1 if d["contributionCount"] else 0
    longest = max(longest, run)
current = 0
for i in range(len(days) - 1, -1, -1):
    if days[i]["contributionCount"]:
        current += 1
    elif i != len(days) - 1:
        break

# ---------- shared widgets ----------
def stripes(x1, x2, cy, n=5, gap=3.5, op=0.35):
    return "".join(f'<line x1="{x1}" x2="{x2}" y1="{cy + (i - (n - 1) / 2) * gap:.1f}" y2="{cy + (i - (n - 1) / 2) * gap:.1f}" stroke="{INK}" stroke-opacity="{op}"/>' for i in range(n))

def window(x, y, w, h, title, right="", shadow=True):
    """Classic title-bar window. Returns (svg, content_top_y)."""
    s = ""
    if shadow:
        s += f'<rect x="{x + 5}" y="{y + 5}" width="{w}" height="{h}" fill="#000" fill-opacity=".45"/>'
    s += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{PANEL}" stroke="{INK}" stroke-width="2"/>'
    s += f'<line x1="{x}" x2="{x + w}" y1="{y + 38}" y2="{y + 38}" stroke="{INK}" stroke-width="2"/>'
    s += f'<rect x="{x + 14}" y="{y + 9}" width="20" height="20" fill="{PANEL}" stroke="{INK}" stroke-width="2"/>'
    tw = len(title) * 9.6 + 36
    cx = x + w / 2
    s += stripes(x + 46, cx - tw / 2, y + 19) + stripes(cx + tw / 2, x + w - 20 - (len(right) * 8.2 + 20 if right else 0), y + 19)
    s += f'<text x="{cx}" y="{y + 25}" text-anchor="middle" class="m b" font-size="16" fill="{INK}">{esc(title)}</text>'
    if right:
        s += f'<text x="{x + w - 16}" y="{y + 25}" text-anchor="end" class="m" font-size="13" fill="{MUTED}">{esc(right)}</text>'
    return s

# ---------- 1. main window ----------
def avatar_rects(x0, y0, size, n):
    with urllib.request.urlopen(urllib.request.Request(f"https://github.com/{OWNER}.png?size=96", headers={"User-Agent": "os-skin"})) as r:
        im = Image.open(BytesIO(r.read())).convert("RGB").resize((n, n), Image.BOX)
    px = size / n
    out = ""
    for j in range(n):
        for i in range(n):
            r, g, b = im.getpixel((i, j))
            out += f'<rect x="{x0 + i * px:.2f}" y="{y0 + j * px:.2f}" width="{px + 0.4:.2f}" height="{px + 0.4:.2f}" fill="#{r:02x}{g:02x}{b:02x}"/>'
    return out

W, H = 1000, 452
b = f'<rect x="1" y="1" width="{W - 2}" height="{H - 2}" rx="18" fill="{BG}" stroke="{INK}" stroke-opacity=".85" stroke-width="2"/>'
b += f'<line x1="1" x2="{W - 1}" y1="42" y2="42" stroke="{INK}" stroke-opacity=".85" stroke-width="2"/>'
b += f'<rect x="22" y="14" width="14" height="14" fill="{INK}"/>'
b += f'<text x="50" y="29" class="m b" font-size="15" fill="{INK}" letter-spacing=".5">File  Edit  View  Special</text>'
b += f'<text x="{W - 24}" y="29" text-anchor="end" class="m" font-size="14" fill="{MUTED}">github.com/{OWNER}</text>'
b += window(26, 58, W - 52, 372, "About This Developer")
b += f'<text x="54" y="136" class="m b" font-size="14" letter-spacing="1" fill="{BLUE}">SYSTEM 7.6 // Yuvraj</text>'
b += f'<text x="52" y="204" class="m b" font-size="66" letter-spacing="-2" fill="{INK}">{OWNER}</text>'
b += f'<text x="54" y="244" class="s" font-size="19" fill="{INK}">Full-stack engineer building web, mobile &amp; AI products.</text>'
b += f'<text x="54" y="302" class="m" font-size="15" fill="{MUTED}">DISK: {esc(" · ".join(top_langs))}</text>'
b += f'<rect x="748" y="112" width="200" height="206" fill="{BG}" stroke="{INK}" stroke-width="2"/>'
b += avatar_rects(764, 120, 168, 21)
b += f'<text x="848" y="311" text-anchor="middle" class="m b" font-size="13" fill="{INK}">@{OWNER}</text>'
boxes = [("Contributions", f"{total}", True), ("Streak", f"{current}d", True), ("Followers", f"{followers}", True), ("Primary", top_langs[0] if top_langs else "-", False)]
for i, (lab, val, num) in enumerate(boxes):
    bx = 52 + i * 227
    b += f'<rect x="{bx}" y="334" width="213" height="72" fill="{BG}" stroke="{INK}" stroke-width="2"/>'
    b += f'<text x="{bx + 16}" y="360" class="m" font-size="13" fill="{MUTED}">{lab}</text>'
    b += f'<text x="{bx + 16}" y="392" class="m b" font-size="26" fill="{BLUE if num else INK}">{esc(val)}</text>'
write("window.svg", W, H, f"About This Developer: {OWNER}, full-stack engineer. {total} contributions, {followers} followers, top language {top_langs[0] if top_langs else ''}.", b)

# ---------- 2. pills ----------
def pill(name, label, fill, ink, w):
    body = f'<rect x="3" y="3" width="{w - 6}" height="52" rx="26" fill="{fill}" stroke="{INK}" stroke-width="2"/>'
    body += f'<rect x="24" y="23" width="12" height="12" fill="{ink if fill != BG else BLUE}"/>'
    body += f'<text x="52" y="38" class="m b" font-size="20" fill="{ink}">{esc(label)}</text>'
    write(name, w, 58, label, body)
pill("pill-handle.svg", f"@{OWNER}", BLUE, "#0b1020", 270)
pill("pill-repos.svg", "Repositories", BG, INK, 270)

# ---------- 3. section headers ----------
def header(name, label, right):
    h = 56
    body = f'<rect x="1.5" y="1.5" width="997" height="{h - 3}" rx="14" fill="{BG}" stroke="{INK}" stroke-opacity=".85" stroke-width="2"/>'
    body += stripes(18, 40, 28, n=3, gap=5, op=.5)
    body += f'<text x="62" y="34" class="m b" font-size="18" fill="{INK}">{esc(label)}</text>'
    lw = len(label) * 10.8
    body += stripes(62 + lw + 20, 980 - len(right) * 8.4 - 24, 28, n=3, gap=5, op=.3)
    body += f'<text x="978" y="33" text-anchor="end" class="m" font-size="14" fill="{MUTED}">{esc(right)}</text>'
    write(name, 1000, h, label, body)
header("h-stack.svg", "[01] TECH STACK", f"@{OWNER}")
header("h-activity.svg", "[02] CONTRIBUTION ACTIVITY", f"@{OWNER}")

# ---------- 4. stack window ----------
icon_dir = os.path.join(ROOT, "scripts/node_modules/simple-icons/icons")
def icon_path(slug):
    p = os.path.join(icon_dir, slug + ".svg")
    if not os.path.exists(p):
        return None
    m = re.search(r' d="([^"]+)"', open(p).read())
    return m.group(1) if m else None

groups = [
    ("LANGUAGES", [("TypeScript", "typescript"), ("JavaScript", "javascript"), ("Python", "python"), ("Dart", "dart")]),
    ("FRONTEND", [("React", "react"), ("Next.js", "nextdotjs"), ("Vite", "vite"), ("Tailwind CSS", "tailwindcss"), ("Three.js", "threedotjs"), ("Framer Motion", "framer")]),
    ("MOBILE", [("Flutter", "flutter"), ("React Native", "react"), ("Expo", "expo")]),
    ("BACKEND", [("Node.js", "nodedotjs"), ("Express", "express"), ("FastAPI", "fastapi"), ("Flask", "flask"), ("Puppeteer", "puppeteer")]),
    ("DATA", [("Supabase", "supabase"), ("PostgreSQL", "postgresql"), ("Prisma", "prisma"), ("SQLAlchemy", "sqlalchemy"), ("Redis", "redis"), ("Pandas", "pandas")]),
    ("AI", [("Gemini API", "googlegemini"), ("PyTorch", "pytorch"), ("Transformers", "huggingface")]),
    ("TOOLING", [("Docker", "docker"), ("Git", "git"), ("GitHub", "github"), ("Razorpay", "razorpay")]),
]
row_h = 48
SH = 38 + 24 + len(groups) * row_h + 14
b = window(4, 2, 990, SH - 8, "Tech Stack", right=f"{sum(len(g[1]) for g in groups)} items")
y = 38 + 2 + 22
for label, items in groups:
    b += f'<text x="34" y="{y + 22}" class="m b" font-size="12" letter-spacing="2" fill="{BLUE}">{label}</text>'
    x = 170
    for name, slug in items:
        w = 50 + len(name) * 7.8
        p = icon_path(slug)
        b += f'<rect x="{x}" y="{y}" width="{w:.1f}" height="32" fill="{BG}" stroke="{INK}" stroke-opacity=".55" stroke-width="1.5"/>'
        if p:
            b += f'<path d="{p}" transform="translate({x + 12} {y + 8}) scale({16 / 24})" fill="{INK}"/>'
        b += f'<text x="{x + 38}" y="{y + 21}" class="m" font-size="13" fill="{INK}">{esc(name)}</text>'
        x += w + 10
    y += row_h
write("stack.svg", 1000, SH, "Tech stack: " + ", ".join(n for _, it in groups for n, _ in it), b)

# ---------- 5. space shooter ----------
PITCH, CELL = 16, 13
x0, y0 = 98, 74
levels = []
cells = []  # (col, row, count)
for ci, w in enumerate(weeks):
    for d in w["contributionDays"]:
        if d["date"] > today:
            continue
        c = d["contributionCount"]
        cells.append((ci, d["weekday"], c))
mx = max([c for _, _, c in cells] + [1])
def level(c):
    if c <= 0: return None
    if c >= max(8, mx * 0.8) and c >= 8: return 3
    if c >= 4: return 2
    if c >= 2: return 1
    return 0
targets = [(ci, wd, c) for ci, wd, c in cells if c > 0][-24:]
D = 1.6
T = max(len(targets) * D + 3, 6)
SW, SHH = 1000, 330
body = window(4, 2, 992, SHH - 8, "Space Shooter", right=f"@{OWNER} · LIVE")
for lab, wd in (("MON", 1), ("WED", 3), ("FRI", 5)):
    body += f'<text x="{x0 - 14}" y="{y0 + wd * PITCH + 11}" text-anchor="end" class="m" font-size="11" fill="{MUTED}">{lab}</text>'
tset = {(ci, wd) for ci, wd, _ in targets}
tinfo = {}
for ci, wd, c in cells:
    cx, cy = x0 + ci * PITCH, y0 + wd * PITCH
    lv = level(c)
    fill = SOFT if lv is None else LEVELS[lv]
    if (ci, wd) in tset:
        i = [(a, b2) for a, b2, _ in targets].index((ci, wd))
        s0 = 1 + i * D
        th = (s0 + 0.5 + 0.55) / T
        tinfo[i] = (cx, cy, th)
        body += (f'<rect x="{cx}" y="{cy}" width="{CELL}" height="{CELL}" fill="{fill}"><animate attributeName="opacity" dur="{T}s" repeatCount="indefinite" '
                 f'values="1;1;0.1;0.1;1" keyTimes="0;{th:.4f};{th + 0.002:.4f};{(T - 0.6) / T:.4f};1"/></rect>')
    else:
        body += f'<rect x="{cx}" y="{cy}" width="{CELL}" height="{CELL}" fill="{fill}"/>'
ship_y = y0 + 7 * PITCH + 34
body += f'<line x1="{x0}" x2="{x0 + 53 * PITCH}" y1="{ship_y + 34}" y2="{ship_y + 34}" stroke="{INK}" stroke-opacity=".35" stroke-dasharray="1 5" stroke-linecap="round"/>'
# ship x keyframes
if targets:
    kt, kv = [0.0], [tinfo[0][0] - 4]
    for i in range(len(targets)):
        cx = tinfo[i][0] - 4
        s0 = 1 + i * D
        kt += [(s0 + 0.45) / T, (s0 + 1.15) / T]; kv += [cx, cx]
    kt.append(1.0); kv.append(tinfo[0][0] - 4)
    ship = (f'<g><animateTransform attributeName="transform" type="translate" dur="{T}s" repeatCount="indefinite" '
            f'values="{";".join(f"{v:.1f} 0" for v in kv)}" keyTimes="{";".join(f"{k:.4f}" for k in kt)}"/>'
            f'<path d="M13 0 L26 16 H19 V26 H7 V16 H0 Z" transform="translate(0 {ship_y})" fill="{BG}" stroke="{INK}" stroke-width="2" stroke-linejoin="miter"/>'
            f'<rect x="11" y="{ship_y + 14}" width="4" height="4" fill="{BLUE}"/></g>')
    bullets = ""
    for i in range(len(targets)):
        cx, cy, th = tinfo[i]
        s0 = 1 + i * D
        tf = (s0 + 0.5) / T
        bullets += (f'<rect x="{cx + CELL / 2 - 1.5:.1f}" y="{ship_y}" width="3" height="10" fill="{YELLOW}" opacity="0">'
                    f'<animate attributeName="opacity" dur="{T}s" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;{tf:.4f};{th:.4f};{th + 0.002:.4f};1"/>'
                    f'<animate attributeName="y" dur="{T}s" repeatCount="indefinite" values="{ship_y};{ship_y};{cy + CELL};{cy + CELL};{cy + CELL}" keyTimes="0;{tf:.4f};{th:.4f};{th + 0.002:.4f};1"/></rect>')
    body += bullets + ship
body += f'<rect x="{x0 - 76}" y="{SHH - 54}" width="10" height="10" fill="{BLUE}"/>'
body += f'<text x="{x0 - 58}" y="{SHH - 45}" class="m b" font-size="12" letter-spacing="1" fill="{MUTED}">PAST YEAR · {len(targets)} TARGETS</text>'
body += f'<text x="760" y="{SHH - 45}" text-anchor="end" class="m b" font-size="12" fill="{INK}">SCORE {total}</text>'
body += f'<text x="798" y="{SHH - 45}" class="m" font-size="12" fill="{MUTED}">LESS</text>'
for i, col in enumerate([SOFT] + LEVELS):
    body += f'<rect x="{838 + i * 16}" y="{SHH - 55}" width="12" height="12" fill="{col}" stroke="{INK}" stroke-opacity=".2"/>'
body += f'<text x="{838 + 5 * 16 + 4}" y="{SHH - 45}" class="m" font-size="12" fill="{MUTED}">MORE</text>'
write("shooter.svg", SW, SHH, f"Contribution graph as a space shooter. {total} contributions in the past year.", body)

print({"total": total, "followers": followers, "streak": current, "longest": longest, "langs": top_langs, "targets": len(targets)})
