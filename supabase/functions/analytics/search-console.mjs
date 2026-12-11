import { normalizeSearch } from "../_shared/analytics-contract.mjs";
export const properties = new Set([
  "sc-domain:e34lore.com",
  "https://e34lore.com/",
  "https://www.e34lore.com/",
]);
export function searchConsoleConfigured(config) {
  return !!(
    config?.serviceAccount ||
    (config?.clientId && config?.clientSecret && config?.refreshToken)
  );
}

const base64url = bytes => btoa(String.fromCharCode(...bytes))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const encode = value => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** The credential is server-only; Google receives a one-hour, read-only assertion. */
async function serviceAccountToken(value, fetcher) {
  try {
    const account = typeof value === 'string' ? JSON.parse(value) : value;
    if (
      account?.type !== 'service_account' ||
      !/^[a-z0-9._-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(account.client_email || '') ||
      !/^[a-f0-9]{40}$/.test(account.private_key_id || '') ||
      typeof account.private_key !== 'string' || account.private_key.length > 10000
    )
      throw Error('Invalid reporting credential');
    const pem = account.private_key
      .replace('-----BEGIN PRIVATE KEY-----', '')
      .replace('-----END PRIVATE KEY-----', '')
      .replace(/\s/g, '');
    const key = await crypto.subtle.importKey(
      'pkcs8', Uint8Array.from(atob(pem), c => c.charCodeAt(0)),
      {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign'],
    );
    const now = Math.floor(Date.now() / 1000);
    const assertion = encode({alg: 'RS256', typ: 'JWT', kid: account.private_key_id}) + '.' + encode({
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/webmasters.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    });
    const signature = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(assertion),
    );
    const response = await fetcher('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: assertion + '.' + base64url(new Uint8Array(signature)),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error('Google authorization failed');
    const token = await response.json();
    if (typeof token.access_token !== 'string' || token.token_type !== 'Bearer') throw Error('Invalid token');
    return token.access_token;
  } catch {
    throw Error('Search Console reporting authorization needs attention');
  }
}

export function dailySearchConsoleRange(now = new Date(), initial = false) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(part => part.type === type).value;
  const today = Date.parse(get('year') + '-' + get('month') + '-' + get('day') + 'T00:00:00Z');
  return {
    start: new Date(today - (initial ? 90 : 7) * 86400000).toISOString().slice(0, 10),
    end: new Date(today - 86400000).toISOString().slice(0, 10),
  };
}

export async function syncSearchConsole({start, end}, {rpc, providerConfig, knownPages}) {
  const accessToken = await refreshSearchConsole(providerConfig);
  const result = await searchConsoleReport({
    property: providerConfig.property || 'sc-domain:e34lore.com',
    start, end, accessToken, knownPages,
  });
  await rpc('analytics_gsc_import', {payload: result});
  return {synced: true, rows: result.rows.length, capped: result.capped};
}

/** Cron uses its own Vault key, never a member token or the service-role key. */
export async function dispatchSearchConsole(request, {rpc, providerConfig, knownPages, workerRuntime, now}) {
  const reply = (status, body) => new Response(JSON.stringify(body), {
    status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store'},
  });
  if (request.method !== 'POST') return reply(405, {error: 'Method not allowed'});
  try {
    const authorization = request.headers.get('authorization') || '';
    if (!/^Bearer [a-f0-9]{64}$/.test(authorization))
      return reply(403, {error: 'Worker authorization required'});
    const runtime = await workerRuntime?.();
    if (!runtime?.worker_key || authorization !== 'Bearer ' + runtime.worker_key)
      return reply(403, {error: 'Worker authorization required'});
    if (!searchConsoleConfigured(providerConfig))
      return reply(409, {error: 'Search Console authorization is not configured'});
    const current = now || new Date();
    if (runtime.last_synced && current.getTime() - Date.parse(runtime.last_synced) < 3600000)
      return reply(200, {synced: false, reason: 'recent_sync'});
    return reply(200, await syncSearchConsole(
      dailySearchConsoleRange(current, !runtime.last_synced), {rpc, providerConfig, knownPages},
    ));
  } catch {
    return reply(503, {error: 'Search Console daily sync could not complete'});
  }
}
/** Read-only, final web-search data. Google dates are Pacific, not site UTC days. */
export async function searchConsoleReport({
  property,
  start,
  end,
  accessToken,
  fetcher = fetch,
  knownPages,
}) {
  if (
    !properties.has(property) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(end) ||
    end < start ||
    (Date.parse(end) - Date.parse(start)) / 86400000 > 89
  )
    throw Error("Invalid E34 Search Console range");
  const endpoint =
    "https://www.googleapis.com/webmasters/v3/sites/" +
    encodeURIComponent(property) +
    "/searchAnalytics/query";
  const rows = [];
  let capped = false;
  for (const dimension of ["date", "query", "page"]) {
    const group = dimension === "date" ? ["date"] : ["date", dimension];
    for (let offset = 0; offset < 2000; offset += 1000) {
      const response = await fetcher(endpoint, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          startDate: start,
          endDate: end,
          dimensions: group,
          type: "web",
          dataState: "final",
          rowLimit: 1000,
          startRow: offset,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok)
        throw Error("Search Console access or provider request failed");
      const data = await response.json();
      if (
        !data ||
        typeof data !== "object" ||
        (data.rows !== undefined && !Array.isArray(data.rows))
      )
        throw Error("Invalid Search Console response");
      const source = data.rows || [];
      for (const r of source) {
        if (
          !Array.isArray(r.keys) ||
          r.keys.length !== group.length ||
          typeof r.keys[0] !== "string" ||
          r.keys[0] < start ||
          r.keys[0] > end ||
          !/^\d{4}-\d{2}-\d{2}$/.test(r.keys[0]) ||
          ![r.clicks, r.impressions, r.position].every(
            (x) => Number.isFinite(x) && x >= 0,
          ) ||
          !Number.isSafeInteger(r.clicks) ||
          !Number.isSafeInteger(r.impressions)
        )
          throw Error("Invalid Search Console metrics");
        let key = "all";
        if (dimension === "query") key = normalizeSearch(r.keys[1]);
        if (dimension === "page") {
          try {
            const u = new URL(r.keys[1]);
            if (
              !["e34lore.com", "www.e34lore.com"].includes(u.hostname) ||
              u.protocol !== "https:" ||
              !knownPages.has(u.pathname)
            )
              continue;
            key = u.pathname;
          } catch {
            continue;
          }
        }
        rows.push({
          day: r.keys[0],
          dimension,
          key,
          clicks: r.clicks,
          impressions: r.impressions,
          position_sum: r.position * r.impressions,
        });
      }
      if (source.length < 1000) break;
      if (offset === 1000) capped = true;
    }
  }
  // Multiple real queries can normalize to the same safe technical topic.
  const merged = new Map();
  for (const r of rows) {
    const key = JSON.stringify([r.day, r.dimension, r.key]),
      old = merged.get(key);
    if (old) {
      old.clicks += r.clicks;
      old.impressions += r.impressions;
      old.position_sum += r.position_sum;
    } else merged.set(key, { ...r });
  }
  return {
    property,
    start,
    end,
    rows: [...merged.values()],
    capped,
    partial_dimensions: true,
    timezone: "America/Los_Angeles",
    search_type: "web",
  };
}
/** @param {{clientId?: string|null, clientSecret?: string|null, refreshToken?: string|null, serviceAccount?: string|{type:string,client_email:string,private_key_id:string,private_key:string}|null, fetcher?: typeof fetch}} config */
export async function refreshSearchConsole({
  clientId = null,
  clientSecret = null,
  refreshToken = null,
  serviceAccount = null,
  fetcher = fetch,
}) {
  if (serviceAccount) return serviceAccountToken(serviceAccount,fetcher);
  if (!clientId || !clientSecret || !refreshToken)
    throw Error("Search Console authorization is not configured");
  const response = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("Search Console authorization needs attention");
  const body = await response.json();
  if (typeof body?.access_token !== "string" || body.token_type !== "Bearer")
    throw Error("Search Console authorization failed");
  return body.access_token;
}
