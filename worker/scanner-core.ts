import {scannerCorePayloadPath} from '../lib/scanner-core-contract.mjs';

type Assets = {fetch(request: Request): Promise<Response>};

/** Keep the established script URLs; stream the packaged payload as JavaScript. */
export async function scannerCoreResponse(request: Request, assets: Assets): Promise<Response | null> {
  const payload = scannerCorePayloadPath(new URL(request.url).pathname);
  if (!payload || !['GET', 'HEAD'].includes(request.method)) return null;
  const source = await assets.fetch(new Request(new URL(payload, request.url), {
    method: request.method, headers: {'Accept-Encoding': 'identity'},
  }));
  if (!source.ok) return new Response(null, {status: source.status, headers: {'Cache-Control': 'no-store'}});
  const headers = new Headers(source.headers);
  for (const name of ['Content-Encoding', 'Content-Length', 'ETag']) headers.delete(name);
  headers.set('Content-Type', 'application/javascript; charset=utf-8');
  headers.set('Cache-Control', 'public, max-age=3600');
  const body = request.method === 'HEAD' || !source.body ? null : source.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(body, {status: source.status, headers});
}
