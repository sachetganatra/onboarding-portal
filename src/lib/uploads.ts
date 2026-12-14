import { PortalError } from "./portal-error";

const MAX_FILE_BYTES = 4_000_000;
const MAX_ASSETS_PER_CLIENT = 40;
const MAX_TOTAL_BYTES_PER_CLIENT = 20_000_000;

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/webm",
  "audio/ogg",
  "application/pdf",
]);

const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MEDIA_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/webm",
  "audio/ogg",
]);

function looksLikeSvg(bytes: Uint8Array, fileName: string, mimeType: string): boolean {
  if (mimeType === "image/svg+xml" || mimeType.includes("svg")) return true;
  if (/\.svgz?$/i.test(fileName)) return true;
  const head = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 256)).trimStart().toLowerCase();
  return head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"));
}

export function normalizeUploadMime(mimeType: string): string {
  const mime = (mimeType || "application/octet-stream").split(";")[0]?.trim().toLowerCase() || "application/octet-stream";
  return mime;
}

export function assertAllowedUpload(input: { fileName: string; mimeType: string; bytes: Uint8Array }) {
  if (input.bytes.byteLength > MAX_FILE_BYTES) {
    throw new PortalError("Files need to be under 4 MB here, or paste a playable link.");
  }
  const mime = normalizeUploadMime(input.mimeType);
  if (looksLikeSvg(input.bytes, input.fileName, mime)) {
    throw new PortalError("SVG files are not allowed. Upload a PNG, JPEG, WebP, or GIF instead.");
  }
  if (!ALLOWED_MIME.has(mime)) {
    throw new PortalError("Upload a video, audio, PNG/JPEG/WebP/GIF image, or PDF, or paste a playable link.");
  }
  return mime;
}

export function assertRasterImage(mimeType: string) {
  const mime = normalizeUploadMime(mimeType);
  if (!IMAGE_MIME.has(mime)) {
    throw new PortalError("Upload a screenshot as PNG, JPEG, WebP, or GIF.");
  }
  return mime;
}

export function assetResponseHeaders(fileName: string, mimeType: string): HeadersInit {
  const mime = normalizeUploadMime(mimeType);
  const safeName = fileName.replaceAll(/["\r\n]/g, "") || "file";
  const disposition = MEDIA_MIME.has(mime) ? "inline" : "attachment";
  return {
    "content-type": mime,
    "content-disposition": `${disposition}; filename="${safeName}"`,
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; style-src 'none'; script-src 'none'",
  };
}

export const uploadLimits = {
  maxFileBytes: MAX_FILE_BYTES,
  maxAssetsPerClient: MAX_ASSETS_PER_CLIENT,
  maxTotalBytesPerClient: MAX_TOTAL_BYTES_PER_CLIENT,
};
