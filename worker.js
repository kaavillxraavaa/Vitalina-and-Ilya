// Cloudflare Worker: принимает анкету с сайта и пересылает в Telegram.
// Токен бота хранится в секретах воркера, а не в коде сайта.
//
// Переменные окружения (Settings → Variables and Secrets):
//   BOT_TOKEN       — токен бота от @BotFather   (тип: Secret)
//   CHAT_ID         — ваш chat_id или id группы  (тип: Text)
//   ALLOWED_ORIGIN  — адрес сайта, например https://vitalina-ilya.ru (необязательно, по умолчанию "*")

const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const cut = (s, n = 300) => String(s ?? '').slice(0, n);

function buildMessage(d) {
  const att = cut(d.attendance, 40);
  const icon = att.startsWith('Да') ? '✅' : att.startsWith('К сожалению') ? '❌' : '🤔';
  const lines = [
    '💌 <b>Новая анкета гостя</b>',
    '',
    `👤 <b>${esc(cut(d.name, 120))}</b>`,
    `${icon} ${esc(att)}`
  ];
  if (d.count) lines.push(`👥 Человек: ${esc(cut(d.count, 5))}`);
  if (d.drinks) lines.push(`🍷 Напитки: ${esc(cut(d.drinks))}`);
  if (d.allergy) lines.push(`⚠️ Аллергия/ограничения: ${esc(cut(d.allergy))}`);
  if (d.transfer) lines.push(`🚗 Трансфер/ночлег: ${esc(cut(d.transfer, 80))}`);
  if (d.song) lines.push(`🎵 Песня: ${esc(cut(d.song, 150))}`);
  return lines.join('\n');
}

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

    let d;
    try { d = await request.json(); } catch { return json({ ok: false, error: 'Bad JSON' }, 400); }

    if (d.website) return json({ ok: true });                 // honeypot: тихо игнорируем ботов
    if (!d.name || String(d.name).trim().length < 2 || !d.attendance)
      return json({ ok: false, error: 'Missing fields' }, 400);

    const tg = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.CHAT_ID, text: buildMessage(d), parse_mode: 'HTML' })
    });
    const res = await tg.json();
    if (!res.ok) return json({ ok: false, error: 'Telegram error' }, 502);
    return json({ ok: true });
  }
};
