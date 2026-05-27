"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Editor } from "@tiptap/react";
import * as Y from "yjs";
import { CheckCircle2, ExternalLink, Save } from "lucide-react";
import { ActivityFeed } from "./activity-feed";
import { CollaborativeEditor } from "./collaborative-editor";
import { EventInspector } from "./event-inspector";
import { PresenceStrip } from "./presence-strip";
import { SuggestionsPanel } from "./suggestions-panel";
import { createActivityEvent } from "@/lib/demo/events";
import { bodyToHtml, personas, seedRelease } from "@/lib/demo/seed-release";
import type {
  ActivityEvent,
  Persona,
  PersonaRole,
  PresenceState,
  ReviewSuggestion
} from "@/lib/demo/types";
import { createBrowserPubNub } from "@/lib/pubnub/client";
import { releaseRoomChannels } from "@/lib/pubnub/channels";
import { base64ToUint8, uint8ToBase64 } from "@/lib/yjs/encoding";
import {
  CollaborationMessage,
  PubNubYjsProvider
} from "@/lib/yjs/pubnub-provider";

type TransportMode = "local" | "pubnub";
type PresencePatch = Partial<Omit<PresenceState, "persona" | "lastSeen">>;

interface PubNubTokenPayload {
  mode: TransportMode;
  publishKey?: string;
  subscribeKey?: string;
  token?: string;
  userId?: string;
}

