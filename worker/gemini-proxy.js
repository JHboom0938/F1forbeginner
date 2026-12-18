/**
 * Cloudflare Worker: Gemini API 安全代理伺服器
 * ------------------------------------------------------------
 * 用途：讓部署在 GitHub Pages 的純靜態網站可安全呼叫 Gemini API，
 *       不需將您的 GEMINI_API_KEY 暴露在前端程式碼中。
 */

const ALLOWED_ORIGINS = new Set([
  'https://jhboom0938.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080'
]);

function getCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  // 若為允許清單內的網域（或本機 file:// 開啟時的 "null" origin）則回傳對應 Origin
  const allowOrigin = ALLOWED_ORIGINS.has(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')
    ? origin
    : 'https://jhboom0938.github.io';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin'
  };
}

export default {
  async fetch(request, env) {
    const corsHeaders = getCorsHeaders(request);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // 直接用瀏覽器打開 Worker 網址時回傳健康檢查狀態
    if (request.method === 'GET') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: '2026-f1-gemini-proxy',
          hasApiKey: Boolean(env.GEMINI_API_KEY)
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: { message: 'Only GET / POST is allowed' } }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: { message: 'Worker 尚未設定 GEMINI_API_KEY Secret' } }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    try {
      const rawText = await request.text();
      if (rawText.length > 60000) {
        return new Response(JSON.stringify({ error: { message: 'Payload too large' } }), {
          status: 413,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const body = JSON.parse(rawText);
      if (!Array.isArray(body.contents) || body.contents.length === 0) {
        return new Response(JSON.stringify({ error: { message: 'Missing contents array' } }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const allowedModels = new Set(['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-neon']);
      const model = allowedModels.has(body.model) ? body.model : 'gemini-3.5-flash-lite';

      const upstreamRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            systemInstruction: body.systemInstruction,
            contents: body.contents.slice(-10),
            generationConfig: body.generationConfig || { temperature: 0.35, maxOutputTokens: 1600 }
          })
        }
      );

      const text = await upstreamRes.text();
      return new Response(text, {
        status: upstreamRes.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: { message: err.message || 'Proxy error' } }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
  }
};
