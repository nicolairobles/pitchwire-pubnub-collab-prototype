# PubNub and OpenAI Setup

## What You Need

Create this file in the project root:

```text
.env.local
```

Use this shape:

```bash
PUBNUB_PUBLISH_KEY=your_pubnub_publish_key
PUBNUB_SUBSCRIBE_KEY=your_pubnub_subscribe_key
PUBNUB_SECRET_KEY=your_pubnub_secret_key
PUBNUB_COLLAB_CIPHER_KEY=optional_shared_encryption_key
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4.1-mini
```

Do not put these values in `.env.example`, README, screenshots, or chat.

## PubNub

Use the PubNub Admin Portal keyset for this prototype.

Minimum required values:

- Publish Key
- Subscribe Key
- Secret Key

The Secret Key is used by the local Next.js server route to issue scoped Access Manager tokens for the release room. It must stay server-side.

After adding keys:

```bash
npm run check:env
npm run dev
```

Open both windows:

```text
http://127.0.0.1:3000
http://127.0.0.1:3000?persona=reviewer
```

When configured correctly, the status banner and event inspector should show `PubNub live mode` instead of `Local fallback mode`.

For native Presence, the PubNub keyset must have Presence enabled in the Admin Portal. The prototype calls `setState`, subscribes with Presence and heartbeats, and periodically checks `hereNow`. If `hereNow` returns zero occupants while both windows are connected, the keyset is not tracking Presence for these channels; the prototype will still show collaboration through a non-persistent PubNub message mirror, but the production setup should enable Presence.

## OpenAI

`OPENAI_API_KEY` powers the AI Editorial Reviewer. Without it, the app uses deterministic mock suggestions so the UI can still be tested.

After adding the key and restarting the dev server, click **Ask AI Reviewer**. The server route calls OpenAI and returns structured suggestion cards. The AI still does not directly edit the draft; a human must accept the suggestion.

## Simulating Collaboration

1. Open customer view: `http://127.0.0.1:3000`
2. Open reviewer view: `http://127.0.0.1:3000?persona=reviewer`
3. Place the windows side by side.
4. Type in the editor in one window.
5. Watch the other window update.
6. Click **Ask AI Reviewer**.
7. Accept a suggestion and watch both windows update.