export function ReviewRoomClient() {
  const searchParams = useSearchParams();
  const personaKey =
    searchParams.get("persona") === "reviewer" ? "reviewer" : "customer";
  const persona = personas[personaKey];
  const releaseId = searchParams.get("releaseId") || seedRelease.id;
  const channels = useMemo(() => releaseRoomChannels(releaseId), [releaseId]);
  const clientId = useMemo(
    () => `${persona.id}_${Math.random().toString(16).slice(2)}`,
    [persona.id]
  );

  const [ydoc, setYdoc] = useState<Y.Doc | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [shouldSeedDocument, setShouldSeedDocument] = useState(false);
  const [transportMode, setTransportMode] = useState<TransportMode>("local");
  const [messages, setMessages] = useState<CollaborationMessage[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [presence, setPresence] = useState<Record<string, PresenceState>>({});
  const [suggestions, setSuggestions] = useState<ReviewSuggestion[]>([]);
  const [askingAi, setAskingAi] = useState(false);
  const [committed, setCommitted] = useState(false);

  const providerRef = useRef<PubNubYjsProvider | null>(null);
  const seenEventsRef = useRef(new Set<string>());
  const seenSuggestionsRef = useRef(new Set<string>());
  const lastPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const presenceDraftRef = useRef<PresenceState>({
    persona,
    status: basePresenceStatus(persona),
    lastSeen: Date.now()
  });
  const presenceTimerRef = useRef<number | undefined>(undefined);

  const addMessage = useCallback((message: CollaborationMessage) => {
    setMessages((current) => [message, ...current].slice(0, 60));

    if (message.type === "presence.state") {
      setPresence((current) => ({
        ...current,
        [message.presence.persona.id]: message.presence
      }));
    }

    if (message.type === "activity.event") {
      if (seenEventsRef.current.has(message.event.id)) return;
      seenEventsRef.current.add(message.event.id);
      setEvents((current) => [message.event, ...current].slice(0, 40));
    }

    if (message.type === "suggestion.event") {
      const suggestion = parseSuggestion(message.suggestion);
      if (!suggestion) return;
      seenSuggestionsRef.current.add(suggestion.id);
      setSuggestions((current) => {
        const existing = current.findIndex((item) => item.id === suggestion.id);
        if (existing === -1) return [suggestion, ...current];
        const next = [...current];
        next[existing] = suggestion;
        return next;
      });
    }
  }, []);

	  const publishActivity = useCallback(
    (actor: Persona, type: string, message: string, payload?: Record<string, unknown>) => {
      const event = createActivityEvent({
        type,
        channel: channels.activity,
        actor,
        message,
        payload
      });
      providerRef.current?.publishActivity(event);
    },
    [channels.activity]
  );

  const publishPresence = useCallback(
    (patch: PresencePatch = {}, immediate = false) => {
      const next: PresenceState = {
        ...presenceDraftRef.current,
        ...patch,
        persona,
        status: patch.status ?? presenceDraftRef.current.status ?? basePresenceStatus(persona),
        lastSeen: Date.now()
      };
      presenceDraftRef.current = next;

      const send = () => {
        window.clearTimeout(presenceTimerRef.current);
        presenceTimerRef.current = undefined;
        providerRef.current?.publishPresence(presenceDraftRef.current);
      };

      if (immediate) {
        send();
        return;
      }

      if (presenceTimerRef.current) return;
      presenceTimerRef.current = window.setTimeout(send, 250);
    },
    [persona]
  );

  useEffect(() => {
    let cancelled = false;
    let provider: PubNubYjsProvider | null = null;
    let doc: Y.Doc | null = null;

    async function boot() {
      const tokenResponse = await fetch(
        `/api/pubnub-token?releaseId=${encodeURIComponent(releaseId)}&persona=${persona.role}`
      ).then((res) => res.json() as Promise<PubNubTokenPayload>);

      const snapshotResponse = await fetch(
        `/api/collab/snapshot?releaseId=${encodeURIComponent(releaseId)}`
      ).then((res) => res.json());

      if (cancelled) return;

      doc = new Y.Doc();
      const snapshot = snapshotResponse.snapshot as
        | { updateB64?: string }
        | null;

      if (snapshot?.updateB64) {
        try {
          Y.applyUpdate(doc, base64ToUint8(snapshot.updateB64));
          setShouldSeedDocument(false);
        } catch {
          setShouldSeedDocument(persona.role === "customer");
        }
      } else {
        setShouldSeedDocument(persona.role === "customer");
      }

      const mode: TransportMode =
        tokenResponse.mode === "pubnub" ? "pubnub" : "local";
      setTransportMode(mode);

      const pubnub = await createBrowserPubNub({
        mode,
        publishKey: tokenResponse.publishKey,
        subscribeKey: tokenResponse.subscribeKey,
        token: tokenResponse.token,
        userId: tokenResponse.userId,
        user: persona
      });

      if (cancelled) return;

      provider = new PubNubYjsProvider({
        ydoc: doc,
        releaseId,
        channels,
        clientId,
        mode,
        pubnub,
        onMessage: addMessage
      });

      providerRef.current = provider;
      setYdoc(doc);

      const joined = createActivityEvent({
        type: "reviewer.joined",
        channel: channels.activity,
        actor: persona,
        message: `${persona.name} joined the review room.`
      });
      provider.publishActivity(joined);
    }

    void boot();

    return () => {
      cancelled = true;
      provider?.destroy();
      providerRef.current = null;
      doc?.destroy();
      setYdoc(null);
    };
  }, [addMessage, channels, clientId, persona, releaseId]);

  useEffect(() => {
    presenceDraftRef.current = {
      persona,
      status: basePresenceStatus(persona),
      lastSeen: Date.now()
    };
    publishPresence({}, true);

    const timer = window.setInterval(() => {
      publishPresence({ status: basePresenceStatus(persona) }, true);
    }, 5_000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(presenceTimerRef.current);
    };
  }, [persona, providerRef.current, publishPresence]);

  useEffect(() => {
    function publishPointer(clientX: number, clientY: number) {
      publishPresence({
        mouse: {
          pageX: clientX + window.scrollX,
          pageY: clientY + window.scrollY,
          viewportX: clientX,
          viewportY: clientY,
          updatedAt: Date.now()
        }
      });
    }

    function handlePointerMove(event: PointerEvent) {
      lastPointerRef.current = {
        clientX: event.clientX,
        clientY: event.clientY
      };
      publishPointer(event.clientX, event.clientY);
    }

    function handleViewportChange() {
      if (!lastPointerRef.current) return;
      publishPointer(
        lastPointerRef.current.clientX,
        lastPointerRef.current.clientY
      );
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", handleViewportChange, { passive: true });
    window.addEventListener("resize", handleViewportChange);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleViewportChange);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [publishPresence]);

  useEffect(() => {
    if (!editor) return;

    const publishCaret = () => {
      if (!editor.view.hasFocus()) return;
      const selection = editor.state.selection;
      const coords = editor.view.coordsAtPos(selection.head);
      publishPresence({
        status: "typing",
        caret: {
          ...normalizeViewportPoint(coords.left, coords.top),
          head: selection.head,
          from: selection.from,
          to: selection.to,
          updatedAt: Date.now()
        }
      });
    };

    const publishIdle = () => {
      publishPresence({ status: basePresenceStatus(persona) }, true);
    };

    editor.on("selectionUpdate", publishCaret);
    editor.on("transaction", publishCaret);
    editor.on("focus", publishCaret);
    editor.on("blur", publishIdle);

    return () => {
      editor.off("selectionUpdate", publishCaret);
      editor.off("transaction", publishCaret);
      editor.off("focus", publishCaret);
      editor.off("blur", publishIdle);
    };
  }, [editor, persona, publishPresence]);

  const persistSnapshot = useCallback(
    (currentEditor: Editor | null, currentDoc: Y.Doc | null) => {
      if (!currentEditor || !currentDoc) return;
      void fetch("/api/collab/snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          releaseId,
          updateB64: uint8ToBase64(Y.encodeStateAsUpdate(currentDoc)),
          html: currentEditor.getHTML(),
          text: currentEditor.getText()
        })
      });
    },
    [releaseId]
  );

  useEffect(() => {
    if (!ydoc || !editor) return;
    let timer: number | undefined;

    const persist = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        persistSnapshot(editor, ydoc);
      }, 600);
    };

    ydoc.on("update", persist);
    return () => {
      ydoc.off("update", persist);
      window.clearTimeout(timer);
    };
  }, [editor, persistSnapshot, ydoc]);

  const customerUrl = `/?${new URLSearchParams({ releaseId }).toString()}`;
  const reviewerUrl = `?${new URLSearchParams({
    persona: "reviewer",
    releaseId
  }).toString()}`;
  const collaboratorUrl = persona.role === "reviewer" ? customerUrl : reviewerUrl;
  const collaboratorLabel =
    persona.role === "reviewer" ? "Open customer view" : "Open reviewer view";
  const counterpart =
    persona.role === "reviewer" ? personas.customer : personas.reviewer;
  const initialHtml = useMemo(() => bodyToHtml(seedRelease.body), []);

  async function askAiReviewer() {
    if (!editor || askingAi) return;
    setAskingAi(true);

    providerRef.current?.publishPresence({
      persona: personas.ai,
      status: "reading",
      lastSeen: Date.now()
    });
    publishActivity(
      personas.ai,
      "ai.reviewer.joined",
      "AI Editorial Reviewer joined the room."
    );
    publishActivity(
      personas.ai,
      "ai.reviewer.status",
      "Checking lede clarity and wire-service style."
    );

    const response = await fetch("/api/ai-reviewer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: seedRelease.title,
        dateline: seedRelease.dateline,
        body: editor.getText(),
        mode: "ap_style_review"
      })
    }).then((res) => res.json());

    const now = new Date().toISOString();
    const aiSuggestions: ReviewSuggestion[] = (response.suggestions ?? []).map(
      (item: {
        targetQuote: string;
        replacement: string;
        summary: string;
        rationale: string;
      }, index: number): ReviewSuggestion => ({
        id: `ai_sug_${Date.now()}_${index}`,
        source: "ai",
        authorName: personas.ai.name,
        targetQuote: item.targetQuote,
        replacement: item.replacement,
        summary: item.summary,
        rationale: item.rationale,
        status: "open",
        createdAt: now
      })
    );

    aiSuggestions.forEach((suggestion: ReviewSuggestion) => {
      providerRef.current?.publishSuggestion(suggestion);
      publishActivity(
        personas.ai,
        "suggestion.created",
        `${personas.ai.name} suggested: ${suggestion.summary}`,
        { suggestionId: suggestion.id }
      );
    });

    providerRef.current?.publishPresence({
      persona: personas.ai,
      status: "waiting",
      lastSeen: Date.now()
    });
    publishActivity(
      personas.ai,
      "ai.reviewer.done",
      "AI Editorial Reviewer finished the pass."
    );
    setAskingAi(false);
  }

  function createReviewerSuggestion() {
    if (!editor) return;
    const text = editor.getText();
    const targetQuote = text.split(/\n+/).find(Boolean) || text.slice(0, 180);
    const suggestion: ReviewSuggestion = {
      id: `reviewer_sug_${Date.now()}`,
      source: "reviewer",
      authorName: personas.reviewer.name,
      targetQuote,
      replacement: targetQuote.replace("designed to help", "built to help"),
      summary: "Sharpen product positioning",
      rationale:
        "The revised wording is more direct and keeps the announcement focused on the product outcome.",
      status: "open",
      createdAt: new Date().toISOString()
    };
    providerRef.current?.publishSuggestion(suggestion);
    publishActivity(
      personas.reviewer,
      "suggestion.created",
      `${personas.reviewer.name} added a suggestion.`,
      { suggestionId: suggestion.id }
    );
  }

  function acceptSuggestion(suggestion: ReviewSuggestion) {
    if (!editor) return;
    const currentText = editor.getText();
    const nextText = currentText.includes(suggestion.targetQuote)
      ? currentText.replace(suggestion.targetQuote, suggestion.replacement)
      : `${currentText}\n\n${suggestion.replacement}`;

    editor.commands.setContent(bodyToHtml(nextText));
    const updated = { ...suggestion, status: "accepted" as const };
    providerRef.current?.publishSuggestion(updated);
    publishActivity(
      persona,
      "suggestion.accepted",
      `${persona.name} accepted: ${suggestion.summary}`,
      { suggestionId: suggestion.id }
    );
  }

  function rejectSuggestion(suggestion: ReviewSuggestion) {
    const updated = { ...suggestion, status: "rejected" as const };
    providerRef.current?.publishSuggestion(updated);
    publishActivity(
      persona,
      "suggestion.rejected",
      `${persona.name} rejected: ${suggestion.summary}`,
      { suggestionId: suggestion.id }
    );
  }

  function commitDraft() {
    setCommitted(true);
    publishActivity(
      persona,
      "draft.committed",
      `${persona.name} committed the accepted collaborative draft.`,
      { releaseId }
    );
  }

  if (!ydoc) {
    return <main className="loading-screen">Opening collaborative review room</main>;
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <span className="eyebrow">Pitchwire Review Room</span>
          <h1>{seedRelease.title}</h1>
          <p>{seedRelease.dateline} · {seedRelease.status.replace("_", " ")}</p>
          <div className="window-context" aria-label="Demo role context">
            <span
              className="window-pill active"
              style={{ borderColor: persona.color }}
            >
              <span>This window</span>
              <strong>{personaRoleLabel(persona.role)} · {persona.name}</strong>
            </span>
            <span className="window-pill">
              <span>Companion view</span>
              <strong>{personaRoleLabel(counterpart.role)} · {counterpart.name}</strong>
            </span>
          </div>
        </div>
        <div className="topbar-actions">
          <a className="secondary-action" href={collaboratorUrl} target="_blank">
            <ExternalLink size={16} />
            {collaboratorLabel}
          </a>
          <button className="primary-action" type="button" onClick={commitDraft}>
            {committed ? <CheckCircle2 size={16} /> : <Save size={16} />}
            {committed ? "Committed" : "Commit draft"}
          </button>
        </div>
      </header>

      <section className={transportMode === "pubnub" ? "status-banner live" : "status-banner local"}>
        <strong>{transportMode === "pubnub" ? "PubNub live mode" : "Local fallback mode"}</strong>
        <span>
          {transportMode === "pubnub"
            ? "Realtime document, presence, activity, and suggestion events are moving through PubNub."
            : "Add PubNub keys to .env.local and restart the dev server to use real PubNub transport."}
        </span>
      </section>

      <PresenceStrip
        currentPersonaId={persona.id}
        states={Object.values(presence)}
      />
      <PresenceOverlay
        currentPersonaId={persona.id}
        editor={editor}
        states={Object.values(presence)}
      />

      <div className="workspace-grid">
        <div className="editor-column">
          <CollaborativeEditor
            ydoc={ydoc}
            initialHtml={initialHtml}
            shouldSeedDocument={shouldSeedDocument}
            onEditorReady={setEditor}
            onDocumentSeeded={(seededEditor) => {
              setShouldSeedDocument(false);
              persistSnapshot(seededEditor, ydoc);
            }}
          />
        </div>
        <aside className="side-column">
          <SuggestionsPanel
            persona={persona}
            suggestions={suggestions}
            askingAi={askingAi}
            onAskAi={askAiReviewer}
            onCreateReviewerSuggestion={createReviewerSuggestion}
            onAccept={acceptSuggestion}
            onReject={rejectSuggestion}
          />
          <ActivityFeed events={events} />
          <EventInspector messages={messages} mode={transportMode} />
        </aside>
      </div>
    </main>
  );
}

