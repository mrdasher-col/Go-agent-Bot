const http = require('node:http');
const url = require('node:url');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const METODOS_VERIFICACION = new Set(['9dMz3QEQqq', 'wk0KyRGEaE']);

// Almacén en memoria de códigos activos: code => { userId, guildId, method, expiresAt }
const sesiones = new Map();

// Limpieza periódica de sesiones vencidas (cada 5 minutos)
setInterval(() => {
    const ahora = Date.now();
    for (const [code, sesion] of sesiones.entries()) {
        if (sesion.expiresAt < ahora) {
            sesiones.delete(code);
        }
    }
}, 5 * 60 * 1000);

/**
 * Crea una sesión de verificación con un código único
 * @param {Object} param0
 * @param {string} param0.userId
 * @param {string} param0.guildId
 * @param {string} param0.method - '9dMz3QEQqq' (Google) o 'wk0KyRGEaE' (Cloudflare)
 * @param {import('discord.js').Interaction} [param0.interaction]
 * @returns {{ code: string, url: string }}
 */
function crearSesion({ userId, guildId, method, interaction }) {
    if (!METODOS_VERIFICACION.has(method)) {
        throw new Error('Método de verificación no válido.');
    }

    // Eliminar sesiones anteriores del mismo usuario en el mismo servidor si existieran
    for (const [key, val] of sesiones.entries()) {
        if (val.userId === userId && val.guildId === guildId) {
            sesiones.delete(key);
        }
    }

    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    const duracionMs = 10 * 60 * 1000; // 10 minutos de validez

    sesiones.set(code, {
        userId,
        guildId,
        method,
        interaction,
        expiresAt: Date.now() + duracionMs
    });

    const baseUrl = (process.env.WEB_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
    const enlace = `${baseUrl}/verify?code=${encodeURIComponent(code)}&method=${encodeURIComponent(method)}`;

    return { code, url: enlace };
}

/**
 * Obtiene el ID del rol Verificado desde Roles.json
 */
function obtenerRolVerificadoId() {
    try {
        const rutaRoles = process.env.DIRECTION_ROLES || path.join(__dirname, 'Roles.json');
        const contenido = fs.readFileSync(path.resolve(process.cwd(), rutaRoles), 'utf8');
        const datos = JSON.parse(contenido);
        return datos.Verificado?.id || '1529607449487610037';
    } catch (err) {
        return '1529607449487610037';
    }
}

function escaparHtml(valor) {
    return String(valor)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Genera la plantilla HTML para la página de verificación
 */
function renderizarPaginaVerificacion({ code, method }) {
    const googleSiteKey = process.env.GOOGLE_RECAPTCHA_SITE_KEY || '';
    const cloudflareSiteKey = process.env.CLOUDFLARE_TURNSTILE_SITE_KEY || '';
    const codigoHtml = escaparHtml(code || '');
    const googleSiteKeyHtml = escaparHtml(googleSiteKey);
    const cloudflareSiteKeyHtml = escaparHtml(cloudflareSiteKey);

    const esCloudflare = method === 'wk0KyRGEaE';
    const esGoogle = method === '9dMz3QEQqq';
    const tituloMetodo = esCloudflare ? 'Cloudflare Turnstile' : 'Google reCAPTCHA';
    const metodoJson = JSON.stringify(esCloudflare ? 'wk0KyRGEaE' : '9dMz3QEQqq');

    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verificación del Servidor</title>
    ${esCloudflare && cloudflareSiteKey ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ''}
    ${esGoogle && googleSiteKey ? '<script src="https://www.google.com/recaptcha/api.js" async defer></script>' : ''}
    <style>
        :root {
            --bg-primary: #1e1f22;
            --bg-secondary: #2b2d31;
            --bg-tertiary: #313338;
            --accent: #5865f2;
            --accent-hover: #4752c4;
            --success: #23a55a;
            --danger: #f23f43;
            --text-normal: #dbdee1;
            --text-muted: #949ba4;
            --text-header: #f2f3f5;
            --border: #3f4147;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family: 'Inter', 'gg sans', sans-serif;
            background-color: var(--bg-primary);
            color: var(--text-normal);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }

        .card {
            background-color: var(--bg-secondary);
            border: 1px solid var(--border);
            border-radius: 12px;
            width: 100%;
            max-width: 480px;
            padding: 32px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
            text-align: center;
        }

        .icon-badge {
            width: 64px;
            height: 64px;
            background: linear-gradient(135deg, #5865f2, #2e3689);
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 20px;
            box-shadow: 0 4px 15px rgba(88, 101, 242, 0.35);
        }

        .icon-badge svg {
            width: 32px;
            height: 32px;
            fill: #ffffff;
        }

        h1 {
            color: var(--text-header);
            font-size: 24px;
            font-weight: 700;
            margin-bottom: 8px;
        }

        p.subtitle {
            color: var(--text-muted);
            font-size: 14px;
            line-height: 1.5;
            margin-bottom: 24px;
        }

        .method-badge {
            display: inline-block;
            background-color: var(--bg-tertiary);
            color: var(--accent);
            padding: 6px 14px;
            border-radius: 20px;
            font-size: 13px;
            font-weight: 600;
            margin-bottom: 20px;
            border: 1px solid var(--border);
        }

        .form-group {
            text-align: left;
            margin-bottom: 20px;
        }

        label {
            display: block;
            color: var(--text-muted);
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
        }

        .code-input-wrapper {
            position: relative;
        }

        input[type="text"] {
            width: 100%;
            background-color: var(--bg-primary);
            border: 1px solid var(--border);
            border-radius: 6px;
            color: var(--text-header);
            font-size: 18px;
            font-family: monospace;
            font-weight: 600;
            letter-spacing: 3px;
            padding: 12px 14px;
            text-align: center;
            outline: none;
            transition: border-color 0.2s;
        }

        input[type="text"]:focus {
            border-color: var(--accent);
        }

        .captcha-box {
            background-color: var(--bg-tertiary);
            border-radius: 8px;
            padding: 16px;
            margin-bottom: 24px;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 78px;
            border: 1px dashed var(--border);
        }

        .btn {
            width: 100%;
            background-color: var(--accent);
            color: #ffffff;
            border: none;
            border-radius: 6px;
            padding: 14px;
            font-size: 15px;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 0.2s, transform 0.1s;
        }

        .btn:hover:not(:disabled) {
            background-color: var(--accent-hover);
        }

        .btn:active:not(:disabled) {
            transform: scale(0.99);
        }

        .btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }

        .feedback-message {
            margin-top: 18px;
            padding: 12px;
            border-radius: 6px;
            font-size: 14px;
            display: none;
        }

        .feedback-message.error {
            display: block;
            background-color: rgba(242, 63, 67, 0.15);
            color: var(--danger);
            border: 1px solid var(--danger);
        }

        .feedback-message.success {
            display: block;
            background-color: rgba(35, 165, 90, 0.15);
            color: var(--success);
            border: 1px solid var(--success);
        }

        .dev-notice {
            margin-top: 12px;
            font-size: 12px;
            color: #e5a144;
            background: rgba(229, 161, 68, 0.1);
            padding: 8px 12px;
            border-radius: 6px;
            border: 1px solid rgba(229, 161, 68, 0.2);
        }

        body {
            font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
            background: #f3f5f8;
            color: #242a33;
        }

        .card {
            background: #ffffff;
            border: 1px solid #e1e5eb;
            border-radius: 10px;
            max-width: 440px;
            padding: 28px;
            box-shadow: 0 8px 24px rgba(24, 39, 58, 0.08);
            text-align: left;
        }

        .icon-badge {
            width: 42px;
            height: 42px;
            margin-bottom: 18px;
            background: #edf1ff;
            border-radius: 9px;
            box-shadow: none;
        }

        .icon-badge svg {
            width: 23px;
            height: 23px;
            fill: #5865f2;
        }

        h1 {
            color: #202631;
            font-size: 22px;
            font-weight: 650;
        }

        p.subtitle {
            color: #667085;
            margin-bottom: 18px;
        }

        .method-badge {
            background: #f6f7f9;
            color: #475467;
            border-color: #e4e7ec;
            border-radius: 6px;
            margin-bottom: 18px;
        }

        label {
            color: #475467;
            text-transform: none;
            letter-spacing: 0;
        }

        input[type="text"] {
            background: #ffffff;
            color: #202631;
            border-color: #d0d5dd;
            border-radius: 7px;
        }

        .captcha-box {
            background: #fafbfc;
            border: 1px solid #e4e7ec;
            border-radius: 7px;
        }

        .btn {
            background: #4f5fd5;
            border-radius: 7px;
        }

        .btn:hover:not(:disabled) {
            background: #414fb9;
        }

        .feedback-message.error,
        .feedback-message.success {
            border-radius: 7px;
        }

        .dev-notice {
            color: #805b16;
            background: #fff9e8;
            border-color: #f3dfaa;
        }

        @media (max-width: 520px) {
            body {
                padding: 14px;
            }

            .card {
                padding: 22px;
            }
        }
    </style>
</head>
<body>
    <div class="card" id="mainCard">
        <div class="icon-badge">
            <svg viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
        </div>

        <h1>Verifica tu cuenta</h1>
        <p class="subtitle">Completa esta comprobación para continuar al servidor.</p>

        <div class="method-badge">
            Método: ${tituloMetodo}
        </div>

        <div class="form-group">
            <label for="codigoInput">Código de verificación</label>
            <div class="code-input-wrapper">
                <input type="text" id="codigoInput" value="${codigoHtml}" placeholder="CÓDIGO" maxlength="12" readonly>
            </div>
        </div>

        <div class="captcha-box" id="captchaBox">
            ${
                esCloudflare && cloudflareSiteKey
                    ? `<div class="cf-turnstile" data-sitekey="${cloudflareSiteKeyHtml}" data-callback="onCaptchaToken"></div>`
                    : esGoogle && googleSiteKey
                    ? `<div class="g-recaptcha" data-sitekey="${googleSiteKeyHtml}" data-callback="onCaptchaToken"></div>`
                    : `<div style="text-align:center;">
                         <span style="font-size: 14px; color: var(--text-muted);">
                            ${!googleSiteKey && !cloudflareSiteKey ? '⚠️ Llaves de CAPTCHA no configuradas en .env (Modo desarrollo activo)' : 'Listo para verificación directa'}
                         </span>
                       </div>`
            }
        </div>

        <button class="btn" id="verificarBtn" onclick="enviarVerificacion()">
            Verificar mi cuenta
        </button>

        <div id="feedback" class="feedback-message"></div>

        ${
            (!googleSiteKey && esGoogle) || (!cloudflareSiteKey && esCloudflare)
                ? '<div class="dev-notice">La comprobación automática no está configurada en este servidor.</div>'
                : ''
        }
    </div>

    <script>
        let tokenCaptcha = '';

        function onCaptchaToken(token) {
            tokenCaptcha = token;
            const btn = document.getElementById('verificarBtn');
            if (btn) btn.disabled = false;
        }

        window.onCaptchaSolved = onCaptchaToken;
        window.onTurnstileSolved = onCaptchaToken;

        async function enviarVerificacion() {
            const btn = document.getElementById('verificarBtn');
            const feedback = document.getElementById('feedback');
            const codigo = document.getElementById('codigoInput').value.trim();

            if (!codigo) {
                feedback.className = 'feedback-message error';
                feedback.textContent = 'El código de verificación no puede estar vacío.';
                return;
            }

            btn.disabled = true;
            btn.textContent = 'Verificando...';
            feedback.style.display = 'none';

            try {
                const respuesta = await fetch('/api/verify', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        code: codigo,
                        token: tokenCaptcha,
                        method: ${metodoJson}
                    })
                });

                const resultado = await respuesta.json();

                if (resultado.success) {
                    feedback.className = 'feedback-message success';
                    var segundosRestantes = 10;
                    var mensajeExito = resultado.message || 'Se te ha otorgado el rol en Discord.';
                    feedback.innerHTML = '<strong>¡Verificación exitosa!</strong><br>' + mensajeExito + '<br><br>⏱️ Esta ventana se cerrará automáticamente en <span id="contadorSegundos"><strong>' + segundosRestantes + '</strong></span> segundos...';
                    btn.style.display = 'none';
                    var captchaBox = document.getElementById('captchaBox');
                    if (captchaBox) captchaBox.style.display = 'none';

                    var intervalo = setInterval(function() {
                        segundosRestantes--;
                        var contadorEl = document.getElementById('contadorSegundos');
                        if (contadorEl) contadorEl.textContent = segundosRestantes;

                        if (segundosRestantes <= 0) {
                            clearInterval(intervalo);
                            window.close();
                            feedback.innerHTML = '<strong>¡Verificación exitosa!</strong><br>Ya puedes regresar a Discord. Ya puedes cerrar esta pestaña manualmente.';
                        }
                    }, 1000);
                } else {
                    feedback.className = 'feedback-message error';
                    feedback.textContent = resultado.error || 'Ocurrió un error al verificar. Intenta nuevamente.';
                    btn.disabled = false;
                    btn.textContent = 'Verificar mi cuenta';
                }
            } catch (err) {
                feedback.className = 'feedback-message error';
                feedback.textContent = 'Error de conexión con el servidor. Verifica que el bot siga en ejecución.';
                btn.disabled = false;
                btn.textContent = 'Verificar mi cuenta';
            }
        }
    </script>
