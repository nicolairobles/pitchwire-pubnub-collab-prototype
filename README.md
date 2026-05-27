# Pitchwire PubNub Collaboration Prototype

Standalone prototype for a realtime collaborative press release review room.

## What It Shows

- Customer and reviewer personas in the same release room.
- Collaborative draft editing with Yjs document updates.
- PubNub/local transport abstraction.
- Native PubNub Presence for reviewer/customer status, mouse position, and typing caret state.
- Non-persistent PubNub message mirroring so the demo remains visible if the active keyset does not have Presence enabled.
- Reviewer and AI activity.
- AI editorial suggestions with human accept/reject control.
- Event inspector for architecture walkthroughs.
- Evaluation harness for prototype quality gates.

## Run

```bash
npm install
npm run dev
```

Open:

```text
http://127.0.0.1:3000
http://127.0.0.1:3000?persona=reviewer
```

The app runs in local simulation mode without keys. Add PubNub and OpenAI environment variables to exercise live services.

Setup details: `docs/setup.md`

Architecture diagram: `docs/prototype-architecture.md`

Check key configuration without printing secrets:

```bash
npm run check:env
```

## Verify

```bash
npm run verify
npm run test:e2e
```

The evaluation harness checks that the prototype keeps PubNub, Yjs, AI suggestions, and human-controlled acceptance in the architecture.
