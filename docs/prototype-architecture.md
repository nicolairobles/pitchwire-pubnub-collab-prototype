# Pitchwire PubNub Collaboration Prototype Architecture

Date: 2026-05-22

Status: re-implemented as C4 architecture diagrams with a PubNub-focused component view updated for the latest prototype integrations.

## Why This Was Reworked

The previous rendered SVG was a workflow/implementation flow. It did not read as a software architecture diagram because it mixed runtime sequence, UI concerns, and responsibilities into one picture.

This version uses the C4 model:

- **Level 1: System Context** - people, the prototype system, and external systems.
- **Level 2: Container View** - major runtime/deployable parts and how they communicate.
- **Level 3: Component View** - the main components inside the browser app container.

The component view is intentionally hand-rendered from `scripts/render-architecture.mjs` instead of relying only on a default Mermaid export. The goal is to make the architecture readable in a presentation: explicit scope boundaries, a restrained neutral palette, PubNub as the only strong accent, distinct symbols for components/SDK/API/external systems, a legend, and relationship labels placed in white backing pills with enough route spacing that arrows do not run through text.

## Rendered Diagrams

### C4 Level 1: System Context

![C4 System Context](./c4/context.svg)

Source: [`docs/c4/context.mmd`](./c4/context.mmd)

### C4 Level 2: Container View

![C4 Container View](./c4/container.svg)

Source: [`docs/c4/container.mmd`](./c4/container.mmd)

### C4 Level 3: Browser App Component View

![C4 Browser App Component View](./c4/component-browser-app.svg)

Model source: [`docs/c4/component-browser-app.mmd`](./c4/component-browser-app.mmd)

Presentation render source: [`scripts/render-architecture.mjs`](../scripts/render-architecture.mjs)

Regenerate the presentation SVG with:

```bash
npm run arch:render
```

## Architecture Decisions Reflected

- PubNub is a realtime transport, presence, and access-control service.
- PubNub is not the conflict-resolution engine; Yjs owns document convergence.
- PubNub is not the durable release store; production should commit accepted content to Pitchwire/Postgres.
- OpenAI proposes editorial suggestions; humans approve or reject them.
- Native PubNub Presence is used for transient reviewer/customer state such as active status, pointer position, and editor caret position.
- The prototype also mirrors presence state as non-persistent PubNub messages so the live demo still works if the active PubNub keyset has the Presence add-on disabled. In production, enable Presence and treat the mirror as a fallback or remove it.
- The prototype uses release-scoped PubNub channel families so the demo maps directly to the architecture: `release.<id>.doc` for Yjs document updates and state sync, `release.<id>.presence` plus PubNub's `-pnpres` channel for collaborator presence, `release.<id>.comments` for suggestion workflow events, and `release.<id>.activity` for the visible activity timeline.
- The browser must connect to PubNub using the same `userId` that the server binds into the Access Manager token.
- The component view now shows the channel-aware Event Inspector because it is part of the demo proof: it exposes the event type, PubNub channel, sender, and payload summary behind the UI.
- Native Presence state is shown separately from the presence mirror because the prototype uses both: native `setState` / `hereNow` for real PubNub presence and an app-message mirror for demo visibility when the keyset lacks Presence.

## Current Prototype Containers

| Container | Technology | Responsibility |
|---|---|---|
| Browser App | React, Tiptap, Yjs, PubNub SDK | Customer/reviewer UI, collaborative editor, presence, suggestions, event inspector |
| Next.js API Routes | Next.js Route Handlers, TypeScript | PubNub token route, AI reviewer route, demo snapshot route |
| Demo Snapshot Store | In-memory process state | Reload convenience for the prototype only |
| PubNub | External realtime service | Release-scoped pub/sub, presence, Access Manager |
| OpenAI | External AI service | Structured editorial suggestions |
| Pitchwire | Future production system | Release/media/billing/audit source of truth |

## Production Delta

Before moving this into Pitchwire:

- verify release ownership before issuing PubNub tokens;
- persist collaboration state in Postgres, not only in memory;
- enforce published-release immutability in the review-room route;
- decide whether PubNub message encryption is required for document-update channels;
- confirm production retention, access, and billing rules per PubNub channel family;
- add payload-size controls for large Yjs updates;
- decide whether high-frequency pointer movement should stay in Presence state or move to PubNub Signals;
- pass sanitized release media metadata and extracted PDF/image facts into the AI review path.
