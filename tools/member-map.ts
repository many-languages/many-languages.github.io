// Refreshes the member map on the homepage. GitHub runs it once a month, see
// .github/workflows/member-map.yml. To run it yourself, from the main folder:
//
//   quarto run tools/member-map.ts
//
// It reads the public totals per country from the ManyLanguages dashboard,
// saves them in tools/members.json and redraws _member-map.html.
// The text around the map is translated: see TRANSLATING.md and tools/translate.lua.
// Add --offline to redraw from tools/members.json without contacting the dashboard.

const DASHBOARD = "https://shiny.thedoomlab.com/psadata/ManyLanguagesMap/";
const DATA = "tools/members.json";
const LAND = "tools/member-map-land.json";
const OUTPUT = "_member-map.html";

// The dashboard lists some places under two names. They are added together.
const SAME_PLACE: Record<string, string> = {
  "Türkiye": "Turkey",
  "Hong Kong SAR China": "Hong Kong",
};
// A petal's area stands for its members. This is the radius of one member.
const UNIT = 4.6;
// Places inside these limits are drawn on the enlarged map of Europe.
const EUROPE = { south: 34, north: 71, west: -12, east: 46 };
// Named on the world map, if they have members. Everything else has a pop-up label.
const LABEL_FROM = 4;

interface Place { name: string; code?: string; lat: number; lon: number; members: number }
interface Data { date: string; members: number; shown: number; stated: number; byEmail: number; europe: number; places: Place[] }
interface Land { center: [number, number]; scale: number; x: number; y: number; width: number; land: string }
interface Petal extends Place { x: number; y: number; r: number }

const inEurope = (p: Place) => p.lat > EUROPE.south && p.lat < EUROPE.north && p.lon > EUROPE.west && p.lon < EUROPE.east;

// Country codes let the browser show the names in the language of the page.
const CODES: Record<string, string> = { Turkey: "TR" };
for (const style of ["long", "short"] as const) {
  const names = new Intl.DisplayNames(["en"], { type: "region", style, fallback: "none" });
  const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  for (const a of letters) for (const b of letters) {
    const name = names.of(a + b);
    if (name && new Intl.Locale("und", { region: a + b }).region === a + b) CODES[name] ??= a + b;
  }
}

// The dashboard is an R Shiny app. It sends its data over a WebSocket once
// the browser has said which outputs are visible.
function readDashboard(): Promise<Record<string, any>> {
  const id = crypto.randomUUID().replaceAll("-", ""); // the dashboard refuses an id it has seen before
  const url = DASHBOARD.replace("https", "wss") + `__sockjs__/n=${id.slice(0, 18)}/000/${id.slice(-8)}/websocket`;
  const visible = { ".clientdata_output_user_map_hidden": false, ".clientdata_output_user_map_width": 1000,
    ".clientdata_output_user_map_height": 400, ".clientdata_output_map_note_hidden": false };
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const values: Record<string, any> = {};
    const timer = setTimeout(() => finish(new Error("The dashboard sent no map within 30 seconds.")), 30000);
    const finish = (error?: Error) => {
      clearTimeout(timer);
      socket.close();
      error ? reject(error) : resolve(values);
    };
    socket.onerror = () => finish(new Error("Could not connect to " + DASHBOARD));
    socket.onmessage = ({ data }) => {
      if (data === "o") {
        socket.send(JSON.stringify(["0#0|o|"]));
        socket.send(JSON.stringify(["1#0|m|" + JSON.stringify({ method: "init", data: visible })]));
      }
      if (data[0] === "c") finish(new Error("The dashboard closed the connection: " + data));
      if (data[0] !== "a") return;
      for (const frame of JSON.parse(data.slice(1))) {
        const text = frame.split("|m|")[1];
        if (text) Object.assign(values, JSON.parse(text).values);
      }
      if (values.user_map && values.map_note) finish();
    };
  });
}

async function readWithRetries(tries = 3): Promise<Record<string, any>> {
  for (let i = 1; ; i++) {
    try {
      return await readDashboard();
    } catch (error) {
      if (i === tries) throw error;
      console.log(`${(error as Error).message} Trying again.`);
      await new Promise((wait) => setTimeout(wait, 10000));
    }
  }
}

