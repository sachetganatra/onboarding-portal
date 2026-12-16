import { AVATAR_SAMPLES } from "@/lib/media-catalog";

export const runtime = "nodejs";
export const dynamic = "force-static";

function hueFor(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash % 360;
}

function avatarSvg(id: string, name: string): string {
  const hue = hueFor(id);
  const number = id.replace(/\D/g, "") || "1";
  const label = number.padStart(2, "0").slice(-2);
  const safeName = name.replace(/[<>&"]/g, "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480" role="img" aria-label="${safeName}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="hsl(${hue} 42% 78%)"/>
      <stop offset="100%" stop-color="hsl(${(hue + 40) % 360} 38% 58%)"/>
    </linearGradient>
  </defs>
  <rect width="480" height="480" rx="48" fill="url(#bg)"/>
  <circle cx="240" cy="188" r="86" fill="hsl(${hue} 28% 92%)"/>
  <ellipse cx="240" cy="360" rx="140" ry="110" fill="hsl(${hue} 28% 92%)"/>
  <text x="240" y="208" text-anchor="middle" font-family="Georgia, serif" font-size="64" fill="hsl(${hue} 35% 28%)">${label}</text>
</svg>`;
}

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const id = file.replace(/\.(jpg|jpeg|png|webp|svg)$/i, "");
  const sample = AVATAR_SAMPLES.find((item) => item.id === id);
  if (!sample) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(avatarSvg(sample.id, sample.name), {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=86400, immutable",
    },
  });
}
