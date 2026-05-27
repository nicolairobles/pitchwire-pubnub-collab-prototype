export type PersonaRole = "customer" | "reviewer" | "ai";

export interface Persona {
  id: string;
  name: string;
  role: PersonaRole;
  color: string;
}

export interface ReleaseDraft {
  id: string;
  title: string;
  dateline: string;
  body: string;
  status: "needs_revision" | "reviewing" | "approved";
}

export interface ReviewSuggestion {
  id: string;
  source: PersonaRole;
  authorName: string;
  targetQuote: string;
  replacement: string;
  summary: string;
  rationale: string;
  status: "open" | "accepted" | "rejected";
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  type: string;
  channel: string;
  actor: Persona;
  message: string;
  createdAt: string;
  payload?: Record<string, unknown>;
}

export interface PresenceState {
  persona: Persona;
  status: string;
  lastSeen: number;
  source?: "local" | "pubnub-native" | "app-message";
  mouse?: {
    pageX: number;
    pageY: number;
    viewportX?: number;
    viewportY?: number;
    updatedAt: number;
  };
  caret?: {
    x: number;
    y: number;
    head: number;
    from: number;
    to: number;
    updatedAt: number;
  };
}
