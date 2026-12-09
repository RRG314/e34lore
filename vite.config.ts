import vinext from "vinext";
import {scannerRuntimeDev} from "./scripts/vite/scanner-runtime-plugin";
import {e30ReleasePlugin} from "./scripts/vite/e30-release-plugin.mjs";
import {e36CompactPreviewPlugin} from "./scripts/vite/e36-compact-preview-plugin.mjs";
import {e36ReleasePlugin,e36ReleaseEnabled} from "./scripts/vite/e36-release-plugin.mjs";
import {local525iFit} from "./scripts/vite/525i-fit-preview-plugin.mjs";
import {localE34Detail} from "./scripts/vite/e34-detail-preview-plugin.mjs";
import{buildReview}from"./scripts/vite/build-review-plugin.mjs";
import {featuredDemoMedia} from './scripts/vite/featured-demo-media-plugin.mjs';
import { defineConfig, loadEnv, type Plugin } from "vite";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";
import { sites } from "./scripts/vite/sites-vite-plugin";
import { connectorPreview } from "./scripts/vite/connector-preview-plugin.mjs";
import { immutableAssetAliases } from "./scripts/ip/immutable-asset-aliases.mjs";
import { groupAssetAliases } from "./lib/immutable-asset-aliases";
import { siteBackend, siteContent } from "./scripts/site-content.mjs";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const hostingFile = new URL("./.openai/hosting.json", import.meta.url);
const { d1, r2 }: { d1?: string | null; r2?: string | null } =
  existsSync(hostingFile) ? JSON.parse(readFileSync(hostingFile, "utf8")) : {};

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

const localManagementOnly: Plugin = {
  name: "local-management-only",
  enforce: "pre",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const address = request.socket.remoteAddress;
      const loopback = address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
      let pathname: string;
      try { pathname = decodeURIComponent(new URL(request.url || "/", "http://localhost").pathname); }
      catch { response.writeHead(400).end(); return; }
      const clientCache = /^\/work\/vite-cache\/deps\/[a-zA-Z0-9_@.-]+\.(?:js|js\.map)$/.test(pathname);
      const filePath = pathname.startsWith('/@fs/') ? resolve(pathname.slice(4)) : '';
      const dependency = filePath.startsWith(realpathSync('node_modules')+'/') || filePath.startsWith(resolve('work/vite-cache/deps')+'/');
      if (!loopback && ((!clientCache && /^\/(?:private|work|\.git|\.codex)(?:\/|$)/.test(pathname)) ||
        (filePath && !dependency))) {
        response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }).end("Local source access only.");
        return;
      }
      if (!loopback && (pathname.startsWith("/cdn-cgi/local") || pathname.startsWith("/__open-in-editor") || pathname.startsWith("/__inspect"))) {
        response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }).end("Local access only.");
        return;
      }
      next();
    });
  },
};

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async ({ command, mode }) => {
  configureToolEnvironment(process.cwd());

  const env = loadEnv(mode, process.cwd(), ["NEXT_PUBLIC_SUPABASE_", "E34_SITE_MODE"]);
  const content = siteContent();
  const browserBackend = siteBackend(env, content, command);
  const snapshotPreview = command === 'serve' && process.env.E34_PREVIEW_SNAPSHOT === '1';

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    publicDir: content.publicDir,
    // Package released public assets once, after Vite has built all environments.
    // Copying this tree into every server build multiplies temporary disk use.
    build: {copyPublicDir: !(content.release && process.env.E34_E30_BUILD === '1')},
    cacheDir: "work/vite-cache",
    define: {
      __E34_BROWSER_BACKEND__: JSON.stringify(browserBackend),
      __E34_DEMO_ASSETS__: JSON.stringify(!content.release),
      "import.meta.env.E34_E36_BUILD": JSON.stringify(e36ReleaseEnabled()),
      ...(!content.release ? {"import.meta.env.E34_E30_BUILD": "true"} : {}),
      __IMMUTABLE_ASSET_ALIAS_GROUPS__: JSON.stringify(command === "build" && content.release && process.env.E34_E30_BUILD === "1"
        ? groupAssetAliases(immutableAssetAliases(content.publicDir)) : []),
    },
    server: {
      fs: {
        deny: [
          ".env", ".env.*", "*.{crt,pem,key,p12,pfx,cer,der}", ".npmrc", ".yarnrc.yml",
          "**/.git/**", "**/.openai/**", "**/private/**", "**/work/**", "**/outputs/**",
          "**/database/**", "**/supabase/migrations/**",
          "**/supabase/functions/*/index.ts", "**/data/ip/quarantine/**",
        ],
      },
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      watch: snapshotPreview ? null : {
        ignored: ["**/work/**", "**/dist/**", "**/.wrangler/**", "**/.sites-runtime/**"],
        ...(isCodexSeatbeltSandbox ? {useFsEvents: false, usePolling: true} : {}),
      },
      ...(snapshotPreview ? {hmr:false} : {}),
    },
    // Scanner is capture-and-analyze on WASM; exclude unused WebGPU/WebNN variants
    // (their 25.6 MiB assets exceed the existing Workers asset limit).
    resolve: {
      alias: [
        {
          find: "onnxruntime-web/webgpu",
          replacement: new URL(
            "./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs",
            import.meta.url,
          ).pathname,
        },
      ],
    },
    worker: {
      format: "es" as const,
      plugins: () => [
        {
          name: "e34-worker-environment-guards",
          enforce: "pre" as const,
          // Vinext folds `typeof window` to "object" in client builds. Dedicated
          // workers have no window; preserve Transformers' real worker detection.
          transform(code: string, id: string) {
            if (
              id
                .replaceAll("\\", "/")
                .includes("/@huggingface/transformers/dist/transformers.web.js")
            )
              return {
                code: code.replaceAll(
                  "typeof window",
                  "typeof globalThis.window",
                ),
                map: null,
              };
          },
        },
      ],
    },
    plugins: [localManagementOnly, featuredDemoMedia(command), buildReview(command), content.release && local525iFit(command), content.release && localE34Detail(command), content.release && e30ReleasePlugin(command, content.publicDir), e36ReleasePlugin(command,content), e36CompactPreviewPlugin(command,content),
      scannerRuntimeDev(content.publicDir, content.release),
      vinext(),
      sites({ mockAuth: !managedLinux && browserBackend.mode !== "demo" }),
      browserBackend.mode !== "demo" && connectorPreview(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: {
          ...localBindingConfig,
          assets: {binding:'ASSETS',run_worker_first:['/models/*','/catalog/workshop/*','/scanner-runtime/*']},
          ...(command === "serve" && browserBackend.mode !== "demo"
            ? {
                services: [
                  {
                    binding: "CONNECTORS",
                    service: "sites-connector-preview",
                    entrypoint: "ConnectorPreview",
                  },
                ],
              }
            : {}),
        },
        ...(command === "serve" && browserBackend.mode !== "demo"
          ? {
              auxiliaryWorkers: [
                {
                  config: {
                    name: "sites-connector-preview",
                    main: "./scripts/connector-preview/worker.mjs",
                    compatibility_date: "2026-05-15",
                  },
                },
              ],
            }
          : {}),
      }),
    ],
  };
});
