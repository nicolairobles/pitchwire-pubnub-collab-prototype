import PubNub from "pubnub";
import { releaseRoomChannels } from "./channels";

export interface PubNubTokenResponse {
  mode: "local" | "pubnub";
  publishKey?: string;
  subscribeKey?: string;
  token?: string;
  userId: string;
  channels: ReturnType<typeof releaseRoomChannels>;
}

export async function createReleaseRoomToken(
  releaseId: string,
  userId: string
): Promise<PubNubTokenResponse> {
  const channels = releaseRoomChannels(releaseId);
  if (process.env.PUBNUB_FORCE_LOCAL === "true") {
    return { mode: "local", userId, channels };
  }

  const publishKey =
    process.env.PUBNUB_PUBLISH_KEY ||
    process.env.NEXT_PUBLIC_PUBNUB_PUBLISH_KEY;
  const subscribeKey =
    process.env.PUBNUB_SUBSCRIBE_KEY ||
    process.env.NEXT_PUBLIC_PUBNUB_SUBSCRIBE_KEY;
  const secretKey = process.env.PUBNUB_SECRET_KEY;

  if (!publishKey || !subscribeKey) {
    return { mode: "local", userId, channels };
  }

  if (!secretKey) {
    return {
      mode: "pubnub",
      publishKey,
      subscribeKey,
      userId,
      channels
    };
  }

  const server = new PubNub({
    publishKey,
    subscribeKey,
    secretKey,
    userId: "pitchwire-collab-token-service"
  });

  const grantToken = await (server as unknown as {
    grantToken(input: unknown): Promise<string>;
  }).grantToken({
    ttl: 60,
    authorized_uuid: userId,
    resources: {
      channels: {
        ...Object.fromEntries(
          Object.values(channels).map((channel) => [
            channel,
            {
              read: true,
              write: true,
              get: true,
              join: true,
              update: true
            }
          ])
        ),
        ...Object.fromEntries(
          Object.values(channels).map((channel) => [
            `${channel}-pnpres`,
            {
              read: true,
              get: true
            }
          ])
        )
      }
    }
  });

  return {
    mode: "pubnub",
    publishKey,
    subscribeKey,
    token: grantToken,
    userId,
    channels
  };
}
