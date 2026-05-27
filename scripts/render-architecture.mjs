import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "c4");

fs.mkdirSync(outDir, { recursive: true });

write("context.svg", renderContextView());
write("container.svg", renderContainerView());
write("component-browser-app.svg", renderComponentView());

console.log("Rendered docs/c4/context.svg");
console.log("Rendered docs/c4/container.svg");
console.log("Rendered docs/c4/component-browser-app.svg");

function write(file, svg) {
  fs.writeFileSync(path.join(outDir, file), svg, "utf8");
}

function renderContextView() {
  const svg = baseSvg({
    width: 1280,
    height: 720,
    title: "C4 Level 1 - System Context",
    subtitle: "Scope: who uses the Pitchwire collaboration prototype and where PubNub fits.",
    desc: "System context diagram for the Pitchwire PubNub collaboration prototype. PubNub is emphasized as the realtime collaboration service."
  });

  card(svg, node(450, 150, 380, 150, "Pitchwire Collaboration Prototype", "Software System", [
    "Standalone Next.js prototype for",
    "live press release review."
  ]));
  card(svg, node(72, 145, 260, 105, "Customer", "Person", ["Edits draft and approves changes."]));
  card(svg, node(72, 330, 260, 105, "Editorial Reviewer", "Person", ["Reviews draft and collaborates live."]));
  card(svg, pubnubNode(955, 132, 270, 150, "PubNub", "External System", [
    "Release-scoped Pub/Sub",
    "Native Presence + mirror",
    "Access Manager tokens"
  ]));
  card(svg, node(955, 335, 270, 105, "OpenAI", "External System", ["Structured editorial suggestions."]));
  card(svg, node(450, 515, 380, 110, "Pitchwire", "Production System", [
    "Release, media, billing, and audit",
    "source of truth."
  ], { dashed: true, icon: "db" }));

  edge(svg, "M332,198 C382,198 400,211 450,225", "edits and approves", "HTTPS", 390, 174);
  edge(svg, "M332,383 C392,365 405,306 450,262", "reviews live", "HTTPS", 390, 353);
  edge(svg, "M830,215 C880,200 910,188 955,197", "realtime collaboration", "PubNub SDK", 895, 165, { pubnub: true, w: 232 });
  edge(svg, "M830,255 C890,290 920,332 955,380", "requests AI suggestions", "HTTPS", 904, 316, { w: 220 });
  edge(svg, "M640,300 L640,515", "accepted draft commit", "Pitchwire API", 720, 406, { dashed: true, w: 210 });

  legend(svg, 72, 656, 1136, [
    ["neutral node", "system/person/service"],
    ["pubnub node", "PubNub capability"],
    ["pubnub line", "realtime path"],
    ["neutral line", "API or product path"]
  ]);

  return closeSvg(svg);
}

function renderContainerView() {
  const svg = baseSvg({
    width: 1280,
    height: 820,
    title: "C4 Level 2 - Container View",
    subtitle: "Scope: runtime containers in the prototype, with PubNub isolated as the managed realtime layer.",
    desc: "Container diagram for the Pitchwire PubNub collaboration prototype."
  });

  scope(svg, 300, 122, 650, 560, "Pitchwire Collaboration Prototype", "Next.js prototype runtime");
  card(svg, node(60, 198, 190, 92, "Customer", "Person", ["Uses review room."]));
  card(svg, node(60, 395, 190, 92, "Reviewer", "Person", ["Adds suggestions."]));
  card(svg, node(360, 205, 245, 126, "Browser App", "Container: React, Tiptap, Yjs", [
    "Shared editor, presence UI,",
    "event inspector, PubNub SDK."
  ]));
  card(svg, node(665, 205, 245, 126, "Next.js API Routes", "Container: route handlers", [
    "Token grant, AI reviewer,",
    "and snapshot endpoints."
  ]));
  database(svg, 392, 475, 180, 126, "Demo Snapshot Store", "Container: in-memory", ["Reload convenience only."]);
  card(svg, pubnubNode(1010, 168, 225, 142, "PubNub", "Managed realtime service", [
    "Channels, native Presence,",
    "Access Manager, replay paths."
  ]));
  card(svg, node(1010, 360, 225, 100, "OpenAI", "External service", ["Editorial suggestions."]));
  database(svg, 1010, 548, 225, 115, "Pitchwire", "Production system", ["Future durable source of truth."], { dashed: true });

  edge(svg, "M250,244 L360,266", "uses review room", "HTTPS", 305, 224);
  edge(svg, "M250,441 L360,292", "uses review room", "HTTPS", 306, 384);
  edge(svg, "M605,268 L665,268", "token / AI / snapshot", "HTTPS / JSON", 635, 246, { w: 190 });
  edge(svg, "M605,236 C748,145 884,132 1010,218", "collaboration messages", "PubNub SDK", 804, 140, { pubnub: true, w: 220 });
  edge(svg, "M910,246 C950,240 972,232 1010,226", "grant scoped token", "Access Manager", 966, 210, { pubnub: true, w: 200 });
  edge(svg, "M910,302 C970,326 988,368 1010,406", "request suggestions", "HTTPS", 966, 350, { w: 190 });
  edge(svg, "M690,331 C650,426 594,500 572,530", "demo snapshot", "in-process", 655, 448, { w: 170 });
  edge(svg, "M910,330 C982,420 1004,530 1010,592", "future commit", "Pitchwire API", 970, 500, { dashed: true, w: 170 });

  legend(svg, 60, 736, 1160, [
    ["neutral node", "prototype or supporting system"],
    ["pubnub node", "PubNub managed layer"],
    ["pubnub line", "realtime/token path"],
    ["neutral line", "HTTPS or local path"]
  ]);

  return closeSvg(svg);
}

