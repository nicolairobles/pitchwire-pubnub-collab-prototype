"use client";

import type { CollaborationMessage } from "@/lib/yjs/pubnub-provider";

export function EventInspector({
  messages,
  mode
}: {
  messages: CollaborationMessage[];
  mode: "local" | "pubnub";
}) {
  return (
    <section className="panel event-inspector" aria-label="Event inspector">
      <div className="panel-heading">
        <h2>Event Stream</h2>
        <span>{mode}</span>
      </div>
      <div className="event-list">
        {messages.slice(0, 10).map((message) => {
          const event = describeEvent(message);
          return (
            <article className="event-row" key={message.eventId}>
              <div className="event-main">
                <strong>{event.title}</strong>
                <span>{event.description}</span>
              </div>
              <div className="event-meta">
                <code>{message.channel}</code>
                <span>{message.type}</span>
                <span>{actorLabel(message.clientId)}</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function describeEvent(message: CollaborationMessage) {
  if (message.type === "yjs.update") {
    return {
      title: "Document edit synced",
      description: "CRDT update published on the release document channel."
    };
  }

  if (message.type === "sync.request") {
    return {
      title: "Document state requested",
      description: "A joining window asked the document channel for the latest draft."
    };
  }

  if (message.type === "sync.state") {
    return {
      title: "Document state backfilled",
      description: "Existing editor sent the current Yjs state to the joining window."
    };
  }

  if (message.type === "presence.state") {
    const source =
      message.presence.source === "pubnub-native"
        ? "native PubNub Presence"
        : "presence mirror";
    return {
      title: "Collaborator presence updated",
      description: `${message.presence.persona.name} is visible through ${source}.`
    };
  }

  if (message.type === "activity.event") {
    return {
      title: "Activity timeline event",
      description: message.event.message
    };
  }

  return {
    title: "Review suggestion event",
    description: "Suggestion workflow update published for both views."
  };
}

function actorLabel(clientId: string) {
  if (clientId.startsWith("demo_customer") || clientId.startsWith("customer_")) {
    return "Customer";
  }
  if (clientId.startsWith("demo_reviewer") || clientId.startsWith("reviewer_")) {
    return "Reviewer";
  }
  if (clientId.includes("ai")) {
    return "AI reviewer";
  }
  return "System";
}