function basePresenceStatus(persona: Persona) {
  if (persona.role === "reviewer") return "reviewing";
  if (persona.role === "ai") return "waiting";
  return "editing";
}

function personaRoleLabel(role: PersonaRole) {
  if (role === "customer") return "Customer editor";
  if (role === "reviewer") return "Pitchwire reviewer";
  return "AI reviewer";
}

function normalizeViewportPoint(clientX: number, clientY: number) {
  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  return {
    x: clamp(clientX / width),
    y: clamp(clientY / height)
  };
}

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

function PresenceOverlay({
  states,
  currentPersonaId,
  editor
}: {
  states: PresenceState[];
  currentPersonaId: string;
  editor: Editor | null;
}) {
  const [viewportTick, setViewportTick] = useState(0);
  const now = Date.now();
  const activeRemoteStates = states.filter(
    (state) =>
      state.persona.id !== currentPersonaId &&
      now - state.lastSeen < 20_000 &&
      (isFresh(state.mouse?.updatedAt, now) || isFresh(state.caret?.updatedAt, now))
  );

  useEffect(() => {
    let frame = 0;
    const updateViewport = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        setViewportTick((current) => current + 1);
      });
    };

    window.addEventListener("scroll", updateViewport, true);
    window.addEventListener("resize", updateViewport);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateViewport, true);
      window.removeEventListener("resize", updateViewport);
    };
  }, []);

  return (
    <div className="presence-overlay" aria-hidden="true">
      {activeRemoteStates.map((state) => {
        const pointerPosition = getLocalPointerPosition(state);
        const caretPosition = getLocalCaretPosition(editor, state);
        void viewportTick;
        return (
          <div key={state.persona.id}>
            {state.mouse && isFresh(state.mouse.updatedAt, now) && pointerPosition ? (
              <div
                className="remote-pointer"
                style={{
                  left: pointerPosition.left,
                  top: pointerPosition.top,
                  color: state.persona.color
                }}
              >
                <span className="remote-pointer-arrow">◆</span>
                <span
                  className="remote-pointer-label"
                  style={{ backgroundColor: state.persona.color }}
                >
                  {state.persona.name}
                </span>
              </div>
            ) : null}
            {state.caret && isFresh(state.caret.updatedAt, now) && caretPosition ? (
              <div
                className="remote-caret"
                style={{
                  left: caretPosition.left,
                  top: caretPosition.top,
                  borderColor: state.persona.color
                }}
              >
                <span style={{ backgroundColor: state.persona.color }}>
                  {state.persona.name} typing
                </span>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function getLocalCaretPosition(editor: Editor | null, state: PresenceState) {
  if (!state.caret) return null;

  if (editor) {
    try {
      const docSize = editor.state.doc.content.size;
      const position = Math.min(Math.max(state.caret.head, 1), docSize);
      const coords = editor.view.coordsAtPos(position);
      return {
        left: `${coords.left}px`,
        top: `${coords.top}px`
      };
    } catch {
      return null;
    }
  }

  return {
    left: `${state.caret.x * 100}%`,
    top: `${state.caret.y * 100}%`
  };
}

function getLocalPointerPosition(state: PresenceState) {
  if (!state.mouse) return null;

  const legacyMouse = state.mouse as PresenceState["mouse"] & {
    x?: number;
    y?: number;
  };

  const pageX =
    typeof state.mouse.pageX === "number"
      ? state.mouse.pageX
      : typeof legacyMouse.x === "number"
        ? legacyMouse.x * window.innerWidth + window.scrollX
        : null;
  const pageY =
    typeof state.mouse.pageY === "number"
      ? state.mouse.pageY
      : typeof legacyMouse.y === "number"
        ? legacyMouse.y * window.innerHeight + window.scrollY
        : null;

  if (pageX === null || pageY === null) return null;

  const viewportX = pageX - window.scrollX;
  const viewportY = pageY - window.scrollY;
  const buffer = 32;
  if (
    viewportX < -buffer ||
    viewportY < -buffer ||
    viewportX > window.innerWidth + buffer ||
    viewportY > window.innerHeight + buffer
  ) {
    return null;
  }

  return {
    left: `${viewportX}px`,
    top: `${viewportY}px`
  };
}

function isFresh(updatedAt: number | undefined, now: number) {
  return typeof updatedAt === "number" && now - updatedAt < 8_000;
}

function parseSuggestion(value: unknown): ReviewSuggestion | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<ReviewSuggestion>;
  if (
    !item.id ||
    !item.targetQuote ||
    !item.replacement ||
    !item.summary ||
    !item.rationale
  ) {
    return null;
  }
  return {
    id: item.id,
    source: item.source === "reviewer" ? "reviewer" : item.source === "customer" ? "customer" : "ai",
    authorName: item.authorName || "Reviewer",
    targetQuote: item.targetQuote,
    replacement: item.replacement,
    summary: item.summary,
    rationale: item.rationale,
    status:
      item.status === "accepted" || item.status === "rejected"
        ? item.status
        : "open",
    createdAt: item.createdAt || new Date().toISOString()
  };
}
