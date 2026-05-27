import { NextRequest, NextResponse } from "next/server";
import { createReleaseRoomToken } from "@/lib/pubnub/server";

export async function GET(req: NextRequest) {
  const releaseId = req.nextUrl.searchParams.get("releaseId") || "rel_demo";
  const persona = req.nextUrl.searchParams.get("persona") || "customer";
  const userId = `demo_${persona}`;

  const token = await createReleaseRoomToken(releaseId, userId);

  return NextResponse.json(token);
}