function renderComponentView() {
  const svg = baseSvg({
    width: 1900,
    height: 1320,
    title: "C4 Level 3 - Browser App Component View",
    subtitle: "Scope: components in one browser tab, with the current PubNub integrations shown explicitly.",
    desc: "Component architecture diagram for the Pitchwire PubNub collaboration prototype. PubNub is emphasized as the realtime layer for release-scoped channels, native Presence, Access Manager tokens, activity, suggestions, and future notification or replay paths."
  });

  scope(svg, 60, 135, 600, 1035, "Browser App container", "React client in a customer or reviewer browser tab");
  scope(svg, 720, 135, 520, 1035, "PubNub realtime layer", "Browser SDK adapter plus managed PubNub services", { pubnub: true });
  scope(svg, 1300, 135, 540, 1035, "Supporting services", "Server-side APIs, AI, snapshot, and future source of truth");

  card(svg, node(110, 225, 500, 130, "ReviewRoomClient", "React orchestration component", [
    "Bootstraps persona, token,",
    "provider lifecycle, and panels."
  ]));
  card(svg, node(95, 425, 245, 126, "Tiptap Editor", "Collaborative editor UI", [
    "Rich text surface bound",
    "to shared Yjs state."
  ]));
  card(svg, node(365, 425, 245, 126, "Review Panels", "React UI components", [
    "Suggestions, activity,",
    "and reviewer actions."
  ]));
  card(svg, node(110, 625, 500, 126, "Y.Doc", "Yjs CRDT document", [
    "Converges concurrent customer",
    "and reviewer edits."
  ]));
  card(svg, node(95, 850, 245, 130, "Presence UI", "Presence strip + overlay", [
    "Shows active role, pointer,",
    "caret, and typing state."
  ]));
  card(svg, node(365, 850, 245, 130, "Event Inspector", "Realtime event panel", [
    "Shows event type, channel,",
    "sender, and payload summary."
  ]));

  card(svg, pubnubNode(775, 225, 410, 156, "PubNubYjsProvider", "Yjs provider + PubNub JS SDK", [
    "Encodes Yjs updates,",
    "filters self/duplicate events,",
    "and publishes typed messages."
  ]));
  card(svg, pubnubNode(765, 510, 430, 430, "PubNub Managed Service", "Realtime product layer", [
    "Access Manager: scoped user tokens",
    "Pub/Sub: release.<id>.doc",
    "Presence mirror: release.<id>.presence",
    "Comments: release.<id>.comments",
    "Activity: release.<id>.activity",
    "Native Presence: doc-pnpres state",
    "Future: notifications and short replay"
  ]));
  card(svg, pubnubNode(775, 995, 410, 126, "Native Presence State", "setState + hereNow + -pnpres", [
    "Mouse page position, editor",
    "caret, and typing identity."
  ]));

  card(svg, node(1360, 225, 420, 126, "Next.js API Routes", "Route-handler container", [
    "Token route, AI reviewer,",
    "and demo snapshot endpoints."
  ]));
  card(svg, node(1360, 420, 420, 132, "PubNub Token Route", "Server-side Access Manager grant", [
    "Uses secret key server-side;",
    "browser receives scoped token."
  ]));
  card(svg, node(1320, 625, 260, 132, "AI Reviewer API", "Next.js route", [
    "Builds guarded prompt",
    "and JSON schema request."
  ]));
  card(svg, node(1600, 625, 220, 132, "OpenAI", "External AI service", [
    "Returns structured",
    "editorial suggestions."
  ]));
  database(svg, 1320, 850, 260, 132, "Snapshot Store", "In-memory demo state", [
    "Hydrates late joiners",
    "during local prototype."
  ]);
  database(svg, 1600, 850, 220, 132, "Pitchwire", "Future API + Postgres", [
    "Future durable source of truth",
    "for release content and audit."
  ], { dashed: true });

  edge(svg, "M610,278 C610,150 650,115 720,115 H1275 V278 H1360", "token, AI, snapshot", "HTTPS / JSON", 985, 110, { w: 240 });
  edge(svg, "M610,290 H775", "connects adapter", "TypeScript calls", 690, 252, { pubnub: true, w: 150 });
  edge(svg, "M232,355 V425", "renders editor", "React props", 232, 392, { w: 150 });
  edge(svg, "M490,355 V425", "feeds panels", "React state", 490, 392, { w: 145 });
  edge(svg, "M232,551 V625", "document edits", "Yjs binding", 232, 590, { w: 155 });
  edge(svg, "M610,688 H690 V315 H775", "binary doc updates", "Yjs update API", 710, 595, { pubnub: true, w: 195 });
  edge(svg, "M490,551 H635 V915 H610", "suggestions + activity", "React state", 570, 805, { w: 185 });
  edge(svg, "M235,751 V850", "presence state", "React state", 235, 805, { w: 155 });
  edge(svg, "M980,381 V510", "publish / subscribe", "release channels", 980, 448, { pubnub: true, w: 205 });
  edge(svg, "M980,940 V995", "native presence", "setState / hereNow", 980, 972, { pubnub: true, w: 190 });
  edge(svg, "M1360,486 C1280,486 1268,655 1195,655", "grant scoped token", "Access Manager", 1265, 365, { pubnub: true, dashed: true, w: 150 });
  edge(svg, "M1580,690 H1600", "model call", "OpenAI API", 1590, 590, { w: 120, h: 42 });
  edge(svg, "M1780,300 H1830 V916 H1820", "future commit", "Pitchwire API", 1740, 812, { dashed: true, w: 160 });

  legend(svg, 60, 1235, 1780, [
    ["neutral node", "Pitchwire/browser node"],
    ["pubnub node", "PubNub integration or service"],
    ["pubnub line", "PubNub realtime/token path"],
    ["dashed line", "future production path"]
  ]);

  return closeSvg(svg);
}

