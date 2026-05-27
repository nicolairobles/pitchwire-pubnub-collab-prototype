import OpenAI from "openai";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const outputDir = path.join(repoRoot, "artifacts", "video");
const audioDir = path.join(outputDir, "audio");
const webmPath = path.join(outputDir, "pitchwire-pubnub-collab-demo.webm");
const cueLogPath = path.join(outputDir, "pitchwire-pubnub-collab-demo-cues.json");
const mp4Path = path.join(outputDir, "pitchwire-pubnub-collab-demo.mp4");
const narrationPath = path.join(outputDir, "pitchwire-pubnub-collab-demo-narration.wav");
const transcriptPath = path.join(outputDir, "pitchwire-pubnub-collab-demo-transcript.md");
const captionsPath = path.join(outputDir, "pitchwire-pubnub-collab-demo.vtt");
const contactSheetPath = path.join(outputDir, "pitchwire-pubnub-collab-demo-contact-sheet.png");

loadEnvFile(".env.local");

const cueLog = await readCueLog(cueLogPath);
const cues = cueLog.cues
  .map((cue, index) => normalizeCue(cue, index))
  .sort((a, b) => a.startSec - b.startSec);

if (!cues.length) {
  throw new Error(`Cue log did not contain any cues: ${cueLogPath}`);
}

await fs.rm(audioDir, { recursive: true, force: true });
await fs.mkdir(audioDir, { recursive: true });

const videoDuration = await mediaDuration(webmPath);
const useOpenAi =
  process.env.DEMO_TTS_PROVIDER !== "say" && Boolean(process.env.OPENAI_API_KEY);
const speechSegments = [];
const timingErrors = [];

for (const [index, cue] of cues.entries()) {
  const segmentPath = path.join(
    audioDir,
    `speech-${String(index + 1).padStart(2, "0")}-${cue.id}.wav`
  );
  await renderSpeech(cue.voiceText, segmentPath, useOpenAi);
  speechSegments.push({
    ...cue,
    segmentPath,
    duration: await mediaDuration(segmentPath)
  });
}

const generated = [];
const vttEntries = [];
let cursor = 0;

for (const [index, segment] of speechSegments.entries()) {
  const requestedStart = segment.startSec;
  const nextCue = speechSegments[index + 1];

  if (requestedStart > cursor) {
    const silencePath = path.join(
      audioDir,
      `silence-before-${String(index + 1).padStart(2, "0")}.wav`
    );
    await renderSilence(requestedStart - cursor, silencePath);
    generated.push(silencePath);
    cursor = requestedStart;
  } else if (cursor - requestedStart > 0.35) {
    const delay = Number(cursor - requestedStart);
    const message = `Cue "${segment.id}" starts ${delay.toFixed(
      2
    )}s after its visual cue. Shorten narration if this warning persists.`;
    console.warn(message);
    if (delay > 0.75) timingErrors.push(message);
  }

  const actualStart = cursor;
  generated.push(segment.segmentPath);
  cursor += segment.duration;

  vttEntries.push({
    start: actualStart,
    end: cursor,
    text: segment.narration
  });

  if (nextCue && cursor > nextCue.startSec - 0.15) {
    console.warn(
      `Narration for cue "${segment.id}" runs close to next visual cue "${nextCue.id}".`
    );
  }
}

const concatList = path.join(audioDir, "concat.txt");
await fs.writeFile(concatList, generated.map(formatConcatFile).join("\n"));

await execFileAsync("ffmpeg", [
  "-y",
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  concatList,
  "-c",
  "copy",
  narrationPath
]);

const narrationDuration = await mediaDuration(narrationPath);
let muxAudioPath = narrationPath;

if (narrationDuration < videoDuration + 0.2) {
  const paddedPath = path.join(outputDir, "pitchwire-pubnub-collab-demo-narration-padded.wav");
  const tailSilence = path.join(audioDir, "tail-silence.wav");
  await renderSilence(videoDuration - narrationDuration + 0.5, tailSilence);

  const paddedList = path.join(audioDir, "padded-concat.txt");
  await fs.writeFile(paddedList, [narrationPath, tailSilence].map(formatConcatFile).join("\n"));

  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    paddedList,
    "-c",
    "copy",
    paddedPath
  ]);
  muxAudioPath = paddedPath;
} else if (narrationDuration > videoDuration + 0.75) {
  timingErrors.push(
    `Narration is ${Number(narrationDuration - videoDuration).toFixed(
      2
    )}s longer than the video.`
  );
}

if (timingErrors.length && process.env.DEMO_ALLOW_TIMING_DRIFT !== "1") {
  throw new Error(
    [
      "Demo narration timing failed. Refusing to mux a mismatched video.",
      ...timingErrors.map((error) => `- ${error}`)
    ].join("\n")
  );
}

await execFileAsync("ffmpeg", [
  "-y",
  "-i",
  webmPath,
  "-i",
  muxAudioPath,
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-b:a",
  "128k",
  "-shortest",
  "-movflags",
  "+faststart",
  mp4Path
]);

