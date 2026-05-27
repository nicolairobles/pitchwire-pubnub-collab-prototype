import * as Y from "yjs";
import type { ActivityEvent, PresenceState } from "@/lib/demo/types";
import type { ReleaseRoomChannels } from "@/lib/pubnub/channels";
import { base64ToUint8, uint8ToBase64 } from "./encoding";

export type CollaborationTransportMode = "local" | "pubnub";

interface MessageBase {
  eventId: string;
  releaseId: string;
  channel: string;
  clientId: string;
  createdAt: string;
}

export type CollaborationMessage =
  | (MessageBase & {
      type: "yjs.update";
      updateB64: string;
    })
  | (MessageBase & {
      type: "sync.request";
      stateVectorB64: string;
    })
  | (MessageBase & {
      type: "sync.state";
      updateB64: string;
    })
  | (MessageBase & {
      type: "presence.state";
      presence: PresenceState;
    })
  | (MessageBase & {
      type: "activity.event";
      event: ActivityEvent;
    })
  | (MessageBase & {
      type: "suggestion.event";
      suggestion: unknown;
    });

interface ProviderOptions {
  ydoc: Y.Doc;
  releaseId: string;
  channels: ReleaseRoomChannels;
  clientId: string;
  mode: CollaborationTransportMode;
  pubnub?: {
    addListener(listener: unknown): void;
    removeListener(listener: unknown): void;
    subscribe(input: unknown): void;
    unsubscribe(input: unknown): void;
    publish(input: unknown): Promise<unknown>;
    setState?(input: unknown): Promise<unknown>;
    hereNow?(input: unknown): Promise<unknown>;
  } | null;
  onMessage: (message: CollaborationMessage) => void;
}

export class PubNubYjsProvider {
  private readonly ydoc: Y.Doc;
  private readonly releaseId: string;
  private readonly channels: ReleaseRoomChannels;
  private readonly clientId: string;
  private readonly mode: CollaborationTransportMode;
  private readonly pubnub: ProviderOptions["pubnub"];
  private readonly onMessage: ProviderOptions["onMessage"];
  private readonly broadcast?: BroadcastChannel;
  private readonly seen = new Set<string>();
  private readonly listener: unknown;
  private presenceRefreshTimer?: ReturnType<typeof setInterval>;
  private syncRequestTimers: ReturnType<typeof setTimeout>[] = [];

  constructor(options: ProviderOptions) {
    this.ydoc = options.ydoc;
    this.releaseId = options.releaseId;
    this.channels = options.channels;
    this.clientId = options.clientId;
    this.mode = options.mode;
    this.pubnub = options.pubnub;
    this.onMessage = options.onMessage;

    this.listener = {
      message: (event: { channel: string; message: unknown }) => {
        if (
          isCollaborationMessage(event.message) &&
          this.isExpectedMessageChannel(event.channel, event.message)
        ) {
          this.receive(event.message);
        }
      },
      presence: (event: unknown) => {
        this.handleNativePresence(event);
      }
    };

    this.ydoc.on("update", this.handleLocalUpdate);

    if (this.mode === "pubnub" && this.pubnub) {
      this.pubnub.addListener(this.listener);
      this.pubnub.subscribe({
        channels: this.subscribedChannels(),
        withPresence: true,
        withHeartbeats: true
      });
      this.scheduleDocumentSync();
      void this.hydrateNativePresence();
      this.presenceRefreshTimer = setInterval(() => {
        void this.hydrateNativePresence();
      }, 3_000);
    } else {
      this.broadcast = new BroadcastChannel(this.channels.doc);
      this.broadcast.onmessage = (event: MessageEvent<CollaborationMessage>) => {
        this.receive(event.data);
      };
      this.scheduleDocumentSync();
    }
  }

  publishPresence(presence: PresenceState) {
    const useNativePresence =
      this.mode === "pubnub" &&
      Boolean(this.pubnub?.setState) &&
      presence.persona.role !== "ai";
    const message: CollaborationMessage = {
      type: "presence.state",
      eventId: this.eventId("presence"),
      releaseId: this.releaseId,
      channel: this.channels.presence,
      clientId: this.clientId,
      presence: {
        ...presence,
        source: useNativePresence
          ? "pubnub-native"
          : this.mode === "pubnub"
            ? "app-message"
            : "local"
      },
      createdAt: new Date().toISOString()
    };

    this.emitLocal(message);

    if (useNativePresence && this.pubnub?.setState) {
      void this.pubnub
        .setState({
          channels: [this.channels.doc],
          state: message.presence
        })
        .then(() => {
          void this.hydrateNativePresence();
        })
        .catch((error) => {
          console.warn(
            `PubNub presence state failed: ${JSON.stringify(normalizePubNubError(error))}`
          );
        });
    }

    this.publishToTransport(message, "PubNub presence publish failed");
  }

  publishActivity(event: ActivityEvent) {
    this.publish({
      type: "activity.event",
      eventId: event.id,
      releaseId: this.releaseId,
      channel: this.channels.activity,
      clientId: this.clientId,
      event,
      createdAt: event.createdAt
    });
  }

