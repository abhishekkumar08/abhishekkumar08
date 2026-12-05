import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = process.argv[2] ?? "dist";
const LOGIN = process.env.LOGIN ?? "abhishekkumar08";
const TOKEN = process.env.GITHUB_TOKEN;

const FONT = `'JetBrains Mono','SFMono-Regular',ui-monospace,Menlo,Consolas,monospace`;
const C = { bg: "#05070d", line: "#16233a", cyan: "#00e5ff", mag: "#ff2bd6", vio: "#8b5cf6", txt: "#cfe8ff", dim: "#5f7896" };
const NEON = [C.cyan, C.mag, C.vio, "#3dffa2", "#ffd23d", "#ff7a3d", "#4d7cff", "#9aa8bd"];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function gql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const body = await res.json();
  if (body.errors) throw new Error(`GitHub API: ${JSON.stringify(body.errors)}`);
  return body.data;
}

async function load() {
  if (process.env.FIXTURE) return JSON.parse(readFileSync(process.env.FIXTURE, "utf8"));
  if (!TOKEN) throw new Error("GITHUB_TOKEN is not set");

  const { user } = await gql(
    `query($login:String!){user(login:$login){createdAt followers{totalCount} pullRequests{totalCount}
      repositories(ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,first:100){totalCount
        nodes{stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}
      contributionsCollection{totalCommitContributions}}}`,
    { login: LOGIN },
  );

  const now = new Date();
  const days = new Map();
  for (let y = new Date(user.createdAt).getUTCFullYear(); y <= now.getUTCFullYear(); y++) {
    const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    const { user: u } = await gql(
      `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){
        contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`,
      { login: LOGIN, from: `${y}-01-01T00:00:00Z`, to },
    );
    for (const w of u.contributionsCollection.contributionCalendar.weeks)
      for (const d of w.contributionDays) days.set(d.date, d.contributionCount);
  }

  const langs = {};
  for (const r of user.repositories.nodes)
    for (const e of r.languages.edges) langs[e.node.name] = (langs[e.node.name] ?? 0) + e.size;

  return {
    followers: user.followers.totalCount,
    prs: user.pullRequests.totalCount,
    repos: user.repositories.totalCount,
    stars: user.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0),
    commitsYear: user.contributionsCollection.totalCommitContributions,
    days: [...days].sort(([a], [b]) => a.localeCompare(b)),
    langs,
  };
}

export function streaks(days) {
  let total = 0;
  let run = { n: 0 };
  let longest = { n: 0 };
  for (const [date, count] of days) {
    total += count;
    if (count > 0) {
      run = run.n ? { ...run, n: run.n + 1, end: date } : { n: 1, start: date, end: date };
      if (run.n > longest.n) longest = run;
    } else run = { n: 0 };
  }
  let i = days.length - 1;
  if (days[i]?.[1] === 0) i--;
  const end = days[i]?.[0];
  let current = 0;
  while (i >= 0 && days[i][1] > 0) { current++; i--; }
  return { total, longest, current: { n: current, start: days[i + 1]?.[0], end } };
}

function frame(w, h, title, body) {
  const r = 10;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${FONT}">
<defs>
<linearGradient id="neon" x1="0" x2="1"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".5" stop-color="${C.vio}"/><stop offset="1" stop-color="${C.mag}"/></linearGradient>
<linearGradient id="scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.cyan}" stop-opacity="0"/><stop offset="1" stop-color="${C.cyan}" stop-opacity=".1"/></linearGradient>
<pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="${C.line}" stroke-width=".7"/></pattern>
<filter id="glow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="box"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${r}"/></clipPath>
</defs>
<style>
.scan{animation:scan 5s linear infinite}@keyframes scan{from{transform:translateY(-80px)}to{transform:translateY(${h}px)}}
.blink{animation:blink 1.2s steps(2) infinite}@keyframes blink{50%{opacity:0}}
.in{opacity:0;animation:in .7s ease-out forwards}@keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.scan,.blink{animation:none}.in{animation:none;opacity:1}}
</style>
<g clip-path="url(#box)"><rect width="${w}" height="${h}" fill="${C.bg}"/><rect width="${w}" height="${h}" fill="url(#grid)" opacity=".6"/><rect class="scan" width="${w}" height="80" fill="url(#scan)"/></g>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${r}" fill="none" stroke="${C.line}"/>
<path d="M1 30V11a10 10 0 0 1 10-10h19M${w - 30} 1h19a10 10 0 0 1 10 10v19M${w - 1} ${h - 30}v19a10 10 0 0 1-10 10h-19M30 ${h - 1}H11a10 10 0 0 1-10-10v-19" fill="none" stroke="url(#neon)" stroke-width="2"/>
<circle class="blink" cx="28" cy="27" r="4" fill="${C.mag}"/>
<text x="42" y="31" font-size="12" letter-spacing="2.5" fill="${C.dim}">${title}</text>
<line x1="24" y1="48" x2="${w - 24}" y2="48" stroke="${C.line}"/>
${body}
</svg>
`;
}

export function statsCard(d) {
  const s = streaks(d.days);
  const year = new Date().getUTCFullYear();
  const metrics = [
    ["CONTRIBUTIONS", s.total, "all time"],
    ["COMMITS", d.commitsYear, `in ${year}`],
    ["PULL REQUESTS", d.prs, "opened"],
    ["STARS", d.stars, "earned"],
    ["REPOSITORIES", d.repos, "public"],
    ["FOLLOWERS", d.followers, "on github"],
  ];
  const cells = metrics
    .map(([label, value, sub], i) => {
      const x = 28 + (i % 3) * 172;
      const y = 70 + Math.floor(i / 3) * 84;
      return `<g class="in" style="animation-delay:${(i * 0.08).toFixed(2)}s">
