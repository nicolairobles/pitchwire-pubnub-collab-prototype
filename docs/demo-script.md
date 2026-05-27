# Demo Script

## Setup

Open two windows:

- Customer: `http://127.0.0.1:3000`
- Reviewer: `http://127.0.0.1:3000?persona=reviewer`

The prototype defaults to local simulation mode. With PubNub keys configured, the same event path uses PubNub.

## Walkthrough

1. Show the shared press release review room.
2. Point out the role context: this window is the customer or Pitchwire reviewer, and the companion view is the other side of the same release room.
3. Point out the presence strip: it shows the people and roles in the room, not implementation/debug coordinates.
4. Move the mouse and click into the editor so the other session shows the live pointer/caret presence.
4. Type a sentence in the customer window and show it appearing in the reviewer window.
5. In the reviewer window, add a reviewer suggestion.
6. In either window, click **Ask AI Reviewer**.
7. Show AI activity events and suggestion cards.
8. Accept one suggestion and show the document update in both windows.
9. Commit the draft.
10. Use the event inspector to explain the architecture:
   - Tiptap is the editor surface.
   - Yjs handles merge/conflict behavior.
   - PubNub/local transport carries updates and workflow events.
   - In PubNub live mode, native Presence state carries active user, mouse, and caret data; the prototype mirrors that state as a non-persistent message if the keyset does not have Presence enabled.
   - Human acceptance controls AI changes.

## Architecture Line

PubNub is the realtime collaboration fabric. It carries document updates, presence, suggestions, and activity events while the document model and final commit remain controlled by the application.

Use the Event Stream during the demo to connect the UI to the architecture. Document edits publish on `release.<id>.doc`, live collaborator status appears through PubNub Presence and the presence mirror, suggestions publish on `release.<id>.comments`, and timeline updates publish on `release.<id>.activity`.