function baseSvg({ width, height, title, subtitle, note, desc }) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">`,
    `  <title id="title">${escapeText(title)}</title>`,
    `  <desc id="desc">${escapeText(desc)}</desc>`,
    `  <defs>`,
    `    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#64748b"/></marker>`,
    `    <marker id="arrow-pubnub" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" orient="auto"><path d="M0,0 L10,5 L0,10 Z" fill="#d1133a"/></marker>`,
    `    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0f172a" flood-opacity="0.09"/></filter>`,
    `    <style>`,
    `      .bg { fill: #f8fafc; }`,
    `      .title { font: 700 30px Arial, sans-serif; fill: #0f172a; }`,
    `      .subtitle { font: 16px Arial, sans-serif; fill: #475569; }`,
    `      .note { font: 13px Arial, sans-serif; fill: #64748b; }`,
    `      .scope { fill: #ffffff; stroke: #cbd5e1; stroke-width: 2; stroke-dasharray: 10 7; }`,
    `      .scopeHeader { fill: #f1f5f9; stroke: #cbd5e1; stroke-width: 2; }`,
    `      .pubnubScope { fill: #fff7f8; stroke: #d1133a; stroke-width: 2.5; stroke-dasharray: 10 7; }`,
    `      .pubnubHeader { fill: #ffe8ed; stroke: #d1133a; stroke-width: 2.5; }`,
    `      .scopeTitle { font: 700 18px Arial, sans-serif; fill: #0f172a; }`,
    `      .scopeTitlePubNub { font: 700 18px Arial, sans-serif; fill: #9f1239; }`,
    `      .scopeSubtitle { font: 14px Arial, sans-serif; fill: #475569; }`,
    `      .node { fill: #ffffff; stroke: #94a3b8; stroke-width: 2; filter: url(#shadow); }`,
    `      .nodeDashed { fill: #ffffff; stroke: #94a3b8; stroke-width: 2; stroke-dasharray: 8 6; filter: url(#shadow); }`,
    `      .pubnubNode { fill: #fff1f3; stroke: #d1133a; stroke-width: 2.7; filter: url(#shadow); }`,
    `      .name { font: 700 18px Arial, sans-serif; fill: #0f172a; text-anchor: middle; }`,
    `      .pubnubName { font: 700 18px Arial, sans-serif; fill: #9f1239; text-anchor: middle; }`,
    `      .type { font: 13px Arial, sans-serif; fill: #475569; text-anchor: middle; }`,
    `      .descText { font: 14px Arial, sans-serif; fill: #334155; text-anchor: middle; }`,
    `      .glyph { fill: none; stroke: #64748b; stroke-width: 1.8; }`,
    `      .glyphPubNub { fill: none; stroke: #d1133a; stroke-width: 2; }`,
    `      .rel { fill: none; stroke: #64748b; stroke-width: 2.6; marker-end: url(#arrow); }`,
    `      .relDashed { fill: none; stroke: #64748b; stroke-width: 2.6; stroke-dasharray: 8 7; marker-end: url(#arrow); }`,
    `      .relPubNub { fill: none; stroke: #d1133a; stroke-width: 3.2; marker-end: url(#arrow-pubnub); }`,
    `      .relPubNubDashed { fill: none; stroke: #d1133a; stroke-width: 3.2; stroke-dasharray: 8 7; marker-end: url(#arrow-pubnub); }`,
    `      .labelBg { fill: #ffffff; stroke: #cbd5e1; stroke-width: 1.2; }`,
    `      .relLabel { font: 700 15px Arial, sans-serif; fill: #0f172a; text-anchor: middle; }`,
    `      .relTech { font: 13px Arial, sans-serif; fill: #475569; text-anchor: middle; }`,
    `      .legendTitle { font: 700 15px Arial, sans-serif; fill: #0f172a; }`,
    `      .legendText { font: 13px Arial, sans-serif; fill: #334155; }`,
    `    </style>`,
    `  </defs>`,
    `  <rect class="bg" width="${width}" height="${height}"/>`,
    `  <text x="70" y="58" class="title">${escapeText(title)}</text>`,
    `  <text x="70" y="88" class="subtitle">${escapeText(subtitle)}</text>`,
    note ? `  <text x="70" y="112" class="note">${escapeText(note)}</text>` : ""
  ].filter(Boolean);
}

