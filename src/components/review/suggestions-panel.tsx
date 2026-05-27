"use client";

import { Bot, Check, Sparkles, X } from "lucide-react";
import type { Persona, ReviewSuggestion } from "@/lib/demo/types";

interface SuggestionsPanelProps {
  persona: Persona;
  suggestions: ReviewSuggestion[];
  askingAi: boolean;
  onAskAi: () => void;
  onCreateReviewerSuggestion: () => void;
  onAccept: (suggestion: ReviewSuggestion) => void;
  onReject: (suggestion: ReviewSuggestion) => void;
}

export function SuggestionsPanel({
  persona,
  suggestions,
  askingAi,
  onAskAi,
  onCreateReviewerSuggestion,
  onAccept,
  onReject
}: SuggestionsPanelProps) {
  return (
    <section className="panel suggestions-panel" aria-label="Review suggestions">
      <div className="panel-heading">
        <h2>Suggestions</h2>
        <span>{suggestions.filter((s) => s.status === "open").length} open</span>
      </div>
      <div className="suggestion-actions">
        <button
          className="primary-action"
          type="button"
          onClick={onAskAi}
          disabled={askingAi}
        >
          <Bot size={16} />
          {askingAi ? "Reviewing" : "Ask AI Reviewer"}
        </button>
        {persona.role === "reviewer" && (
          <button
            className="secondary-action"
            type="button"
            onClick={onCreateReviewerSuggestion}
          >
            <Sparkles size={16} />
            Add suggestion
          </button>
        )}
      </div>
      <div className="suggestion-list">
        {suggestions.length === 0 && (
          <div className="empty-state">No suggestions yet.</div>
        )}
        {suggestions.map((suggestion) => (
          <article
            className={`suggestion-card ${suggestion.status}`}
            key={suggestion.id}
          >
            <div className="suggestion-meta">
              <span>{suggestion.authorName}</span>
              <span>{suggestion.status}</span>
            </div>
            <h3>{suggestion.summary}</h3>
            <p>{suggestion.rationale}</p>
            <div className="suggestion-diff">
              <del>{suggestion.targetQuote}</del>
              <ins>{suggestion.replacement}</ins>
            </div>
            {suggestion.status === "open" && (
              <div className="suggestion-buttons">
                <button type="button" onClick={() => onAccept(suggestion)}>
                  <Check size={15} />
                  Accept
                </button>
                <button type="button" onClick={() => onReject(suggestion)}>
                  <X size={15} />
                  Reject
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