function parse(values: Record<string, any>): Data {
  const markers = values.user_map.x.calls.find((c: any) => c.method === "addCircleMarkers");
  const labels: string[] = markers.args.flat().filter((v: unknown) => typeof v === "string" && v.includes("Members:"));
  const places = new Map<string, Place>();
  labels.forEach((label, i) => {
    const [, country, members] = label.replace(/<[^>]*>/g, "").match(/Country:\s*(.+?)\s*Members:\s*(\d+)/)!;
    const name = SAME_PLACE[country] ?? country;
    const place = places.get(name) ?? { name, code: CODES[name], lat: markers.args[0][i], lon: markers.args[1][i], members: 0 };
    place.members += Number(members);
    places.set(name, place);
  });
  const note = values.map_note.match(/shows (\d+) of our (\d+) members: (\d+) told .*? (\d+) are placed/);
  if (!note) throw new Error("The note under the dashboard's map has changed: " + values.map_note);
  const [shown, members, stated, byEmail] = note.slice(1).map(Number);
  const list = [...places.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
  const sum = list.reduce((n, p) => n + p.members, 0);
  if (!sum) throw new Error("The dashboard shows no members.");
  if (sum !== shown) throw new Error(`The countries add up to ${sum} members, but the dashboard says ${shown}.`);
  return { date: new Date().toISOString().slice(0, 10), members, shown, stated, byEmail,
    europe: list.filter(inEurope).reduce((n, p) => n + p.members, 0), places: list };
}

const rad = Math.PI / 180;

function equalEarth(lon: number, lat: number, land: Land): [number, number] {
  const m = Math.sqrt(3) / 2, l = Math.asin(m * Math.sin(lat * rad)), l2 = l * l, l6 = l2 ** 3;
  const turn = ((lon - land.center[0] + 540) % 360 - 180) * rad;
  const x = turn * Math.cos(l) / (m * (1.340264 - 3 * 0.081106 * l2 + l6 * (7 * 0.000893 + 9 * 0.003796 * l2)));
  const y = l * (1.340264 - 0.081106 * l2 + l6 * (0.000893 + 0.003796 * l2));
  return [land.x + x * land.scale, land.y - y * land.scale];
}

function azimuthal(lon: number, lat: number, land: Land): [number, number] {
  const turn = (lon - land.center[0]) * rad, a = lat * rad, c = land.center[1] * rad;
  const k = Math.sqrt(2 / (1 + Math.sin(c) * Math.sin(a) + Math.cos(c) * Math.cos(a) * Math.cos(turn)));
  return [land.x + k * Math.cos(a) * Math.sin(turn) * land.scale,
    land.y - k * (Math.cos(c) * Math.sin(a) - Math.sin(c) * Math.cos(a) * Math.cos(turn)) * land.scale];
}

// Moves petals apart until they no longer overlap, staying close to their country.
function spread(petals: Petal[], width: number, height: number): Petal[] {
  const home = petals.map(({ x, y }) => ({ x, y }));
  for (let step = 0; step < 600; step++) {
    if (step < 400) petals.forEach((p, i) => { p.x += (home[i].x - p.x) * 0.04; p.y += (home[i].y - p.y) * 0.04; });
    for (let i = 0; i < petals.length; i++) {
      for (let j = i + 1; j < petals.length; j++) {
        const a = petals[i], b = petals[j];
        const dx = b.x - a.x || 0.01, dy = b.y - a.y || 0.01, gap = Math.hypot(dx, dy), overlap = a.r + b.r + 2.5 - gap;
        if (overlap <= 0) continue;
        const share = b.r ** 2 / (a.r ** 2 + b.r ** 2); // the smaller petal moves more
        a.x -= dx / gap * overlap * share; a.y -= dy / gap * overlap * share;
        b.x += dx / gap * overlap * (1 - share); b.y += dy / gap * overlap * (1 - share);
      }
    }
    for (const p of petals) {
      p.x = Math.min(width - p.r, Math.max(p.r, p.x));
      p.y = Math.min(height - p.r, Math.max(p.r, p.y));
    }
  }
  return petals;
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const n1 = (n: number) => +n.toFixed(1);
const code = (p: Place) => p.code ? ` data-region="${p.code}"` : "";

// The name goes to the right of the petal, or to the left if something is in the way there.
function drawName(p: Petal, all: Petal[], width: number): string {
  const start = p.x + p.r + 6, end = start + p.name.length * 8.5;
  const blocked = end > width || all.some((q) => q !== p && q.x + q.r > start && q.x - q.r < end && Math.abs(q.y - p.y) < q.r + 8);
  return `<text class="name"${code(p)} x="${n1(blocked ? -p.r - 6 : p.r + 6)}" y="5"${blocked ? ' text-anchor="end"' : ""}>${escape(p.name)}</text>`;
}

function drawPetal(p: Petal, name = ""): string {
  const r = n1(p.r), size = n1(Math.min(p.r * 0.8, 20));
  const number = p.members > 10 ? `<text class="number${p.members < 20 ? " small" : ""}" y="${n1(size * 0.35)}" font-size="${size}">${p.members}</text>` : "";
  return `<g transform="translate(${n1(p.x)} ${n1(p.y)})" data-label="${escape(p.name)}"${code(p)} data-count="${p.members}">` +
    `<g class="petal"><circle class="hit" r="${Math.max(r, 14)}"/><path d="M0 ${r}H-${r}V0A${r} ${r} 0 1 1 0 ${r}Z"/>${number}</g>${name}</g>`;
}

function draw(data: Data, base: { height: number; world: Land; europe: Land }): string {
  const { world, europe, height } = base;
  const place = (project: typeof equalEarth, land: Land) => (p: Place): Petal => {
    const [x, y] = project(p.lon, p.lat, land);
    return { ...p, x, y, r: UNIT * Math.sqrt(p.members) };
  };
  const near = data.places.filter(inEurope);
  const petals = {
    world: spread(data.places.filter((p) => !inEurope(p)).map(place(equalEarth, world)), world.width, height),
    europe: spread(near.map(place(azimuthal, europe)), europe.width, height),
  };
  const big = (a: Petal, b: Petal) => b.r - a.r;
  const [left, top] = equalEarth(EUROPE.west, EUROPE.north, world);
  const [right, bottom] = equalEarth(EUROPE.east, EUROPE.south, world);
  const frame = `<path class="frame" d="M${n1(left)} ${n1(bottom)}V${n1(top + 14)}a14 14 0 0 1 14 -14H${n1(right - 14)}a14 14 0 0 1 14 14V${n1(bottom - 14)}a14 14 0 0 1 -14 14Z"/>`;

  return `<!-- Made by tools/member-map.ts. Do not edit by hand: run "quarto run tools/member-map.ts" to refresh it. -->
<div class="member-map" dir="ltr" data-members="[[map_members]]">
<figure class="member-world">
<svg viewBox="0 0 ${world.width} ${height}" role="img" aria-label="[[map_label]]">
<path class="land" d="${world.land}"/>
${frame}
${petals.world.sort(big).map((p) => drawPetal(p, p.members >= LABEL_FROM ? drawName(p, petals.world, world.width) : "")).join("\n")}
</svg>
</figure>
<figure class="member-europe">
<svg viewBox="0 0 ${europe.width} ${height}" role="img" aria-label="[[map_europe]]">
<path class="land" d="${europe.land}"/>
${petals.europe.sort(big).map((p) => drawPetal(p)).join("\n")}
</svg>
<figcaption>[[map_europe]]</figcaption>
</figure>
<div class="member-tip" hidden></div>
</div>
<p class="member-note">[[map_note]] [[map_updated]]</p>
<details class="member-list">
<summary>[[map_list]]</summary>
<ul>
${data.places.map((p) => `<li><span${code(p)}>${escape(p.name)}</span> <span>${p.members}</span></li>`).join("\n")}
</ul>
</details>
<script>
(() => {
  const map = document.querySelector(".member-map"), tip = map.querySelector(".member-tip");
  // Names of countries and the date in the language of the page
  const lang = document.documentElement.lang || "en";
  if (!lang.startsWith("en")) {
    const names = new Intl.DisplayNames([lang], { type: "region", style: "short" });
    document.querySelectorAll(".map [data-region]").forEach((place) => {
      const name = names.of(place.dataset.region);
      if (place.dataset.label) place.dataset.label = name; else place.textContent = name;
    });
    const list = document.querySelector(".member-list ul"), order = new Intl.Collator(lang);
    list.append(...[...list.children].sort((a, b) => order.compare(a.firstChild.textContent, b.firstChild.textContent)));
  }
  document.querySelectorAll(".member-note time").forEach((time) => {
    time.textContent = new Date(time.dateTime + "T12:00:00Z").toLocaleDateString(lang === "en" ? "en-US" : lang + "-u-nu-latn", { dateStyle: "long", timeZone: "UTC" });
  });
  const hide = () => { tip.hidden = true; };
  const show = (event) => {
    const petal = event.target.closest("[data-label]");
    if (!petal) return hide();
    const name = document.createElement("strong");
    name.textContent = petal.dataset.label;
    tip.replaceChildren(name, map.dataset.members.replace("{n}", petal.dataset.count));
    tip.hidden = false;
    const box = map.getBoundingClientRect(), at = petal.querySelector("path").getBoundingClientRect();
    const middle = at.left + at.width / 2 - box.left, half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(box.width - half, middle)) + "px";
    tip.style.top = at.top - box.top + "px";
  };
  map.addEventListener("pointerover", show);
  map.addEventListener("pointerdown", show);
  map.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") hide(); });
  document.addEventListener("pointerdown", (event) => { if (!map.contains(event.target)) hide(); });
})();
</script>
`;
}

const base = JSON.parse(await Deno.readTextFile(LAND));
if (!Deno.args.includes("--offline")) {
  await Deno.writeTextFile(DATA, JSON.stringify(parse(await readWithRetries()), null, 1) + "\n");
}
const data: Data = JSON.parse(await Deno.readTextFile(DATA));
await Deno.writeTextFile(OUTPUT, draw(data, base));
console.log(`Drew ${data.shown} members in ${data.places.length} countries and regions, as of ${data.date}.`);
Deno.exit();
