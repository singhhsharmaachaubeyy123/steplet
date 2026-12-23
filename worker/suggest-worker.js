// Cloudflare Worker: takes a problem text and returns one AI suggestion.
// The Anthropic key lives only here, as the secret ANTHROPIC_API_KEY.
// Deploy: wrangler deploy  (then: wrangler secret put ANTHROPIC_API_KEY)

const ALLOWED_ORIGINS = ["https://singhhsharmaachaubeyy123.github.io"];

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return json({ error: "method" }, 405, cors);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin" }, 403, cors);

    let body;
    try { body = await request.json(); } catch { return json({ error: "bad_json" }, 400, cors); }

    const text = String(body.text || "").slice(0, 500).trim();
    if (!text) return json({ error: "empty" }, 400, cors);
    const lang = body.lang === "hi" ? "Hindi (Devanagari script)" : "English";

    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 200,
        system:
          "You are a practical coach inside a problem-solving app. The user describes a problem. " +
          "Reply with ONE specific, practical suggestion in 2 to 3 short sentences that addresses their exact problem. " +
          "No greetings, no generic advice such as 'stay positive'. " +
          "Reply only in " + lang + ".",
        messages: [{ role: "user", content: text }],
      }),
    });

    if (!upstream.ok) return json({ error: "upstream" }, 502, cors);
    const data = await upstream.json();
    const suggestion = (data.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    return json({ suggestion }, 200, cors);
  },
};
