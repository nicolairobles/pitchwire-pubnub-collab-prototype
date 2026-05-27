import fs from "node:fs";
import path from "node:path";

loadEnvFile(".env.local");

const required = [
  ["PUBNUB_PUBLISH_KEY", "PubNub publish key"],
  ["PUBNUB_SUBSCRIBE_KEY", "PubNub subscribe key"],
  ["PUBNUB_SECRET_KEY", "PubNub secret key for Access Manager tokens"],
  ["OPENAI_API_KEY", "OpenAI API key for AI Editorial Reviewer"]
];

const optional = [["PUBNUB_COLLAB_CIPHER_KEY", "Optional message encryption key"]];

let missing = 0;

for (const [name, label] of required) {
  const present = Boolean(process.env[name]);
  console.log(`${present ? "PASS" : "MISS"} ${name} - ${label}`);
  if (!present) missing += 1;
}

for (const [name, label] of optional) {
  const present = Boolean(process.env[name]);
  console.log(`${present ? "PASS" : "SKIP"} ${name} - ${label}`);
}

if (missing > 0) {
  console.log("\nCreate .env.local from .env.example, fill the missing values, and restart npm run dev.");
  process.exit(1);
}

console.log("\nRealtime PubNub/OpenAI environment is configured.");

function loadEnvFile(file) {
  const target = path.join(process.cwd(), file);
  if (!fs.existsSync(target)) return;

  const contents = fs.readFileSync(target, "utf8");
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