  publishSuggestion(suggestion: unknown) {
    this.publish({
      type: "suggestion.event",
      eventId: this.eventId("suggestion"),
      releaseId: this.releaseId,
      channel: this.channels.comments,
      clientId: this.clientId,
      suggestion,
      createdAt: new Date().toISOString()
    });
  }

  destroy() {
    this.ydoc.off("update", this.handleLocalUpdate);
    if (this.presenceRefreshTimer) {
      clearInterval(this.presenceRefreshTimer);
      this.presenceRefreshTimer = undefined;
    }
    this.syncRequestTimers.forEach((timer) => clearTimeout(timer));
    this.syncRequestTimers = [];
    if (this.mode === "pubnub" && this.pubnub) {
      this.pubnub.removeListener(this.listener);
      this.pubnub.unsubscribe({ channels: this.subscribedChannels() });
    }
    this.broadcast?.close();
  }

  private readonly handleLocalUpdate = (update: Uint8Array, origin: unknown) => {
    if (origin === this) return;
    this.publish({
      type: "yjs.update",
      eventId: this.eventId("yjs"),
      releaseId: this.releaseId,
      channel: this.channels.doc,
      clientId: this.clientId,
      updateB64: uint8ToBase64(update),
      createdAt: new Date().toISOString()
    });
  };

  private receive(message: CollaborationMessage) {
    if (!message || this.seen.has(message.eventId)) return;
    this.seen.add(message.eventId);
    if (message.clientId === this.clientId) return;

    if (message.type === "yjs.update") {
      Y.applyUpdate(this.ydoc, base64ToUint8(message.updateB64), this);
    }

    if (message.type === "sync.request") {
      this.publishDocumentState(message.stateVectorB64);
    }

    if (message.type === "sync.state") {
      Y.applyUpdate(this.ydoc, base64ToUint8(message.updateB64), this);
    }

    this.onMessage(message);
  }

  private scheduleDocumentSync() {
    [250, 1_200, 3_000].forEach((delay) => {
      const timer = setTimeout(() => {
        this.requestDocumentState();
      }, delay);
      this.syncRequestTimers.push(timer);
    });
  }

  private requestDocumentState() {
    this.publish({
      type: "sync.request",
      eventId: this.eventId("sync_request"),
      releaseId: this.releaseId,
      channel: this.channels.doc,
      clientId: this.clientId,
      stateVectorB64: uint8ToBase64(Y.encodeStateVector(this.ydoc)),
      createdAt: new Date().toISOString()
    });
  }

  private publishDocumentState(stateVectorB64: string) {
    const update = Y.encodeStateAsUpdate(
      this.ydoc,
      base64ToUint8(stateVectorB64)
    );
    if (update.byteLength <= 2) return;

    this.publish({
      type: "sync.state",
      eventId: this.eventId("sync_state"),
      releaseId: this.releaseId,
      channel: this.channels.doc,
      clientId: this.clientId,
      updateB64: uint8ToBase64(update),
      createdAt: new Date().toISOString()
    });
  }

  private publish(message: CollaborationMessage) {
    this.emitLocal(message);
    this.publishToTransport(message, "PubNub publish failed");
  }

  private publishToTransport(message: CollaborationMessage, errorLabel: string) {
    if (this.mode === "pubnub" && this.pubnub) {
      void this.pubnub.publish({
        channel: message.channel,
        message,
        sendByPost: true,
        storeInHistory: false
      }).catch((error) => {
        console.warn(
          `${errorLabel}: ${JSON.stringify(normalizePubNubError(error))}`
        );
      });
      return;
    }

    this.broadcast?.postMessage(message);
  }

  private emitLocal(message: CollaborationMessage) {
    this.seen.add(message.eventId);
    this.onMessage(message);
  }

  private eventId(prefix: string) {
    return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }

  private handleNativePresence(event: unknown) {
    const presenceEvent = normalizePresenceEvent(event);
    if (!presenceEvent || !this.isPresenceEventForChannel(presenceEvent)) return;

    if (presenceEvent.action === "state-change") {
      const presence = parsePresenceState(presenceEvent.state);
      if (presence && presenceEvent.uuid) {
        this.emitNativePresence(presence, presenceEvent.uuid);
      }
      return;
    }

    if (
      presenceEvent.action === "join" ||
      presenceEvent.action === "interval" ||
      presenceEvent.action === "leave" ||
      presenceEvent.action === "timeout"
    ) {
      void this.hydrateNativePresence();
    }
  }

  private async hydrateNativePresence() {
    if (this.mode !== "pubnub" || !this.pubnub?.hereNow) return;

    try {
      const response = await this.pubnub.hereNow({
        channels: [this.channels.doc],
        includeUUIDs: true,
        includeState: true
      });
      const channelInfo = getHereNowChannel(response, this.channels.doc);
      for (const occupant of channelInfo?.occupants ?? []) {
        const presence = parsePresenceState(occupant.state);
        if (presence) {
          this.emitNativePresence(presence, occupant.uuid);
        }
      }
    } catch (error) {
      console.warn(
        `PubNub hereNow failed: ${JSON.stringify(normalizePubNubError(error))}`
      );
    }
  }

