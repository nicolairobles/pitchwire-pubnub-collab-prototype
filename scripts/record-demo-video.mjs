import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const baseUrl = process.env.DEMO_BASE_URL || "http://localhost:3000";
const recordingReleaseId =
  process.env.DEMO_RELEASE_ID || `rel_demo_recording_${Date.now()}`;
const outputDir = path.join(repoRoot, "artifacts", "video");
const rawDir = path.join(outputDir, "raw");
const finalWebm = path.join(outputDir, "pitchwire-pubnub-collab-demo.webm");
const cueLogPath = path.join(outputDir, "pitchwire-pubnub-collab-demo-cues.json");
const architectureSvgPath = path.join(repoRoot, "docs", "c4", "component-browser-app.svg");

const viewport = { width: 1920, height: 1080 };

const cueText = {
  intro: {
    label: "Pitchwire + PubNub Demo",
    narration:
      "Pitchwire review room: customer, reviewer, and AI, live through PubNub.",
    voiceText:
      "Pitch Wire review room: customer, reviewer, and A I, live through Pub Nub."
  },
  architecture: {
    label: "Architecture Overview",
    narration:
      "Architecture view. Browser components are left, PubNub is centered, and supporting services are on the right.",
    voiceText:
      "Architecture view. Browser components are left, Pub Nub is centered, and supporting services are on the right."
  },
  boundary: {
    label: "Responsibility Boundary",
    narration:
      "Pitchwire keeps approvals and durable state. PubNub carries collaboration events only.",
    voiceText:
      "Pitch Wire keeps approvals and durable state. Pub Nub carries collaboration events only."
  },
  demo: {
    label: "Live Demo: Customer Left, Reviewer Right",
    narration:
      "Live demo. Customer is left, reviewer is right. Both share one PubNub room.",
    voiceText:
      "Live demo. Customer is left, reviewer is right. Both share one Pub Nub room."
  },
  edit: {
    label: "Realtime Document Edit",
    narration:
      "The customer edits the draft. The reviewer sees it update without refreshing.",
    voiceText:
      "The customer edits the draft. The reviewer sees it update without refreshing."
  },
  reviewerSuggestion: {
    label: "Reviewer Suggestion Event",
    narration:
      "The reviewer adds a suggestion. It arrives as a shared review event.",
    voiceText:
      "The reviewer adds a suggestion. It arrives as a shared review event."
  },
  aiSuggestion: {
    label: "AI Reviewer Joins",
    narration:
      "The AI reviewer proposes edits. It suggests; a human still decides.",
    voiceText:
      "The A I reviewer proposes edits. It suggests; a human still decides."
  },
  accept: {
    label: "Human-Controlled Acceptance",
    narration:
      "A human accepts one edit. Both sessions converge on the same draft.",
    voiceText:
      "A human accepts one edit. Both sessions converge on the same draft."
  },
  events: {
    label: "Event Stream Proof",
    narration:
      "The event stream shows document, presence, activity, and suggestion traffic.",
    voiceText:
      "The event stream shows document, presence, activity, and suggestion traffic."
  },
  commit: {
    label: "Commit Stays In Pitchwire",
    narration:
      "Pitchwire commits the draft. PubNub coordinated the live room, not the record.",
    voiceText:
      "Pitch Wire commits the draft. Pub Nub coordinated the live room, not the record."
  },
  closing: {
    label: "Proof Point",
    narration:
      "Proof point: realtime collaboration from PubNub, with workflow ownership still in Pitchwire.",
    voiceText:
      "Proof point: realtime collaboration from Pub Nub, with workflow ownership still in Pitch Wire."
  }
};

await fs.rm(rawDir, { recursive: true, force: true });
await fs.mkdir(rawDir, { recursive: true });
await fs.rm(finalWebm, { force: true });

const architectureSvg = await fs.readFile(architectureSvgPath, "utf8");
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport,
  recordVideo: {
    dir: rawDir,
    size: viewport
  }
});

const page = await context.newPage();
const cues = [];
let startedAt = 0;

