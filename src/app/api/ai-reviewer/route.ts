import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

interface AiReviewerRequest {
  title: string;
  dateline?: string;
  body: string;
  mode?: "ap_style_review";
  assets?: Array<{
    fileName: string;
    fileType: string;
    fileSize: number;
    caption?: string;
    altText?: string;
    extractedText?: string;
  }>;
}

interface AiSuggestion {
  targetQuote: string;
  replacement: string;
  summary: string;
  rationale: string;
}

export async function POST(req: NextRequest) {
  const input = (await req.json()) as AiReviewerRequest;

  if (!input.title || !input.body) {
    return NextResponse.json(
      { error: "title and body are required" },
      { status: 422 }
    );
  }

  if (process.env.AI_FORCE_MOCK === "true" || !process.env.OPENAI_API_KEY) {
    return NextResponse.json({
      mode: "mock",
      suggestions: mockSuggestions(input.body)
    });
  }

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content: [
            "You are an experienced wire-service editor reviewing a collaborative press release draft.",
            "Return conservative suggestions as JSON only.",
            "Human approval is required before any edit is applied.",
            "",
            "Review against these Pitchwire editorial guardrails:",
            "- Headline should be factual, title case, not clickbait, and under 120 characters.",
            "- Dateline should follow AP-style city/date conventions.",
            "- If recommending dateline wording, use only the supplied dateline. If no dateline is supplied, use placeholders such as [CITY] and [Month day, year] instead of inventing a city, date, newswire, distributor, partner, or publication source.",
            "- The lede should quickly establish who, what, when, where, and why.",
            "- Body should follow inverted pyramid structure with paragraphs of 2-4 sentences.",
            "- Flag missing boilerplate/about section or media contact details.",
            "- Flag direct address outside quotes, excessive promotional language, ALL CAPS, and unattributed superlatives.",
            "- Flag unsubstantiated metrics, customer claims, financial figures, and regulated claims that need context or sourcing.",
            "- Flag forward-looking statements that need safe-harbor/disclaimer language.",
            "- Preserve facts. Do not invent facts, metrics, names, quotes, partners, customers, outlets, or publication claims.",
            "- Do not rewrite quotes except to suggest attribution or risk-reducing wording.",
            "- If asset metadata is supplied, review captions, alt text, extracted text, file type, and whether the asset introduces claims or conflicts with the release. Do not pretend to inspect raw file contents unless extracted text is supplied."
          ].join("\n")
        },
        {
          role: "user",
          content: JSON.stringify({
            title: input.title,
            dateline: input.dateline ?? null,
            body: input.body,
            assets: input.assets ?? [],
            request:
              "Return exactly two high-value suggestions. Each suggestion needs targetQuote, replacement, summary, and rationale. Prefer issues that a senior wire-service editor would actually raise before distribution."
          })
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "pitchwire_editorial_suggestions",
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["suggestions"],
            properties: {
              suggestions: {
                type: "array",
                minItems: 1,
                maxItems: 2,
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: [
                    "targetQuote",
                    "replacement",
                    "summary",
                    "rationale"
                  ],
                  properties: {
                    targetQuote: { type: "string" },
                    replacement: { type: "string" },
                    summary: { type: "string" },
                    rationale: { type: "string" }
                  }
                }
              }
            }
          }
        }
      }
    });

    const parsed = JSON.parse(response.output_text) as {
      suggestions: AiSuggestion[];
    };

    return NextResponse.json({
      mode: "openai",
      suggestions: parsed.suggestions.slice(0, 2)
    });
  } catch (error) {
    return NextResponse.json({
      mode: "fallback",
      warning:
        error instanceof Error
          ? `OpenAI reviewer failed: ${error.message}`
          : "OpenAI reviewer failed",
      suggestions: mockSuggestions(input.body)
    });
  }
}

function mockSuggestions(body: string): AiSuggestion[] {
  const paragraphs = body.split(/\n{2,}/).filter(Boolean);
  const lede = paragraphs[0] || body.slice(0, 220);
  const quote =
    paragraphs.find((paragraph) => paragraph.includes("\"")) ||
    paragraphs[paragraphs.length - 1] ||
    body.slice(0, 220);

  return [
    {
      targetQuote: lede,
      replacement:
        "Acme Corp today launched Acme Signal, an AI operations platform built to help regional healthcare groups coordinate administrative workflows, patient communications, and compliance reporting from a single workspace.",
      summary: "Tighten the lede",
      rationale:
        "A more direct launch sentence makes the news value easier to scan and keeps the product category near the front."
    },
    {
      targetQuote: quote,
      replacement: quote.replace(
        "being asked to do more with fewer resources",
        "balancing heavier administrative demand with tighter operating constraints"
      ),
      summary: "Make the quote more executive",
      rationale:
        "The revised phrasing sounds more precise while preserving the speaker's point."
    }
  ];
}
