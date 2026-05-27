import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const deprecatedProductionName = ["Wire", "Disruptor"].join(" ");

const checks = [
  {
    name: "Standalone prototype package exists",
    run: () => exists("package.json")
  },
  {
    name: "Uses PubNub SDK through an abstraction",
    run: () =>
      includes("src/lib/yjs/pubnub-provider.ts", "class PubNubYjsProvider") &&
      includes("src/lib/pubnub/client.ts", "createBrowserPubNub")
  },
  {
    name: "PubNub token user ID is used by the browser client",
    run: () =>
      includes("src/lib/pubnub/server.ts", "userId") &&
      includes("src/lib/pubnub/server.ts", "-pnpres") &&
      includes("src/lib/pubnub/client.ts", "userId: config.userId || config.user.id") &&
      includes("src/components/review/review-room-client.tsx", "userId: tokenResponse.userId")
  },
  {
    name: "Uses Yjs for collaborative document state",
    run: () =>
      includes("src/lib/yjs/pubnub-provider.ts", "Y.applyUpdate") &&
      includes("src/components/review/review-room-client.tsx", "Y.encodeStateAsUpdate")
  },
  {
    name: "Uses Tiptap for the editor surface",
    run: () =>
      includes("src/components/review/collaborative-editor.tsx", "@tiptap/react") &&
      includes("src/components/review/collaborative-editor.tsx", "Collaboration.configure")
  },
  {
    name: "AI reviewer creates suggestions, not direct document mutations",
    run: () =>
      includes("src/app/api/ai-reviewer/route.ts", "suggestions") &&
      !includes("src/app/api/ai-reviewer/route.ts", "setContent")
  },
  {
    name: "Human-controlled accept/reject path exists",
    run: () =>
      includes("src/components/review/review-room-client.tsx", "acceptSuggestion") &&
      includes("src/components/review/suggestions-panel.tsx", "Reject")
  },
  {
    name: "Event inspector exists for architecture walkthrough",
    run: () =>
      includes("src/components/review/event-inspector.tsx", "Event Stream") &&
      includes("src/components/review/review-room-client.tsx", "messages")
  },
  {
    name: "Unexpected PubNub messages are ignored",
    run: () =>
      includes("src/lib/yjs/pubnub-provider.ts", "isCollaborationMessage") &&
      includes("src/lib/yjs/pubnub-provider.ts", "isExpectedMessageChannel") &&
      includes("src/lib/yjs/pubnub-provider.ts", "actualChannel === message.channel")
  },
  {
    name: "Uses native PubNub Presence for live reviewer state",
    run: () =>
      includes("src/lib/yjs/pubnub-provider.ts", "setState") &&
      includes("src/lib/yjs/pubnub-provider.ts", "hereNow") &&
      includes("src/lib/yjs/pubnub-provider.ts", "handleNativePresence") &&
      includes("src/lib/yjs/pubnub-provider.ts", "presence: (event") &&
      includes("src/lib/yjs/pubnub-provider.ts", "withPresence: true") &&
      includes("src/lib/yjs/pubnub-provider.ts", "withHeartbeats: true") &&
      includes("src/lib/pubnub/client.ts", "heartbeatInterval")
  },
  {
    name: "Presence remains demo-visible if the PubNub keyset has Presence disabled",
    run: () =>
      includes("src/lib/yjs/pubnub-provider.ts", "channel: this.channels.presence") &&
      includes("src/lib/yjs/pubnub-provider.ts", "storeInHistory: false") &&
      includes("src/lib/yjs/pubnub-provider.ts", "hydrateNativePresence")
  },
  {
    name: "Presence state uses page-anchored mouse and typing cursor coordinates",
    run: () =>
      includes("src/lib/demo/types.ts", "pageX:") &&
      includes("src/lib/demo/types.ts", "pageY:") &&
      includes("src/lib/demo/types.ts", "caret?:") &&
      includes("src/components/review/review-room-client.tsx", "clientX + window.scrollX") &&
      includes("src/components/review/review-room-client.tsx", "handleViewportChange") &&
      includes("src/components/review/review-room-client.tsx", "getLocalPointerPosition") &&
      includes("src/components/review/review-room-client.tsx", "window.scrollY") &&
      includes("src/components/review/review-room-client.tsx", "coordsAtPos")
  },
  {
    name: "Remote presence is visible as pointer and caret UI",
    run: () =>
      includes("src/components/review/review-room-client.tsx", "PresenceOverlay") &&
      includes("src/components/review/review-room-client.tsx", "coordsAtPos(position)") &&
      includes("src/app/globals.css", ".remote-pointer") &&
      includes("src/app/globals.css", ".remote-caret")
  },
  {
    name: "Presence strip uses product role labels instead of debug coordinates",
    run: () =>
      includes("src/components/review/presence-strip.tsx", "Customer editor") &&
      includes("src/components/review/presence-strip.tsx", "Pitchwire reviewer") &&
      includes("src/components/review/presence-strip.tsx", "this window") &&
      !includes("src/components/review/presence-strip.tsx", "Math.round(state.mouse") &&
      !includes("src/components/review/presence-strip.tsx", "cursor ")
  },
  {
    name: "Event inspector explains PubNub channel architecture",
    run: () =>
      includes("src/components/review/event-inspector.tsx", "message.channel") &&
      includes("src/components/review/event-inspector.tsx", "Document edit synced") &&
      includes("src/components/review/event-inspector.tsx", "Collaborator presence updated") &&
      includes("src/lib/yjs/pubnub-provider.ts", "channel: this.channels.doc") &&
      includes("src/lib/yjs/pubnub-provider.ts", "channel: this.channels.presence") &&
      includes("src/lib/yjs/pubnub-provider.ts", "channel: this.channels.activity") &&
      includes("src/lib/yjs/pubnub-provider.ts", "channel: this.channels.comments")
  },
  {
    name: "Late-joining review windows request current Yjs state",
    run: () =>
      includes("src/lib/yjs/pubnub-provider.ts", 'type: "sync.request"') &&
      includes("src/lib/yjs/pubnub-provider.ts", "Y.encodeStateVector") &&
      includes("src/lib/yjs/pubnub-provider.ts", "Y.encodeStateAsUpdate") &&
      includes("src/lib/yjs/pubnub-provider.ts", "sync.state")
  },
  {
    name: "AI reviewer uses press-release editorial guardrails",
    run: () =>
      includes("src/app/api/ai-reviewer/route.ts", "forward-looking") &&
      includes("src/app/api/ai-reviewer/route.ts", "unsubstantiated metrics") &&
      includes("src/app/api/ai-reviewer/route.ts", "asset metadata")
  },
  {
    name: "Prototype runs without live service keys",
    run: () =>
      includes("src/lib/pubnub/server.ts", 'mode: "local"') &&
      includes("src/app/api/ai-reviewer/route.ts", 'mode: "mock"')
  },
  {
    name: "No server secret is exposed as NEXT_PUBLIC",
    run: () => !includes(".env.example", "NEXT_PUBLIC_OPENAI_API_KEY")
  },
  {
    name: "Demo script exists",
    run: () => exists("docs/demo-script.md")
  },
  {
    name: "Architecture diagram exists",
    run: () =>
      exists("docs/prototype-architecture.md") &&
      exists("docs/c4/context.svg") &&
      exists("docs/c4/container.svg") &&
      exists("docs/c4/component-browser-app.svg")
  },
  {
    name: "Architecture source uses C4 notation",
    run: () =>
      includes("docs/c4/context.mmd", "C4Context") &&
      includes("docs/c4/container.mmd", "C4Container") &&
      includes("docs/c4/component-browser-app.mmd", "C4Component")
  },
  {
    name: "Component diagram has presentation-grade architecture notation",
    run: () =>
      includes("docs/c4/component-browser-app.svg", "Browser App container") &&
      includes("docs/c4/component-browser-app.svg", "PubNub realtime layer") &&
      includes("docs/c4/component-browser-app.svg", "PubNub Managed Service") &&
      includes("docs/c4/component-browser-app.svg", "Supporting services") &&
      includes("docs/c4/component-browser-app.svg", "Legend")
  },
  {
    name: "Component diagram relationship labels are readable and separated from lines",
    run: () =>
      includes("docs/c4/component-browser-app.svg", "labelBg") &&
      includes("docs/c4/component-browser-app.svg", "font: 700 15px") &&
      includes("docs/c4/component-browser-app.svg", "publish / subscribe") &&
      includes("docs/c4/component-browser-app.svg", "grant scoped token")
  },
  {
    name: "Architecture render script exists for repeatable diagram edits",
    run: () => exists("scripts/render-architecture.mjs") && includes("package.json", "arch:render")
  },
  {
    name: "Architecture artifacts consistently use Pitchwire naming",
    run: () =>
      !includes("docs/prototype-architecture.md", deprecatedProductionName) &&
      !includes("docs/c4/context.mmd", deprecatedProductionName) &&
      !includes("docs/c4/container.mmd", deprecatedProductionName) &&
      !includes("docs/c4/context.svg", deprecatedProductionName) &&
      !includes("docs/c4/container.svg", deprecatedProductionName) &&
      !includes("docs/c4/component-browser-app.svg", deprecatedProductionName) &&
      !includes("scripts/render-architecture.mjs", deprecatedProductionName)
  },
  {
    name: "Architecture diagram visually emphasizes PubNub without competing colors",
    run: () =>
      includes("docs/c4/component-browser-app.svg", "PubNub realtime layer") &&
      includes("docs/c4/component-browser-app.svg", "PubNub Managed Service") &&
      includes("docs/c4/component-browser-app.svg", "Access Manager") &&
      includes("docs/c4/component-browser-app.svg", "#d1133a") &&
      !includes("docs/c4/component-browser-app.svg", "#2563eb") &&
      !includes("docs/c4/component-browser-app.svg", "#059669") &&
      !includes("docs/c4/component-browser-app.svg", "#7c3aed")
  },
  {
    name: "Component diagram uses reserved three-lane layout to prevent overlap",
    run: () =>
      includes("docs/c4/component-browser-app.svg", 'height="1320"') &&
      includes("docs/c4/component-browser-app.svg", 'x="60" y="135" width="600"') &&
      includes("docs/c4/component-browser-app.svg", 'x="720" y="135" width="520"') &&
      includes("docs/c4/component-browser-app.svg", 'x="1300" y="135" width="540"') &&
      includes("docs/c4/component-browser-app.svg", 'M610,278 C610,150')
  },
  {
    name: "Component diagram uses shortened labels to avoid text collisions",
    run: () =>
      includes("docs/c4/component-browser-app.svg", "PubNubYjsProvider") &&
      includes("docs/c4/component-browser-app.svg", "Tiptap Editor") &&
      includes("docs/c4/component-browser-app.svg", "Browser SDK adapter plus managed PubNub services") &&
      !includes("docs/c4/component-browser-app.svg", "PubNub Client Adapter") &&
      !includes("docs/c4/component-browser-app.svg", "CollaborativeEditor")
  },
  {
    name: "Component cards have enough vertical padding for text and symbols",
    run: () =>
      includes("docs/c4/component-browser-app.svg", 'width="500" height="130"') &&
      includes("docs/c4/component-browser-app.svg", 'width="245" height="126"') &&
      includes("docs/c4/component-browser-app.svg", 'width="410" height="156"') &&
      includes("docs/c4/component-browser-app.svg", 'width="430" height="430"') &&
      includes("scripts/render-architecture.mjs", "const headerHeight = 72")
  }
];

let failed = 0;
for (const check of checks) {
  const pass = Boolean(check.run());
  console.log(`${pass ? "PASS" : "FAIL"} ${check.name}`);
  if (!pass) failed += 1;
}

if (failed > 0) {
  console.error(`\n${failed} prototype quality check(s) failed.`);
  process.exit(1);
}

console.log("\nPrototype quality checks passed.");

function exists(file) {
  return fs.existsSync(path.join(root, file));
}

function includes(file, needle) {
  const target = path.join(root, file);
  if (!fs.existsSync(target)) return false;
  return fs.readFileSync(target, "utf8").includes(needle);
}