try {
  await page.setContent(createDirectorHtml({
    architectureSvg,
    baseUrl,
    releaseId: recordingReleaseId
  }), {
    waitUntil: "domcontentloaded"
  });

  startedAt = Date.now();

  await markCue(page, "intro");
  await page.waitForTimeout(4_200);

  await setScene(page, "architecture");
  await markCue(page, "architecture");
  await page.waitForTimeout(7_400);

  await markCue(page, "boundary");
  await page.waitForTimeout(6_400);

  await setScene(page, "demo");
  await setLabel(page, "Loading Live Demo");

  const customerFrame = page.frameLocator("#customer-frame");
  const reviewerFrame = page.frameLocator("#reviewer-frame");
  const customerEditor = customerFrame.locator(".review-editor");
  const reviewerEditor = reviewerFrame.locator(".review-editor");

  await customerEditor.waitFor({ state: "visible", timeout: 30_000 });
  await reviewerEditor.waitFor({ state: "visible", timeout: 30_000 });
  await expectText(customerEditor, "Acme Signal", 30_000);
  await expectText(reviewerEditor, "Acme Signal", 30_000);

  await markCue(page, "demo");
  await page.waitForTimeout(6_500);

  await markCue(page, "edit");
  await page.waitForTimeout(750);
  const customerAppFrame = await waitForAppFrame(page, customerUrl(baseUrl, recordingReleaseId));
  await focusEditorAtEnd(customerAppFrame);
  await page.keyboard.press("Enter");
  await page.keyboard.type(
    "Realtime collaboration note: customer adds launch context for the reviewer.",
    { delay: 24 }
  );
  await expectText(reviewerEditor, "Realtime collaboration note", 12_000);
  await page.waitForTimeout(3_000);

  await markCue(page, "reviewerSuggestion");
  await page.waitForTimeout(600);
  await reviewerFrame.getByRole("button", { name: "Add suggestion" }).click();
  await expectText(customerFrame.locator(".suggestion-card"), "Sharpen product positioning", 12_000);
  await page.waitForTimeout(4_300);

  await markCue(page, "aiSuggestion");
  await page.waitForTimeout(650);
  await customerFrame.getByRole("button", { name: "Ask AI Reviewer" }).click();
  await waitForSuggestionCount(customerFrame, 2, 30_000);
  await page.waitForTimeout(3_600);

  await markCue(page, "accept");
  await page.waitForTimeout(650);
  await customerFrame.getByRole("button", { name: "Accept" }).first().click();
  await expectText(customerFrame.locator(".suggestion-card.accepted"), "accepted", 12_000);
  await page.waitForTimeout(4_400);

  await markCue(page, "events");
  await expectText(customerFrame.getByLabel("Event inspector"), "suggestion.event", 12_000);
  await page.waitForTimeout(5_700);

  await markCue(page, "commit");
  await page.waitForTimeout(700);
  await customerFrame.getByRole("button", { name: "Commit draft" }).click();
  await expectText(customerFrame.getByRole("button", { name: "Committed" }), "Committed", 8_000);
  await page.waitForTimeout(4_800);

  await setScene(page, "closing");
  await markCue(page, "closing");
  await page.waitForTimeout(5_200);
} finally {
  await page.close();
  await context.close();
  await browser.close();
}

const videoFiles = await fs.readdir(rawDir);
const latestVideo = (
  await Promise.all(
    videoFiles
      .filter((file) => file.endsWith(".webm"))
      .map(async (file) => {
        const fullPath = path.join(rawDir, file);
        const stat = await fs.stat(fullPath);
        return { fullPath, mtimeMs: stat.mtimeMs };
      })
  )
).sort((a, b) => b.mtimeMs - a.mtimeMs)[0];

if (!latestVideo) {
  throw new Error("Playwright did not produce a WebM recording.");
}

await fs.copyFile(latestVideo.fullPath, finalWebm);
await fs.writeFile(
  cueLogPath,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      releaseId: recordingReleaseId,
      cues
    },
    null,
    2
  )
);

console.log(`Recorded demo video: ${finalWebm}`);
console.log(`Recorded cue log: ${cueLogPath}`);

async function markCue(page, cueId) {
  const cue = cueText[cueId];
  if (!cue) throw new Error(`Unknown cue: ${cueId}`);

  cues.push({
    id: cueId,
    startSec: Number(((Date.now() - startedAt) / 1000).toFixed(3)),
    label: cue.label,
    narration: cue.narration,
    voiceText: cue.voiceText
  });
  await setLabel(page, cue.label);
}