  private emitNativePresence(presence: PresenceState, userId: string) {
    const eventId = `presence_native_${userId}_${presence.lastSeen}`;
    if (this.seen.has(eventId)) return;
    this.seen.add(eventId);

    const message: CollaborationMessage = {
      type: "presence.state",
      eventId,
      releaseId: this.releaseId,
      channel: `${this.channels.doc}-pnpres`,
      clientId: userId,
      presence: {
        ...presence,
        source: "pubnub-native"
      },
      createdAt: new Date().toISOString()
    };
    this.onMessage(message);
  }

  private isPresenceEventForChannel(event: NormalizedPresenceEvent) {
    const presenceChannel = `${this.channels.doc}-pnpres`;
    return (
      event.channel === this.channels.doc ||
      event.channel === presenceChannel ||
      event.actualChannel === this.channels.doc ||
      event.actualChannel === presenceChannel ||
      event.subscription === this.channels.doc ||
      event.subscription === presenceChannel ||
      event.subscribedChannel === this.channels.doc ||
      event.subscribedChannel === presenceChannel
    );
  }

  private isExpectedMessageChannel(
    actualChannel: string,
    message: CollaborationMessage
  ) {
    return (
      actualChannel === message.channel &&
      [
        this.channels.doc,
        `${this.channels.doc}-pnpres`,
        this.channels.presence,
        this.channels.activity,
        this.channels.comments
      ].includes(message.channel)
    );
  }

  private subscribedChannels() {
    return [
      this.channels.doc,
      this.channels.presence,
      this.channels.activity,
      this.channels.comments
    ];
  }
}

function isCollaborationMessage(message: unknown): message is CollaborationMessage {
  if (!message || typeof message !== "object") return false;
  const item = message as Partial<CollaborationMessage>;
  if (
    !item.type ||
    !item.eventId ||
    !item.releaseId ||
    !item.clientId ||
    typeof item.channel !== "string"
  ) {
    return false;
  }
  if (item.type === "yjs.update") return typeof item.updateB64 === "string";
  if (item.type === "sync.request") {
    return typeof item.stateVectorB64 === "string";
  }
  if (item.type === "sync.state") return typeof item.updateB64 === "string";
  if (item.type === "presence.state") return "presence" in item;
  if (item.type === "activity.event") return "event" in item;
  if (item.type === "suggestion.event") return "suggestion" in item;
  return false;
}

interface NormalizedPresenceEvent {
  action: string;
  uuid?: string;
  channel?: string;
  actualChannel?: string;
  subscription?: string;
  subscribedChannel?: string;
  state?: unknown;
}

function normalizePresenceEvent(event: unknown): NormalizedPresenceEvent | null {
  if (!event || typeof event !== "object") return null;
  const item = event as {
    action?: unknown;
    uuid?: unknown;
    channel?: unknown;
    actualChannel?: unknown;
    subscription?: unknown;
    subscribedChannel?: unknown;
    state?: unknown;
  };
  if (typeof item.action !== "string") return null;
  return {
    action: item.action,
    uuid: typeof item.uuid === "string" ? item.uuid : undefined,
    channel: typeof item.channel === "string" ? item.channel : undefined,
    actualChannel:
      typeof item.actualChannel === "string" ? item.actualChannel : undefined,
    subscription:
      typeof item.subscription === "string" ? item.subscription : undefined,
    subscribedChannel:
      typeof item.subscribedChannel === "string" ? item.subscribedChannel : undefined,
    state: item.state
  };
}

function parsePresenceState(state: unknown): PresenceState | null {
  if (!state || typeof state !== "object") return null;
  const item = state as Partial<PresenceState>;
  if (
    !item.persona ||
    typeof item.persona !== "object" ||
    typeof item.status !== "string" ||
    typeof item.lastSeen !== "number"
  ) {
    return null;
  }
  return item as PresenceState;
}

function getHereNowChannel(response: unknown, channel: string) {
  if (!response || typeof response !== "object") return null;
  const channels = (response as {
    channels?: Record<string, { occupants?: { uuid: string; state?: unknown }[] }>;
  }).channels;
  return channels?.[channel] ?? null;
}

function normalizePubNubError(error: unknown) {
  if (!error || typeof error !== "object") return error;
  const item = error as {
    message?: string;
    status?: {
      category?: string;
      statusCode?: number;
      error?: boolean;
      message?: string;
      responseText?: string;
    };
    category?: string;
    error?: unknown;
  };
  return {
    message: item.message,
    category: item.category,
    status: item.status
      ? {
          category: item.status.category,
          statusCode: item.status.statusCode,
          error: item.status.error,
          message: item.status.message,
          responseText: item.status.responseText
        }
      : undefined,
    error: item.error
  };
}
