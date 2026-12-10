# nueva-app — Registro de Gastos (Telegram WebApp)

WebApp de Telegram para registrar gastos: se sube la foto de un documento,
un webhook de **n8n** realiza el OCR y devuelve los datos, y un segundo
webhook guarda el gasto.

**Arquitectura:** GitHub Pages → n8n (directo). Sin Supabase ni servidor
intermedio.

## 🔒 Cómo se autentica sin secretos en el cliente

El navegador solo conoce las **URLs** de los webhooks, que no son secretas.
La autenticación real ocurre **dentro de n8n**:

```
Telegram WebApp ──POST (initData firmado)──► n8n
                                             └─ Code node: valida HMAC-SHA256
                                                con el token del bot (solo servidor)
```

Telegram firma `initData` con el token del bot. El cliente envía ese
`initData` en cada petición y n8n lo verifica antes de ejecutar nada. Un
tercero no puede forjar esa firma sin el token del bot, que nunca sale de n8n.

Las URLs de los webhooks son públicas por diseño: no son credenciales.

## Configuración en n8n

### 1. Token del bot como variable de entorno

En el entorno de n8n (Docker, systemd, panel del hosting) define:

```bash
TELEGRAM_BOT_TOKEN=<token de @BotFather>
```

Reinicia n8n. El token debe ser accesible desde el Code node mediante
`$env.TELEGRAM_BOT_TOKEN` (requiere que `N8N_BLOCK_ENV_ACCESS_IN_NODE` no esté
en `true`).

### 2. Nodo de validación en ambos workflows

En **cada** workflow (OCR y Guardar), añade un nodo **Code** inmediatamente
después del nodo Webhook, con conexión directa. Modo: **Run Once for All Items**.

Copia el contenido de [`n8n/validate-initdata.js`](n8n/validate-initdata.js).
Ese nodo:

1. Comprueba la firma HMAC-SHA256 del `initData` con el token del bot.
2. Rechaza `initData` ausente, inválido o caducado (24 h).
3. Opcionalmente limita el acceso a una lista de IDs de Telegram.
4. Añade `telegramUser` al payload para los nodos siguientes.
5. Lanza un error (y detiene el workflow) si la validación falla.

> Si tu versión de n8n bloquea `require('crypto')`, usa el nodo **Crypto**
> (HMAC SHA-256) dos veces, o habilita los módulos integrados en el Code node.

### 3. Autenticación del nodo Webhook

Con la validación por `initData`, el Header Auth del cliente **no aporta
seguridad**: cualquier token enviado desde el navegador es público. En ambos
nodos Webhook configura:

- **Authentication:** `None`

Puedes eliminar la credencial Header Auth que ya no se usa.

## Configuración en GitHub Pages

El workflow [`.github/workflows/deploy-nueva-app.yml`](../.github/workflows/deploy-nueva-app.yml)
genera `nueva-app/config.js` desde dos **Repository variables** (públicas):

1. **Settings → Secrets and variables → Actions → Variables → New repository variable**
   - `NUEVA_APP_OCR_URL` = URL del webhook OCR
   - `NUEVA_APP_GUARDAR_URL` = URL del webhook Guardar
2. Push a `main` (o ejecuta el workflow). El sitio publica solo activos
   estáticos: `index.html`, `nueva-app/`, `Petra/` y el build de
   `RCP_Veterinaria`.

## Desarrollo local

```bash
cp nueva-app/config.example.js nueva-app/config.js
# edita las dos URLs reales
```

Abre `nueva-app/index.html` o sirve la carpeta con un servidor estático.
`initData` solo existe dentro de Telegram; fuera de él la app muestra un aviso.

## Rotación de URLs

Si una URL se filtra o la quieres cambiar, edítala en n8n y actualiza la
variable `NUEVA_APP_*` correspondiente. No hay tokens que rotar en el cliente.
