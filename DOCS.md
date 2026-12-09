# Documentación técnica

Esta guía describe la configuración y operación del bot.

## Requisitos

- Node.js 22.22 o superior
- Una aplicación de Discord
- Permisos de aplicaciones para registrar comandos
- Una API key de Google Gemini
- Opcional: API key de SerpAPI

## Configuración inicial

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Copia los valores necesarios a `.env`. El archivo está excluido por `.gitignore`.
3. Añade las variables mínimas:
   ```env
   D_BOT_TOKEN=tu_token
   D_BOT_CLIENT_ID=tu_client_id
   D_BOT_GUILD_ID=tu_guild_id
   IA=True
   IA_API_KEY=tu_api_key
   AI_MODEL=gemini-3.1-flash-lite
   AI_MODEL_TEMPERATURE=0.7
   AI_AGENTIC_MODE=True
   AI_CAN_SEARCH=False
   AI_TIMEOUT_MS=90000
   SERPAPI_KEY=
   ```
4. Registra los comandos:
   ```bash
   npm run deploy
   ```
5. Inicia el bot:
   ```bash
   npm start
   ```

## API auxiliar de música

La API reemplaza la implementación anterior en Python y se inicia con Node.js:

```bash
npm run music-api
```

Escucha de forma predeterminada en `http://127.0.0.1:8765`. Puedes configurar:

| Variable | Descripción | Predeterminado |
|---|---|---|
| `SONG_API_HOST` | Dirección de escucha | `127.0.0.1` |
| `SONG_API_PORT` | Puerto HTTP | `8765` |
| `SONG_CACHE_DIR` | Carpeta de caché de audio | `SongDownloader/cache` |
| `SONG_DOWNLOADER_API_URL` | URL usada por el bot | `http://127.0.0.1:8765` |

Para usar la API desde el bot:

```env
SONG_DOWNLOADER_API_URL=http://127.0.0.1:8765
```

## Comando `/ia`

### Uso

```text
/ia pregunta:<texto>
```

El texto admite hasta 2000 caracteres. Las respuestas se muestran como streaming y, si superan el límite de Discord, se parten en mensajes consecutivos.

### Variables

| Variable | Descripción | Predeterminado |
|---|---|---|
| `IA` | Activa o desactiva el comando | `False` |
| `IA_API_KEY` | API key del proveedor Gemini | Obligatoria |
| `AI_MODEL` | Modelo Gemini | `gemini-3.1-flash-lite` |
| `AI_MODEL_TEMPERATURE` | Creatividad de 0 a 1 | `0.7` |
| `AI_AGENTIC_MODE` | Activa la estructura de deliberación agéntica | `False` |
| `AI_CAN_SEARCH` | Permite contexto web mediante SerpAPI | `False` |
| `SERPAPI_KEY` | API key de SerpAPI | Opcional |
| `AI_TIMEOUT_MS` | Tiempo máximo de una consulta | `90000` |

### Funcionamiento

1. Valida el estado de IA y la pregunta.
2. Opcionalmente consulta SerpAPI por contexto web.
3. Envía una instrucción de sistema y la consulta a Gemini.
4. Recibe eventos SSE y actualiza Discord con un intervalo seguro.
5. Conserva la respuesta final y la divide si supera 2000 caracteres.

Si la API no responde dentro de `AI_TIMEOUT_MS`, el comando informa un error controlado.

## Seguridad

- Nunca publiques `.env`.
- Rota inmediatamente cualquier token o API key que haya sido compartida.
- Los permisos sensibles solo deben asignarse a roles definidos en `etc/Roles.json`.
- El comando `/config` nunca muestra secretos.

## Banner del README

El banner predeterminado está en `assets/banner.svg`. Sustitúyelo por cualquier imagen PNG, JPG o SVG conservando la referencia del README:

```html
<p align="center">
  <img src="assets/banner.svg" alt="Banner del proyecto" width="100%">
</p>
```
