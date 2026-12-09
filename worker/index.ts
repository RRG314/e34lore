import handler from "vinext/server/fetch-handler";
import { secureResponse } from "./security";
import { noncommercialResponse } from "../src/site/site-use";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { expandAssetAliases, type AssetAliasGroup } from "../lib/immutable-asset-aliases";
import {scannerCoreResponse} from './scanner-core';

declare const __IMMUTABLE_ASSET_ALIAS_GROUPS__: readonly AssetAliasGroup[];
const assetAliases = expandAssetAliases(__IMMUTABLE_ASSET_ALIAS_GROUPS__);

const worker = {
  async fetch(request: Request, env: Cloudflare.Env & {ASSETS?:{fetch(request:Request):Promise<Response>}}, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const pathname = new URL(request.url).pathname;
    const restriction = noncommercialResponse(request);
    if (restriction) return secureResponse(request, restriction);
    if (env.ASSETS) {
      const core = await scannerCoreResponse(request, env.ASSETS);
      if (core) return secureResponse(request, core);
    }
    const asset = assetAliases[pathname];
    if (asset && (request.method === "GET" || request.method === "HEAD")) {
      return secureResponse(request, new Response(null, {
        status: 308,
        headers: { Location: asset, "Cache-Control": "public, max-age=31536000, immutable" },
      }));
    }
    if (env.ASSETS && /^(?:\/models\/|\/catalog\/workshop\/|\/scanner-runtime\/)/.test(pathname) && ['GET','HEAD'].includes(request.method)) {
      const response=await env.ASSETS.fetch(request);
      // Models, catalog JSON and OCR cores are precompressed during packaging. Preserve
      // HTTP content encoding rather than compressing the gzip stream twice.
      return secureResponse(request,response,response.headers.get('Content-Encoding')==='gzip');
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const response = await runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
    return secureResponse(request, response);
  },
};

export default worker;
