import type { ActivityEvent, Persona } from "./types";

export function createActivityEvent(input: {
  type: string;
  channel: string;
  actor: Persona;
  message: string;
  payload?: Record<string, unknown>;
}): ActivityEvent {
  return {
    id: `${input.type}_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    type: input.type,
    channel: input.channel,
    actor: input.actor,
    message: input.message,
    createdAt: new Date().toISOString(),
    payload: input.payload
  };
}

export function formatEventTime(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date(value));
}
