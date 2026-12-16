import { NextResponse } from "next/server";
import { VOICE_SAMPLES } from "@/lib/media-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const sample = VOICE_SAMPLES.find((item) => item.src.endsWith(`/${file}`) || item.src.endsWith(file));
  if (!sample) return new Response("Not found", { status: 404 });
  return NextResponse.redirect(new URL(sample.src, request.url), 308);
}
