import { NextRequest, NextResponse } from "next/server";
import { seedRelease } from "@/lib/demo/seed-release";

interface SnapshotRecord {
  updateB64: string;
  html?: string;
  text?: string;
  updatedAt: string;
}

const globalForSnapshots = globalThis as typeof globalThis & {
  pitchwireCollabSnapshots?: Map<string, SnapshotRecord>;
};

const snapshots =
  globalForSnapshots.pitchwireCollabSnapshots ??
  new Map<string, SnapshotRecord>();

globalForSnapshots.pitchwireCollabSnapshots = snapshots;

export async function GET(req: NextRequest) {
  const releaseId = req.nextUrl.searchParams.get("releaseId") || seedRelease.id;
  const snapshot = snapshots.get(releaseId) ?? null;

  return NextResponse.json({
    release: seedRelease,
    snapshot
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    releaseId?: string;
    updateB64?: string;
    html?: string;
    text?: string;
  };

  if (!body.releaseId || !body.updateB64) {
    return NextResponse.json(
      { error: "releaseId and updateB64 are required" },
      { status: 422 }
    );
  }

  if (body.updateB64.length > 1_000_000) {
    return NextResponse.json(
      { error: "snapshot is too large for prototype storage" },
      { status: 413 }
    );
  }

  snapshots.set(body.releaseId, {
    updateB64: body.updateB64,
    html: body.html,
    text: body.text,
    updatedAt: new Date().toISOString()
  });

  return NextResponse.json({ ok: true });
}