await execFileAsync("ffmpeg", [
  "-y",
  "-i",
  mp4Path,
  "-vf",
  "fps=1/8,scale=520:-1,tile=3x3",
  "-frames:v",
  "1",
  contactSheetPath
]);

await fs.writeFile(captionsPath, toWebVtt(vttEntries));
await fs.writeFile(transcriptPath, toTranscript(cues, useOpenAi, cueLog));

console.log(`Rendered narrated MP4: ${mp4Path}`);
console.log(`Narration provider: ${useOpenAi ? "OpenAI TTS" : "macOS say"}`);
console.log(`Cue source: ${cueLogPath}`);

async function renderSpeech(text, targetPath, useOpenAiProvider) {
  if (useOpenAiProvider) {
    try {
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const speech = await client.audio.speech.create({
        model: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
        voice: process.env.OPENAI_TTS_VOICE || "marin",
        input: text,
        instructions:
          "Use a calm, precise senior solutions architect tone. Pronounce PubNub as Pub Nub, Yjs as why jay ess, AI as A I, and Pitchwire as Pitch Wire. Match the current screen. Do not add words.",
        speed: Number(process.env.OPENAI_TTS_SPEED || "1.25"),
        response_format: "wav"
      });
      const rawPath = targetPath.replace(/\.wav$/, ".openai.wav");
      await fs.writeFile(rawPath, Buffer.from(await speech.arrayBuffer()));
      await execFileAsync("ffmpeg", [
        "-y",
        "-i",
        rawPath,
        "-ar",
        "44100",
        "-ac",
        "1",
        targetPath
      ]);
      return;
    } catch (error) {
      console.warn(
        `OpenAI TTS failed, falling back to macOS say: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  const aiffPath = targetPath.replace(/\.wav$/, ".aiff");
  await execFileAsync("say", [
    "-v",
    process.env.MACOS_TTS_VOICE || "Samantha",
    "-r",
    process.env.MACOS_TTS_RATE || "178",
    "-o",
    aiffPath,
    text
  ]);
  await execFileAsync("ffmpeg", [
    "-y",
    "-i",
    aiffPath,
    "-ar",
    "44100",
    "-ac",
    "1",
    targetPath
  ]);
}

async function renderSilence(duration, targetPath) {
  if (duration <= 0) return;

  await execFileAsync("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "anullsrc=r=44100:cl=mono",
    "-t",
    String(duration),
    targetPath
  ]);
}

async function mediaDuration(filePath) {
  try {
    await execFileAsync("ffmpeg", ["-i", filePath, "-hide_banner"]);
  } catch (error) {
    const output = `${error.stderr || ""}${error.stdout || ""}`;
    const match = output.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}\.\d{2})/);
    if (!match) throw error;
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  }

  throw new Error(`Could not read duration for ${filePath}`);
}

async function readCueLog(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

function normalizeCue(cue, index) {
  const id = requireText(cue.id, `cue ${index + 1} id`);
  return {
    id,
    startSec: requireNumber(cue.startSec, `cue "${id}" startSec`),
    label: requireText(cue.label, `cue "${id}" label`),
    narration: requireText(cue.narration, `cue "${id}" narration`),
    voiceText: requireText(cue.voiceText ?? cue.narration, `cue "${id}" voiceText`)
  };
}

function requireText(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Missing ${label}`);
  }
  return value.trim();
}

function requireNumber(value, label) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return numeric;
}

function toWebVtt(entries) {
  return [
    "WEBVTT",
    "",
    ...entries.flatMap((entry) => [
      `${formatVttTime(entry.start)} --> ${formatVttTime(entry.end)}`,
      entry.text,
      ""
    ])
  ].join("\n");
}

function toTranscript(items, usedOpenAi, cueLog) {
  return [
    "# Pitchwire PubNub Demo Transcript",
    "",
    usedOpenAi
      ? "Disclosure: the narration voice is AI-generated using OpenAI text-to-speech."
      : "Disclosure: the narration voice is generated using the local macOS text-to-speech system.",
    "",
    `Cue log generated: ${cueLog.generatedAt || "unknown"}`,
    `Release ID: ${cueLog.releaseId || "unknown"}`,
    "",
    ...items.map(
      (item, index) =>
        `${index + 1}. [${formatTranscriptTime(item.startSec)}] ${item.label}: ${item.narration}`
    )
  ].join("\n");
}

function formatVttTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${secs
    .toFixed(3)
    .padStart(6, "0")}`;
}

function formatTranscriptTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatConcatFile(file) {
  return `file '${file.replaceAll("'", "'\\''")}'`;
}

function loadEnvFile(file) {
  const target = path.join(repoRoot, file);
  if (!fsSync.existsSync(target)) return;

  const contents = fsSync.readFileSync(target, "utf8");
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const equalsAt = line.indexOf("=");
    if (equalsAt === -1) continue;

    const key = line.slice(0, equalsAt).trim();
    let value = line.slice(equalsAt + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] ??= value;
  }
}
