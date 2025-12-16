export default async function handler(req, res) {
  // Разрешим только POST
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const BOT_TOKEN = process.env.BOT_TOKEN;
    const CHAT_ID = process.env.CHAT_ID;

    if (!BOT_TOKEN || !CHAT_ID) {
      return res.status(500).json({ ok: false, error: "Server not configured" });
    }

    const body = req.body || {};

    // Мини-антиспам (honeypot): если поле заполнено — считаем ботом
    if (body.hp) {
      return res.status(200).json({ ok: true });
    }

    const required = ["tourId", "tourTitle", "startDate", "endDate", "people", "fullName", "phone", "email", "contactMethod", "consent", "lang"];
    const missing = required.filter((k) => body[k] === undefined || body[k] === null || body[k] === "");
    if (missing.length) {
      return res.status(400).json({ ok: false, error: "Missing fields", missing });
    }

    if (body.consent !== true) {
      return res.status(400).json({ ok: false, error: "Consent is required" });
    }

    const now = new Date();
    const timeNl = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Amsterdam",
      dateStyle: "short",
      timeStyle: "short",
    }).format(now);

    const esc = (s) => String(s).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));

    const text =
`🧳 <b>Новая заявка с сайта</b>

<b>Тур:</b> ${esc(body.tourTitle)} (${esc(body.tourId)})
<b>Даты:</b> ${esc(body.startDate)} – ${esc(body.endDate)}
<b>Людей:</b> ${esc(body.people)}

<b>Имя:</b> ${esc(body.fullName)}
<b>Тел:</b> ${esc(body.phone)}
<b>Email:</b> ${esc(body.email)}
<b>Связь:</b> ${esc(body.contactMethod)}
<b>Комментарий:</b> ${esc(body.comment || "—")}

<b>Язык:</b> ${esc(body.lang)}
<b>Время (NL):</b> ${esc(timeNl)}
`;

    const tgUrl = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
    const tgResp = await fetch(tgUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true
      }),
    });

    const tgJson = await tgResp.json();
    if (!tgJson.ok) {
      return res.status(502).json({ ok: false, error: "Telegram error", details: tgJson });
    }

    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Server error", details: String(e) });
  }
}
