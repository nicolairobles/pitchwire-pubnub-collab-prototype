import type { Persona, ReleaseDraft } from "./types";

export const seedRelease: ReleaseDraft = {
  id: "rel_demo_pitchwire_001",
  title: "Acme Corp Launches AI Operations Platform for Regional Healthcare Groups",
  dateline: "CHICAGO, May 19, 2026",
  status: "needs_revision",
  body: [
    "Acme Corp today announced the launch of Acme Signal, a new AI operations platform designed to help regional healthcare groups coordinate administrative workflows, patient communications, and compliance reporting from one workspace.",
    "The company says early customers have reduced manual intake work by up to 40 percent while improving response times for patient support teams.",
    "Acme Signal combines workflow automation, secure document routing, and AI-assisted triage. The platform is currently available to healthcare organizations in the United States.",
    "\"Healthcare operations teams are being asked to do more with fewer resources,\" said Jordan Lee, CEO of Acme Corp. \"Acme Signal gives them a practical way to reduce repetitive work without losing control over sensitive workflows.\"",
    "Acme Corp plans to expand the platform with additional integrations for billing, scheduling, and patient engagement systems later this year."
  ].join("\n\n")
};

export const personas: Record<"customer" | "reviewer" | "ai", Persona> = {
  customer: {
    id: "customer_nora",
    name: "Nora Chen",
    role: "customer",
    color: "#2f6fed"
  },
  reviewer: {
    id: "reviewer_maya",
    name: "Maya Ortiz",
    role: "reviewer",
    color: "#0f8b6f"
  },
  ai: {
    id: "ai_editorial_reviewer",
    name: "AI Editorial Reviewer",
    role: "ai",
    color: "#8b5cf6"
  }
};

export function bodyToHtml(body: string): string {
  return body
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph.trim())}</p>`)
    .join("");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
