/**
 * NODO CODE DE n8n — validación del initData de Telegram.
 *
 * Copia TODO este contenido en un nodo Code colocado inmediatamente después
 * del nodo Webhook, en AMBOS workflows (OCR y Guardar). Modo del nodo:
 * "Run Once for All Items".
 *
 * Requisito: el token del bot debe estar disponible en el entorno de n8n como
 * TELEGRAM_BOT_TOKEN. Si tu instancia bloquea el acceso al entorno, define el
 * token directamente en BOT_TOKEN (sigue sin ser público: vive en n8n).
 */

const crypto = require('crypto');

const BOT_TOKEN =
  (typeof $env !== 'undefined' && $env.TELEGRAM_BOT_TOKEN) ||
  (typeof process !== 'undefined' && process.env.TELEGRAM_BOT_TOKEN) ||
  '';

// Antigüedad máxima aceptada del initData (24 h).
const MAX_AGE_SECONDS = 86400;

// Opcional: ['123456789', '987654321']. Vacío = cualquier usuario del bot.
const ALLOWED_USER_IDS = [];

if (!BOT_TOKEN) {
  throw new Error('Falta TELEGRAM_BOT_TOKEN en el entorno de n8n');
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

return items.map((item) => {
  // n8n nuevo expone el cuerpo en item.json.body; versiones antiguas, plano.
  const payload =
    item.json.body && typeof item.json.body === 'object'
      ? item.json.body
      : item.json;

  const initData = payload.initData;
  if (typeof initData !== 'string' || !initData) {
    throw new Error('initData ausente: la petición no viene de Telegram');
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) {
    throw new Error('initData sin hash');
  }
  params.delete('hash');

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  // Telegram: secret = HMAC_SHA256(key="WebAppData", msg=bot_token)
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const expected = crypto
    .createHmac('sha256', secret)
    .update(dataCheckString)
    .digest('hex');

  if (!timingSafeEqualHex(expected, hash.toLowerCase())) {
    throw new Error('Firma de Telegram inválida');
  }

  const authDate = Number.parseInt(params.get('auth_date') || '0', 10);
  const now = Math.floor(Date.now() / 1000);
  if (!authDate || now - authDate > MAX_AGE_SECONDS || authDate - now > 300) {
    throw new Error('initData caducado');
  }

  let telegramUser = null;
  const rawUser = params.get('user');
  if (rawUser) {
    try {
      telegramUser = JSON.parse(rawUser);
    } catch {
      throw new Error('initData con usuario inválido');
    }
  }

  if (
    ALLOWED_USER_IDS.length > 0 &&
    (!telegramUser || !ALLOWED_USER_IDS.includes(String(telegramUser.id)))
  ) {
    throw new Error('Usuario de Telegram no autorizado');
  }

  return { json: { ...payload, telegramUser } };
});
