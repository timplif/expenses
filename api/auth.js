// Прокси /api/auth -> Supabase Auth: провайдеры РФ блокируют supabase.co без VPN,
// а vercel.app доступен, поэтому вход и регистрация тоже ходят через наш домен.
// Операция передаётся в теле: { op: "login" | "signup" | "refresh", ... }
const SUPABASE_URL = "https://dnihjogsussuvbuvjsib.supabase.co";

const OPS = {
  login: "/auth/v1/token?grant_type=password",
  refresh: "/auth/v1/token?grant_type=refresh_token",
  signup: "/auth/v1/signup",
};

export default async function handler(req, res) {
  try {
    const body = typeof req.body === "object" && req.body ? req.body : {};
    const target = OPS[body.op];
    if (!target || req.method !== "POST") return res.status(400).json({ error: "bad op" });

    const out = {};
    if (body.op === "login") Object.assign(out, { email: body.email, password: body.password });
    if (body.op === "signup") Object.assign(out, { email: body.email, password: body.password });
    if (body.op === "refresh") Object.assign(out, { refresh_token: body.refresh_token });

    const r = await fetch(SUPABASE_URL + target, {
      method: "POST",
      headers: { apikey: req.headers.apikey || "", "Content-Type": "application/json" },
      body: JSON.stringify(out),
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
