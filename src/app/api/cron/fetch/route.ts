import { NextResponse } from "next/server";
import { runFetch } from "@/lib/ingest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called by Vercel Cron (see vercel.json). Vercel sends
// "Authorization: Bearer <CRON_SECRET>" automatically when CRON_SECRET is set.
// You can also call it yourself: curl -H "Authorization: Bearer $CRON_SECRET" https://your-app/api/cron/fetch
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await runFetch();
  return NextResponse.json(summary);
}
