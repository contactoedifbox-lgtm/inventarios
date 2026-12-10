/*
 * ============================================================================
 *  Plantilla de configuración — nueva-app (Telegram WebApp "Registro de Gastos")
 * ============================================================================
 *
 *  Este archivo se versiona y NO contiene secretos. Las URLs de n8n son
 *  públicas: la autenticación real la hace n8n validando el initData firmado
 *  por Telegram con el token del bot (que vive solo en el servidor).
 *
 *  Uso local:
 *    cp nueva-app/config.example.js nueva-app/config.js
 *    # edita las dos URLs
 *
 *  config.js está en .gitignore. En GitHub Pages se genera desde las
 *  Repository variables (Settings → Secrets and variables → Actions → Variables):
 *    NUEVA_APP_OCR_URL
 *    NUEVA_APP_GUARDAR_URL
 * ============================================================================
 */

window.APP_CONFIG = {
  // Webhook de n8n que recibe la foto y devuelve los datos del OCR.
  OCR_URL: 'https://TU-HOST-N8N/webhook/ocr-gastos',

  // Webhook de n8n que guarda el gasto definitivo.
  GUARDAR_URL: 'https://TU-HOST-N8N/webhook/guardar-gasto'
};
