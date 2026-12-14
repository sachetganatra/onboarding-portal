import { headers } from "next/headers";
import { publicOrigin } from "./public-origin";

export async function requestOrigin(): Promise<string> {
  const headerList = await headers();
  const detected = publicOrigin(new Request("http://localhost", { headers: headerList }));
  if (!/localhost|127\.0\.0\.1/.test(detected)) return detected;
  const configured = process.env.PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  if (configured && !/localhost|127\.0\.0\.1/.test(configured)) return configured;
  return detected || configured || "http://localhost:3000";
}

export function launchLinks(
  origin: string,
  client: { intakeToken: string; technicalToken: string; previewToken: string },
) {
  return {
    client: `${origin}/c/${client.intakeToken}`,
    technical: `${origin}/t/${client.technicalToken}`,
    preview: `${origin}/p/${client.previewToken}`,
  };
}
