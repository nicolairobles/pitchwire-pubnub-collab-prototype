import type { Persona } from "@/lib/demo/types";

export interface BrowserPubNubConfig {
  mode: "local" | "pubnub";
  publishKey?: string;
  subscribeKey?: string;
  token?: string;
  userId?: string;
  user: Persona;
}

export async function createBrowserPubNub(config: BrowserPubNubConfig) {
  if (config.mode !== "pubnub" || !config.publishKey || !config.subscribeKey) {
    return null;
  }

  const PubNub = (await import("pubnub")).default;
  const pubnub = new PubNub({
    publishKey: config.publishKey,
    subscribeKey: config.subscribeKey,
    userId: config.userId || config.user.id,
    presenceTimeout: 60,
    heartbeatInterval: 10,
    maintainPresenceState: true
  });

  if (config.token) {
    pubnub.setToken(config.token);
  }

  return pubnub;
}