</body>
</html>`;
}

/**
 * Valida un token con Google reCAPTCHA
 */
async function validarGoogleRecaptcha(token) {
    const secretKey = process.env.GOOGLE_RECAPTCHA_SECRET_KEY;
    if (!secretKey) {
        console.warn('[Verificación] GOOGLE_RECAPTCHA_SECRET_KEY no configurada. Permitiendo en modo desarrollo.');
        return true;
    }

    try {
        const params = new URLSearchParams();
        params.append('secret', secretKey);
        params.append('response', token);

        const respuesta = await fetch('https://www.google.com/recaptcha/api/siteverify', {
            method: 'POST',
            body: params
        });

        const data = await respuesta.json();
        return Boolean(data.success);
    } catch (err) {
        console.error('[Verificación] Error validando reCAPTCHA:', err.message);
        return false;
    }
}

/**
 * Valida un token con Cloudflare Turnstile
 */
async function validarCloudflareTurnstile(token) {
    const secretKey = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    if (!secretKey) {
        console.warn('[Verificación] CLOUDFLARE_TURNSTILE_SECRET_KEY no configurada. Permitiendo en modo desarrollo.');
        return true;
    }

    try {
        const params = new URLSearchParams();
        params.append('secret', secretKey);
        params.append('response', token);

        const respuesta = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            body: params
        });

        const data = await respuesta.json();
        return Boolean(data.success);
    } catch (err) {
        console.error('[Verificación] Error validando Turnstile:', err.message);
        return false;
    }
}

let servidorInstancia = null;

/**
 * Inicia el servidor HTTP de verificación
 * @param {import('discord.js').Client} discordClient
 */
function iniciarServidorWeb(discordClient) {
    const puerto = parseInt(process.env.WEB_PORT || '3000', 10);

    servidorInstancia = http.createServer(async (req, res) => {
        const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        const ruta = reqUrl.pathname;

        // Cabeceras CORS básicas
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            return res.end();
        }

        // Endpoint GET: /verify o /
        if (req.method === 'GET' && (ruta === '/verify' || ruta === '/' || ruta === '/verificar')) {
            const code = (reqUrl.searchParams.get('code') || '').trim().toUpperCase();
            let sesion = sesiones.get(code);
            if (sesion && Date.now() > sesion.expiresAt) {
                sesiones.delete(code);
                sesion = null;
            }
            const metodoSolicitado = reqUrl.searchParams.get('method');
            const method = sesion?.method || (
                METODOS_VERIFICACION.has(metodoSolicitado) ? metodoSolicitado : '9dMz3QEQqq'
            );

            const html = renderizarPaginaVerificacion({ code, method });
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            return res.end(html);
        }

        // Endpoint POST: /api/verify
        if (req.method === 'POST' && ruta === '/api/verify') {
            let cuerpo = '';
            req.on('data', (trozo) => {
                cuerpo += trozo;
                if (cuerpo.length > 1e6) {
                    req.destroy(); // Proteger contra cargas muy grandes
                }
            });

            req.on('end', async () => {
                let sesion = null;
                let codigoSesion = null;
                try {
                    const datos = JSON.parse(cuerpo || '{}');
                    const code = typeof datos.code === 'string' ? datos.code.trim().toUpperCase() : '';
                    const token = typeof datos.token === 'string' ? datos.token.trim() : '';
                    const method = typeof datos.method === 'string' ? datos.method.trim() : '';
                    codigoSesion = code;

                    if (!code) {
                        res.writeHead(400, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'Código no proporcionado.' }));
                    }

                    sesion = sesiones.get(code);
                    if (!sesion) {
                        res.writeHead(404, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'El código de verificación no existe o ya ha expirado.' }));
                    }

                    if (Date.now() > sesion.expiresAt) {
                        sesiones.delete(code);
                        res.writeHead(400, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'El código de verificación ha expirado. Por favor genera uno nuevo en Discord.' }));
                    }

                    if (!METODOS_VERIFICACION.has(sesion.method) || method !== sesion.method) {
                        res.writeHead(400, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'El método de verificación no coincide con la sesión.' }));
                    }

                    if (sesion.verificationInProgress) {
                        res.writeHead(409, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'La verificación ya está en proceso.' }));
                    }
                    sesion.verificationInProgress = true;

                    // Validación del CAPTCHA según el método
                    let esValido = false;
                    const metodoSesion = sesion.method;

                    if (metodoSesion === 'wk0KyRGEaE') {
                        // Cloudflare Turnstile
                        esValido = await validarCloudflareTurnstile(token);
                    } else if (metodoSesion === '9dMz3QEQqq') {
                        // Google reCAPTCHA
                        esValido = await validarGoogleRecaptcha(token);
                    } else {
                        // Si no especifica o modo general
                        esValido = true;
                    }

                    if (!esValido) {
                        res.writeHead(400, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'La validación del CAPTCHA falló. Inténtalo nuevamente.' }));
                    }

                    // Asignar el rol en Discord
                    const { userId, guildId } = sesion;
                    const guild = discordClient.guilds.cache.get(guildId) || await discordClient.guilds.fetch(guildId).catch(() => null);

                    if (!guild) {
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'No se pudo conectar con el servidor de Discord.' }));
                    }

                    const miembro = await guild.members.fetch(userId).catch(() => null);
                    if (!miembro) {
                        res.writeHead(404, { 'Content-Type': 'application/json' });
                        return res.end(JSON.stringify({ success: false, error: 'No se encontró tu usuario en el servidor de Discord.' }));
                    }

                    const rolId = obtenerRolVerificadoId();
                    await miembro.roles.add(rolId);

                    // Eliminar el mensaje de verificación efímero que se le envió al usuario en Discord
                    if (sesion.interaction && typeof sesion.interaction.deleteReply === 'function') {
                        try {
                            await sesion.interaction.deleteReply();
                        } catch (delError) {
                            console.warn('[Verificación] No se pudo eliminar el mensaje efímero:', delError.message);
                        }
                    }

                    // Eliminar la sesión utilizada
                    sesiones.delete(code);

                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    return res.end(JSON.stringify({
                        success: true,
                        message: '¡Verificado exitosamente! Se te ha asignado el rol en el servidor.'
                    }));
                } catch (err) {
                    console.error('[Verificación] Error al procesar /api/verify:', err);
                    res.writeHead(500, { 'Content-Type': 'application/json' });
                    return res.end(JSON.stringify({ success: false, error: 'Error interno del servidor al verificar.' }));
                } finally {
                    if (sesion && codigoSesion && sesiones.get(codigoSesion) === sesion) {
                        sesion.verificationInProgress = false;
                    }
                }
            });
            return;
        }

        // 404 para cualquier otra ruta
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Página no encontrada.');
    });

    servidorInstancia.listen(puerto, () => {
        console.log(`[Servidor Web] Verificación en línea en el puerto ${puerto}. Base URL: ${process.env.WEB_BASE_URL || `http://localhost:${puerto}`}`);
    });

    return servidorInstancia;
}

function detenerServidorWeb() {
    if (servidorInstancia) {
        servidorInstancia.close();
        servidorInstancia = null;
    }
}

module.exports = {
    iniciarServidorWeb,
    detenerServidorWeb,
    crearSesion,
    obtenerRolVerificadoId
};