function closeSvg(svg) {
  svg.push(`</svg>`);
  return `${svg.join("\n")}\n`;
}

function scope(svg, x, y, w, h, title, subtitle, options = {}) {
  const pubnub = Boolean(options.pubnub);
  const headerHeight = 72;
  svg.push(
    `  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" class="${pubnub ? "pubnubScope" : "scope"}"/>`,
    `  <rect x="${x}" y="${y}" width="${w}" height="${headerHeight}" rx="20" class="${pubnub ? "pubnubHeader" : "scopeHeader"}"/>`,
    `  <path d="M${x},${y + headerHeight} H${x + w}" stroke="${pubnub ? "#d1133a" : "#cbd5e1"}" stroke-width="2"/>`,
    `  <text x="${x + 28}" y="${y + 35}" class="${pubnub ? "scopeTitlePubNub" : "scopeTitle"}">${escapeText(title)}</text>`,
    `  <text x="${x + 28}" y="${y + 58}" class="scopeSubtitle">${escapeText(subtitle)}</text>`
  );
}

function node(x, y, w, h, name, type, lines, options = {}) {
  return { x, y, w, h, name, type, lines, ...options };
}

function pubnubNode(x, y, w, h, name, type, lines) {
  return node(x, y, w, h, name, type, lines, { pubnub: true, icon: "pubnub" });
}

function card(svg, n) {
  const cls = n.pubnub ? "pubnubNode" : n.dashed ? "nodeDashed" : "node";
  const nameCls = n.pubnub ? "pubnubName" : "name";
  svg.push(`  <g>`);
  svg.push(`    <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14" class="${cls}"/>`);
  drawGlyph(svg, n.x + 22, n.y + 18, n.pubnub ? "glyphPubNub" : "glyph", n.icon || "component");
  if (n.w >= 250) {
    componentGlyph(svg, n.x + n.w - 50, n.y + 18, n.pubnub ? "glyphPubNub" : "glyph");
  }
  svg.push(
    `    <text x="${n.x + n.w / 2}" y="${n.y + 38}" class="${nameCls}">${escapeText(n.name)}</text>`,
    `    <text x="${n.x + n.w / 2}" y="${n.y + 64}" class="type">${escapeText(n.type)}</text>`
  );
  n.lines.forEach((line, index) => {
    svg.push(`    <text x="${n.x + n.w / 2}" y="${n.y + 92 + index * 21}" class="descText">${escapeText(line)}</text>`);
  });
  svg.push(`  </g>`);
}

