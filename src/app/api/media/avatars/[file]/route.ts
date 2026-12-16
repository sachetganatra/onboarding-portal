import { NextResponse } from "next/server";
import { AVATAR_SAMPLES } from "@/lib/media-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Legacy /api/media/... URLs redirect to the static files in /public/media. */
export async function GET(request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const id = file.replace(/\.(jpg|jpeg|png|webp|svg)$/i, "").toLowerCase();
  const sample = AVATAR_SAMPLES.find((item) => item.id === id);
  if (!sample) return new Response("Not found", { status: 404 });
  return NextResponse.redirect(new URL(sample.src, request.url), 308);
}