<text x="${x}" y="${y + 10}" font-size="11" letter-spacing="2" fill="${C.dim}">${label}</text>
<text x="${x}" y="${y + 46}" font-size="32" font-weight="700" fill="${i % 2 ? C.mag : C.cyan}" filter="url(#glow)">${num(value)}</text>
<text x="${x}" y="${y + 64}" font-size="11" fill="${C.dim}">${sub}</text></g>`;
    })
    .join("\n");

  const R = 52;
  const circ = 2 * Math.PI * R;
  const frac = s.current.n ? Math.min(s.current.n / Math.max(s.longest.n, 1), 1) : 0;
  const off = (circ * (1 - Math.max(frac, 0.02))).toFixed(1);
  const range = (r) => (r.n ? `${day(r.start)} →` : "—");
  const rangeEnd = (r) => (r.n ? day(r.end) : "start a streak");

  const ring = `<style>.arc{stroke-dasharray:${circ.toFixed(1)};stroke-dashoffset:${circ.toFixed(1)};animation:arc 1.4s .3s ease-out forwards}@keyframes arc{to{stroke-dashoffset:${off}}}@media (prefers-reduced-motion:reduce){.arc{animation:none;stroke-dashoffset:${off}}}</style>
<line x1="548" y1="64" x2="548" y2="230" stroke="${C.line}"/>
<g transform="translate(632 148)">
<circle r="${R}" fill="none" stroke="${C.line}" stroke-width="8"/>
<circle class="arc" r="${R}" fill="none" stroke="url(#neon)" stroke-width="8" stroke-linecap="round" transform="rotate(-90)" filter="url(#glow)"/>
<text y="10" text-anchor="middle" font-size="34" font-weight="700" fill="${C.txt}">${s.current.n}</text>
<text y="30" text-anchor="middle" font-size="9" letter-spacing="2" fill="${C.dim}">DAY STREAK</text>
</g>
<g class="in" style="animation-delay:.5s" font-size="11">
<text x="706" y="88" letter-spacing="2" fill="${C.dim}">LONGEST</text>
<text x="706" y="116" font-size="24" font-weight="700" fill="${C.mag}" filter="url(#glow)">${s.longest.n}d</text>
<text x="706" y="134" fill="${C.dim}">${range(s.longest)}</text>
<text x="706" y="149" fill="${C.dim}">${rangeEnd(s.longest)}</text>
<text x="706" y="182" letter-spacing="2" fill="${C.dim}">CURRENT</text>
<text x="706" y="200" fill="${C.dim}">${range(s.current)}</text>
<text x="706" y="215" fill="${C.dim}">${rangeEnd(s.current)}</text>
</g>`;

  return frame(840, 250, "SYSTEM.TELEMETRY // @" + esc(LOGIN), cells + "\n" + ring);
}

export function langsCard(d) {
  const entries = Object.entries(d.langs).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
  const top = entries.slice(0, 7);
  const rest = entries.slice(7).reduce((s, [, v]) => s + v, 0);
  if (rest) top.push(["Other", rest]);

  const W = 792;
  let x = 24;
  const bar = top
    .map(([, v], i) => {
      const w = (v / total) * W;
      const seg = `<rect x="${x.toFixed(1)}" y="66" width="${Math.max(w - 2, 1).toFixed(1)}" height="10" fill="${NEON[i]}"/>`;
      x += w;
      return seg;
    })
    .join("");
  const legend = top
    .map(([name, v], i) => {
      const lx = 28 + (i % 4) * 198;
      const ly = 112 + Math.floor(i / 4) * 30;
      return `<g class="in" style="animation-delay:${(0.4 + i * 0.06).toFixed(2)}s"><circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${NEON[i]}" filter="url(#glow)"/>
<text x="${lx + 18}" y="${ly}" font-size="13" fill="${C.txt}">${esc(name)}</text>
<text x="${lx + 170}" y="${ly}" font-size="12" text-anchor="end" fill="${C.dim}">${((v / total) * 100).toFixed(1)}%</text></g>`;
    })
    .join("\n");

  const body = `<defs><clipPath id="grow"><rect x="24" y="60" width="0" height="22" rx="5"><animate attributeName="width" from="0" to="${W}" dur="1.2s" fill="freeze"/></rect></clipPath></defs>
<rect x="24" y="66" width="${W}" height="10" rx="5" fill="${C.line}"/>
<g clip-path="url(#grow)" filter="url(#glow)">${bar}</g>
${legend}`;
  return frame(840, 180, "LANGUAGE.MATRIX // PUBLIC REPOS", body);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = await load();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "stats.svg"), statsCard(data));
  writeFileSync(join(OUT, "langs.svg"), langsCard(data));
}
