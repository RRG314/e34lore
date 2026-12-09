import settings from "../../data/site-use.json";

if (!["noncommercial-reference", "commercial"].includes(settings.mode)) {
  throw new Error("Invalid site-use configuration.");
}

export const recognitionFeaturesEnabled = settings.sponsorRecognition === true;

export const commercialFeaturesEnabled = settings.mode === "commercial";

export function commercialUnavailableResponse() {
  return new Response("Commercial services are not available on this reference site.", {
    status: 410,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
  });
}

export function noncommercialResponse(request: Request): Response | null {
  if (commercialFeaturesEnabled) return null;
  let path: string;
  try { path = decodeURIComponent(new URL(request.url).pathname); }
  catch { return null; }
  path = path.replace(/^\/(?:e30|e34|e36)(?=\/)/, "");
  if (!recognitionFeaturesEnabled && /^\/sponsors(?:\/|$)/.test(path)) {
    if (!["GET", "HEAD"].includes(request.method)) return commercialUnavailableResponse();
    return new Response(null, {
      status: 307,
      headers: { Location: new URL("/partnerships", request.url).href, "Cache-Control": "no-store" },
    });
  }
  if (/^\/go(?:\/|$)/.test(path)) return commercialUnavailableResponse();
  if (path === "/ads.txt") {
    return new Response(request.method === "HEAD" ? null : "# This site does not serve advertising.\n", {
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return null;
}
