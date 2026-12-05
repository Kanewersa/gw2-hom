/** Small GW2 API and wiki client. Works in the browser and in Node (scripts/build-data.ts). */

export const API = "https://api.guildwars2.com/v2";
export const WIKI = "https://wiki.guildwars2.com/api.php";
const RETRY = new Set([429, 500, 502, 503, 504]);

export class HttpError extends Error {
  status: number;
  constructor(status: number, url: string) {
    super(`HTTP ${status} for ${url.replace(/access_token=[^&]+/, "access_token=…")}`);
    this.status = status;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The wiki answers 403 to Node's default User-Agent. Browsers send their own and may not override it.
const HEADERS: HeadersInit = typeof window === "undefined" ? { "User-Agent": "gw2-hom/0.1 (personal project)" } : {};

export async function getJson<T>(url: string, tries = 6): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < tries; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { headers: HEADERS });
    } catch (err) {
      last = err;
      await sleep(Math.min(20000, 500 * 2 ** attempt));
      continue;
    }
    if (res.ok) return (await res.json()) as T;
    // A bulk request where no id exists answers 404 "all ids provided are invalid".
    if (res.status === 404 && /[?&]ids=/.test(url)) return [] as T;
    if (!RETRY.has(res.status)) throw new HttpError(res.status, url);
    last = new HttpError(res.status, url);
    await sleep(Math.min(20000, 500 * 2 ** attempt));
  }
  throw last;
}

/** Run fn over items with at most n requests in flight. */
export async function pool<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

function query(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, String(v));
  return q.toString();
}

export function api<T>(path: string, params: Record<string, string | number | undefined> = {}, key?: string): Promise<T> {
  const q = query({ ...params, access_token: key });
  return getJson<T>(`${API}${path}${q ? "?" + q : ""}`);
}

/** GET path?ids=… in chunks of 200. */
export async function apiIds<T>(path: string, ids: Iterable<number>, key?: string): Promise<T[]> {
  const unique = [...new Set(ids)].sort((a, b) => a - b);
  const chunks: number[][] = [];
  for (let i = 0; i < unique.length; i += 200) chunks.push(unique.slice(i, i + 200));
  const parts = await pool(chunks, 6, (c) => api<T[]>(path, { ids: c.join(",") }, key));
  return parts.flat();
}

interface AskResponse {
  error?: { code: string; info: string };
  query?: { results: Record<string, { printouts: Record<string, unknown[]> }> | unknown[] };
  "query-continue-offset"?: number;
}

interface PagesResponse {
  query?: { pages: { title: string; missing?: boolean; revisions?: { slots: { main: { content: string } } }[] }[] };
}

/** Wikitext of pages by title, 50 per request (the anonymous limit). Missing pages are left out. */
export async function wikiText(titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < titles.length; i += 50) {
    const url = `${WIKI}?${query({
      action: "query", format: "json", formatversion: 2, origin: "*",
      prop: "revisions", rvprop: "content", rvslots: "main", titles: titles.slice(i, i + 50).join("|"),
    })}`;
    const d = await getJson<PagesResponse>(url);
    for (const p of d.query?.pages ?? []) {
      const text = p.revisions?.[0]?.slots.main.content;
      if (text !== undefined) out.set(p.title, text);
    }
  }
  return out;
}

/** Semantic MediaWiki ask query, all pages. `origin=*` enables anonymous CORS. */
export async function wikiAsk(ask: string): Promise<Record<string, Record<string, unknown[]>>> {
  const rows: Record<string, Record<string, unknown[]>> = {};
  let offset: number | undefined = 0;
  while (offset !== undefined) {
    const url: string = `${WIKI}?${query({ action: "ask", format: "json", origin: "*", query: `${ask}|limit=500|offset=${offset}` })}`;
    const d: AskResponse = await getJson<AskResponse>(url);
    if (!d.query) throw new Error(`Wiki query failed: ${d.error?.info ?? "no result"} (${ask.slice(0, 120)})`);
    // An empty result set comes back as [] instead of {}.
    if (!Array.isArray(d.query.results)) {
      for (const [k, v] of Object.entries(d.query.results)) rows[k] = v.printouts;
    }
    offset = d["query-continue-offset"];
  }
  return rows;
}
