// Прокси /api/* -> Supabase REST: провайдеры РФ блокируют supabase.co без VPN,
// а vercel.app доступен, поэтому данные ходят через наш же домен.
const SUPABASE_URL = "https://dnihjogsussuvbuvjsib.supabase.co";

const FWD = ["apikey", "authorization", "content-type", "prefer", "accept"];

export default async function handler(req, res) {
  try {
    const i = req.url.indexOf("?");
    const qs = i === -1 ? "" : req.url.slice(i);
    const path = req.url.replace(/^\/api\//, "").split("?")[0];
    const headers = {};
    for (const h of FWD) {
      const v = req.headers[h];
      if (v) headers[h] = Array.isArray(v) ? v[0] : v;
    }
    let body;
    if (!["GET", "HEAD"].includes(req.method)) {
      body = typeof req.body === "string" ? req.body : req.body ? JSON.stringify(req.body) : undefined;
      if (body !== undefined && !headers["content-type"]) headers["content-type"] = "application/json";
    }
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}${qs}`, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
    });
    res.status(r.status);
    const ct = r.headers.get("content-type");
    if (ct) res.setHeader("Content-Type", ct);
    res.send(await r.text());
  } catch (e) {
    res.status(502).json({ error: String((e && e.message) || e) });
  }
}