function createDirectorHtml({
  architectureSvg,
  baseUrl,
  releaseId
}) {
  const customer = customerUrl(baseUrl, releaseId);
  const reviewer = reviewerUrl(baseUrl, releaseId);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root {
        --ink: #172033;
        --muted: #617083;
        --line: #d8dee8;
        --bg: #f5f7fb;
        --pubnub: #e53935;
      }
      * {
        box-sizing: border-box;
      }
      body {
        margin: 0;
        overflow: hidden;
        background: var(--bg);
        color: var(--ink);
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        letter-spacing: 0;
      }
      .stage {
        position: relative;
        width: 100vw;
        height: 100vh;
        padding: 98px 48px 36px;
      }
      .chapter-label {
        position: absolute;
        left: 48px;
        top: 24px;
        min-height: 48px;
        display: flex;
        align-items: center;
        border: 1px solid rgba(229, 57, 53, 0.24);
        border-left: 5px solid var(--pubnub);
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.96);
        color: var(--ink);
        padding: 10px 18px;
        font-size: 22px;
        font-weight: 800;
        line-height: 1.15;
        box-shadow: 0 12px 30px rgba(23, 32, 51, 0.08);
        z-index: 10;
      }
      .scene {
        display: none;
        width: 100%;
        height: 100%;
      }
      .scene.active {
        display: block;
      }
      .title-card,
      .closing-card {
        height: 100%;
        display: grid;
        place-items: center;
      }
      .title-card .stack,
      .closing-card .stack {
        max-width: 1120px;
      }
      .eyebrow {
        color: var(--pubnub);
        font-size: 28px;
        font-weight: 800;
        margin-bottom: 20px;
      }
      h1 {
        margin: 0;
        font-size: 82px;
        line-height: 0.98;
        letter-spacing: 0;
      }
      .subhead {
        max-width: 980px;
        margin-top: 26px;
        color: var(--muted);
        font-size: 33px;
        line-height: 1.25;
      }
      .voice-disclosure {
        margin-top: 24px;
        color: var(--muted);
        font-size: 18px;
        font-weight: 650;
      }
      .architecture-wrap {
        height: 100%;
        display: grid;
        grid-template-rows: auto 1fr;
        gap: 20px;
      }
      .section-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 24px;
      }
      .section-title h2 {
        margin: 0;
        font-size: 38px;
      }
      .badge {
        border: 1px solid rgba(229, 57, 53, 0.28);
        border-radius: 999px;
        padding: 10px 18px;
        background: #fff;
        color: var(--pubnub);
        font-size: 20px;
        font-weight: 800;
      }
      .architecture-card {
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 14px;
        background: #fff;
        box-shadow: 0 18px 48px rgba(23, 32, 51, 0.08);
      }
      .architecture-card svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      .demo-grid {
        height: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 24px;
      }
      .browser-window {
        min-width: 0;
        overflow: hidden;
        display: grid;
        grid-template-rows: 54px 1fr;
        border: 1px solid var(--line);
        border-radius: 14px;
        background: #fff;
        box-shadow: 0 18px 48px rgba(23, 32, 51, 0.08);
      }
      .window-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        padding: 0 18px;
        border-bottom: 1px solid var(--line);
        background: #fbfcfe;
        font-size: 18px;
        font-weight: 800;
      }
      .window-bar span:last-child {
        color: var(--muted);
        font-size: 15px;
        font-weight: 700;
      }
      iframe {
        width: 100%;
        height: 100%;
        border: 0;
        background: #fff;
      }
    </style>
  </head>
  <body>
    <main class="stage">
      <section id="title" class="scene active">
        <div class="title-card">
          <div class="stack">
            <div class="eyebrow">Pitchwire prototype</div>
            <h1>Realtime press release review with PubNub</h1>
            <p class="subhead">A proof of value for live customer, reviewer, and AI collaboration during a paid editorial workflow.</p>
            <p class="voice-disclosure">Narration voice is AI-generated.</p>
          </div>
        </div>
      </section>

      <section id="architecture" class="scene">
        <div class="architecture-wrap">
          <div class="section-title">
            <h2>Component architecture</h2>
            <div class="badge">PubNub realtime layer</div>
          </div>
          <div class="architecture-card">${architectureSvg}</div>
        </div>
      </section>

      <section id="demo" class="scene">
        <div class="demo-grid">
          <div class="browser-window">
            <div class="window-bar">
              <span>Customer view</span>
              <span>${baseUrl}</span>
            </div>
            <iframe id="customer-frame" src="${customer}"></iframe>
          </div>
          <div class="browser-window">
            <div class="window-bar">
              <span>Reviewer view</span>
              <span>?persona=reviewer</span>
            </div>
            <iframe id="reviewer-frame" src="${reviewer}"></iframe>
          </div>
        </div>
      </section>

      <section id="closing" class="scene">
        <div class="closing-card">
          <div class="stack">
            <div class="eyebrow">What this proves</div>
            <h1>PubNub makes the review room live.</h1>
            <p class="subhead">Pitchwire still owns approvals and durable state. PubNub is used where it is strongest: collaboration, presence, activity, and low-latency fanout.</p>
          </div>
        </div>
      </section>

      <div id="chapter-label" class="chapter-label"></div>
    </main>
  </body>
</html>`;
}

function customerUrl(origin, releaseId) {
  return `${origin}/?${new URLSearchParams({ releaseId }).toString()}`;
}

function reviewerUrl(origin, releaseId) {
  return `${origin}/?${new URLSearchParams({
    persona: "reviewer",
    releaseId
  }).toString()}`;
}

async function setScene(page, sceneId) {
  await page.evaluate((nextSceneId) => {
    for (const scene of document.querySelectorAll(".scene")) {
      scene.classList.toggle("active", scene.id === nextSceneId);
    }
  }, sceneId);
}

async function setLabel(page, text) {
  await page.locator("#chapter-label").evaluate((element, nextText) => {
    element.textContent = nextText;
  }, text);
}

async function expectText(locator, text, timeout) {
  await expect(locator).toContainText(text, { timeout });
}

async function waitForSuggestionCount(frameLocator, count, timeout) {
  await frameLocator.locator(".suggestion-card").nth(count - 1).waitFor({
    state: "visible",
    timeout
  });
}

async function waitForAppFrame(page, url, timeout = 10_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    const frame = page.frames().find((candidate) => {
      const frameUrl = candidate.url();
      return frameUrl === url || frameUrl === `${url}/`;
    });
    if (frame) return frame;
    await page.waitForTimeout(100);
  }

  throw new Error(`Could not find app frame for ${url}`);
}

async function focusEditorAtEnd(frame) {
  await frame.evaluate(() => {
    const editor = document.querySelector(".review-editor");
    if (!editor) {
      throw new Error("Could not find collaborative editor");
    }

    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  });
}
