/* AnkaVisual — защита сайта: доступ к /admin только с доверенного IP,
   безопасные заголовки и страница-предупреждение при попытке обхода. */
const ADMIN_IPS = new Set([
  '79.174.62.53',
]);

const BLOCK_PAGE = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Доступ ограничен — AnkaVisual</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%}
body{min-height:100vh;display:grid;place-items:center;padding:24px;background:#04060b;color:#fff;
  font:400 15px/1.6 'Inter',system-ui,-apple-system,'Segoe UI',sans-serif;
  background-image:radial-gradient(60% 40% at 50% -10%,rgba(177,140,255,.14),transparent 70%),
    radial-gradient(40% 30% at 50% 110%,rgba(150,195,255,.10),transparent 70%);}
.card{width:min(560px,100%);padding:40px 32px;text-align:center;border-radius:28px;
  border:1px solid rgba(255,138,138,.28);
  background:linear-gradient(180deg,rgba(255,138,138,.08),rgba(255,255,255,.02));
  box-shadow:0 30px 90px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.12)}
.ico{display:grid;place-items:center;width:58px;height:58px;margin:0 auto 20px;border-radius:18px;
  border:1px solid rgba(255,138,138,.35);background:rgba(255,138,138,.1);
  font-size:26px;color:#ff9b9b;box-shadow:0 0 32px rgba(255,138,138,.18)}
.kicker{font:600 10px ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:#ff9b9b}
h1{margin-top:14px;font-family:Georgia,serif;font-size:clamp(26px,5vw,38px);font-weight:400;line-height:1.15;color:#fff}
p{margin-top:14px;font-size:14px;color:rgba(255,235,235,.72)}
p.warn{margin-top:18px;padding:14px 16px;border-radius:14px;border:1px solid rgba(255,209,102,.28);
  background:rgba(255,209,102,.07);color:#ffd996;font-size:13px}
a{display:inline-flex;margin-top:24px;padding:11px 20px;border-radius:999px;background:#fff;color:#080c14;
  text-decoration:none;font-size:13px;font-weight:600}
</style>
</head>
<body>
<div class="card">
  <div class="ico">⛔</div>
  <span class="kicker">AnkaVisual · Security</span>
  <h1>Не удалось обойти систему</h1>
  <p>Доступ к панели администратора разрешён только с доверенного подключения.</p>
  <p class="warn"><b>Так делать нельзя.</b> Попытки обхода защиты фиксируются. Пожалуйста, не пытайся обойти ограничения доступа.</p>
  <a href="/">Вернуться на главную</a>
</div>
</body>
</html>`;

function securityHeaders(headers, url) {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  headers.set('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'");
  if (url.protocol === 'https:') {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Админка: только с разрешённого IP
    if (path === '/admin' || path.startsWith('/admin/')) {
      const ip = (request.headers.get('CF-Connecting-IP') ||
        request.headers.get('X-Real-IP') ||
        (request.headers.get('X-Forwarded-For') || '').split(',')[0].trim() || '').trim();
      const isLocalDev = !ip && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
      if (!ADMIN_IPS.has(ip) && !isLocalDev) {
        const headers = securityHeaders(new Headers({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, max-age=0',
          'X-Robots-Tag': 'noindex, nofollow',
        }), url);
        return new Response(BLOCK_PAGE, { status: 403, headers });
      }
    }

    // Блокировка попыток прочитать служебные файлы
    if (/(^\/\.env|\/\.git|\/\.wrangler|\/wrangler\.jsonc|\.(bak|sql|log)$)/i.test(path)) {
      return new Response('Forbidden', { status: 403, headers: securityHeaders(new Headers({ 'Cache-Control': 'no-store' }), url) });
    }

    const response = await env.ASSETS.fetch(request);
    const headers = securityHeaders(new Headers(response.headers), url);
    if (path === '/admin' || path.startsWith('/admin/')) headers.set('Cache-Control', 'no-store');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
