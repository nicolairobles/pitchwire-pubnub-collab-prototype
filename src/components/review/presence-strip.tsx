"use client";

import type { PersonaRole, PresenceState } from "@/lib/demo/types";

interface PresenceStripProps {
  states: PresenceState[];
  currentPersonaId: string;
}

export function PresenceStrip({ currentPersonaId, states }: PresenceStripProps) {
  const now = Date.now();
  const activeStates = states
    .filter((state) => now - state.lastSeen < 20_000)
    .sort((a, b) => roleOrder(a.persona.role) - roleOrder(b.persona.role));

  return (
    <section className="presence-strip" aria-label="Active collaborators">
      {activeStates.map((state) => (
        <div className="presence-pill" key={state.persona.id}>
          <span
            className="presence-dot"
            style={{ backgroundColor: state.persona.color }}
            aria-hidden="true"
          />
          <span className="presence-name">{state.persona.name}</span>
          <span className="presence-role">{roleLabel(state.persona.role)}</span>
          <span className="presence-status">{statusLabel(state.status)}</span>
          <span className="presence-window">
            {state.persona.id === currentPersonaId ? "this window" : "other window"}
          </span>
        </div>
      ))}
    </section>
  );
}

function roleLabel(role: PersonaRole) {
  if (role === "customer") return "Customer editor";
  if (role === "reviewer") return "Pitchwire reviewer";
  return "AI reviewer";
}

function roleOrder(role: PersonaRole) {
  if (role === "customer") return 0;
  if (role === "reviewer") return 1;
  return 2;
}

function statusLabel(status: string) {
  if (status === "typing") return "typing";
  if (status === "editing") return "editing";
  if (status === "reviewing") return "reviewing";
  if (status === "reading") return "reading draft";
  return status;
}