function database(svg, x, y, w, h, name, type, lines, options = {}) {
  card(svg, node(x, y, w, h, name, type, lines, { ...options, icon: "db" }));
  const cx = x + 42;
  const cy = y + 30;
  svg.push(
    `  <ellipse cx="${cx}" cy="${cy}" rx="18" ry="6" class="glyph"/>`,
    `  <path d="M${cx - 18},${cy} V${cy + 30} C${cx - 18},${cy + 38} ${cx + 18},${cy + 38} ${cx + 18},${cy + 30} V${cy}" class="glyph"/>`,
    `  <path d="M${cx - 18},${cy + 15} C${cx - 18},${cy + 23} ${cx + 18},${cy + 23} ${cx + 18},${cy + 15}" class="glyph"/>`
  );
}

function edge(svg, d, label, tech, x, y, options = {}) {
  const cls = options.pubnub
    ? options.dashed
      ? "relPubNubDashed"
      : "relPubNub"
    : options.dashed
      ? "relDashed"
      : "rel";
  const w = options.w || 200;
  const h = options.h || 48;
  svg.push(
    `  <path d="${d}" class="${cls}"/>`,
    `  <g>`,
    `    <rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="12" class="labelBg"/>`,
    `    <text x="${x}" y="${y - 4}" class="relLabel">${escapeText(label)}</text>`,
    `    <text x="${x}" y="${y + 16}" class="relTech">${escapeText(tech)}</text>`,
    `  </g>`
  );
}

function legend(svg, x, y, w, items) {
  svg.push(
    `  <g>`,
    `    <rect x="${x}" y="${y}" width="${w}" height="58" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.4"/>`,
    `    <text x="${x + 26}" y="${y + 34}" class="legendTitle">Legend</text>`
  );
  let cursor = x + 130;
  items.forEach(([kind, text]) => {
    if (kind === "pubnub node") {
      svg.push(`    <rect x="${cursor}" y="${y + 21}" width="22" height="16" rx="4" class="pubnubNode"/>`);
    } else if (kind === "pubnub line") {
      svg.push(`    <line x1="${cursor}" y1="${y + 29}" x2="${cursor + 48}" y2="${y + 29}" class="relPubNub"/>`);
    } else if (kind === "dashed line") {
      svg.push(`    <line x1="${cursor}" y1="${y + 29}" x2="${cursor + 48}" y2="${y + 29}" class="relDashed"/>`);
    } else if (kind === "neutral line") {
      svg.push(`    <line x1="${cursor}" y1="${y + 29}" x2="${cursor + 48}" y2="${y + 29}" class="rel"/>`);
    } else {
      svg.push(`    <rect x="${cursor}" y="${y + 21}" width="22" height="16" rx="4" class="node"/>`);
    }
    const textX = kind.includes("line") ? cursor + 62 : cursor + 34;
    svg.push(`    <text x="${textX}" y="${y + 34}" class="legendText">${escapeText(text)}</text>`);
    cursor += kind.includes("line") ? 255 : 275;
  });
  svg.push(`  </g>`);
}

function componentGlyph(svg, x, y, cls) {
  svg.push(
    `    <rect x="${x}" y="${y}" width="22" height="17" rx="3" class="${cls}"/>`,
    `    <rect x="${x - 8}" y="${y + 3}" width="10" height="5" rx="1.5" class="${cls}"/>`,
    `    <rect x="${x - 8}" y="${y + 10}" width="10" height="5" rx="1.5" class="${cls}"/>`
  );
}

function drawGlyph(svg, x, y, cls, kind) {
  if (kind === "pubnub") {
    svg.push(
      `    <circle cx="${x + 9}" cy="${y + 18}" r="5.5" class="${cls}"/>`,
      `    <circle cx="${x + 31}" cy="${y + 8}" r="5.5" class="${cls}"/>`,
      `    <circle cx="${x + 31}" cy="${y + 29}" r="5.5" class="${cls}"/>`,
      `    <path d="M${x + 14},${y + 16} L${x + 26},${y + 10} M${x + 14},${y + 20} L${x + 26},${y + 27}" class="${cls}"/>`
    );
    return;
  }
  if (kind === "db") return;
  svg.push(
    `    <rect x="${x}" y="${y + 4}" width="34" height="26" rx="5" class="${cls}"/>`,
    `    <path d="M${x + 7},${y + 12} H${x + 27} M${x + 7},${y + 19} H${x + 24} M${x + 7},${y + 26} H${x + 20}" class="${cls}"/>`
  );
}

function escapeText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
