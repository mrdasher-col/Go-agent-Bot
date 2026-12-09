<p align="center">
  <img src="assets/banner.svg" alt="Simply Discord Bot" width="100%">
</p>

# Simply Discord Bot [1.0]

Bot modular para Discord escrito en Node.js, con comandos slash, economía, moderación, música, tickets, verificación web (Cuenta con Cloudflare y Capcha)* y consultas de inteligencia artificial con streaming.

## Características

- **IA con streaming:** respuestas progresivas y formato optimizado para Discord.
- **Modo agéntico:** deliberación estructurada antes de la conclusión.
- **Búsqueda web opcional:** contexto adicional mediante SerpAPI.
- **Economía:** balance, trabajo, recompensas diarias/semanales y ranking.
- **Moderación:** sanciones, advertencias, timeout, limpieza y slowmode.
- **Música:** reproducción de YouTube y controles desde botones.
- **Tickets:** panel, categorías, formularios y logs.
- **Verificación:** panel configurable con reCAPTCHA o Cloudflare Turnstile.
- **Configuración segura:** `/config` muestra el estado sin exponer API keys o tokens.

## Inicio rápido

Requisitos: Node.js 22.22+ y una aplicación de Discord.
  - Otro requisito no escrito es que si estas en windowns
  nesecitas herramientas especiales como las que pide Better Sqlite3
      - En linux(Ubuntu server NO MINIMALIZED) no deveria de dar ploblemas


```bash
npm install
copy .env.example .env
npm run deploy
npm start
```

Configura al menos `D_BOT_TOKEN`, `D_BOT_CLIENT_ID`, `D_BOT_GUILD_ID` e `IA_API_KEY`.

> No subas `.env` ni compartas tus claves. El proyecto ya excluye `.env` mediante `.gitignore`.

## Comandos principales

| Comando | Función |
|---|---|
| `/ia pregunta:<texto>` | Consulta streaming a Gemini |
| `/balance [usuario]` | Consulta dinero y estadísticas |
| `/daily` / `/weekly` | Reclama recompensas |
| `/work` | Realiza una actividad económica |
| `/leaderboard` | Muestra el ranking |
| `/ban` / `/kick` / `/timeout` | Moderación |
| `/purge` / `/slowmode` | Administración del canal |
| `/play url:<url>` | Reproduce música |
| `/ticketpanel` | Crea un panel de tickets |
| `/verificar [canal]` | Crea un panel de verificación |
| `/config` | Muestra configuración sin secretos |
| `/help [comando]` | Consulta los comandos disponibles |

## IA

Ejemplo:

```text
/ia pregunta:Explica las promesas en JavaScript con un ejemplo corto
```

Variables principales:

```env
IA=True
IA_API_KEY=QA.SupperCrhispy.Buscatupropiaclave.hahaha
AI_MODEL=gemini-3.1-flash-lite
AI_MODEL_TEMPERATURE=0.7
AI_AGENTIC_MODE=True
AI_CAN_SEARCH=False
SERPAPI_KEY=
```

Si activas `AI_AGENTIC_MODE`, la respuesta adopta una estructura de analista, especialista lógico y síntesis final.

## Documentación

Consulta [DOCS.md](DOCS.md) para la instalación completa, variables y operación.

Si se te presenta un error te recomendaria preguntarle primero a una IA
antes de quejarte, incluso podria ser porque no instalastes una variable


## Scripts

| Script | Acción |
|---|---|
| `npm start` | Inicia el bot |
| `npm run deploy` | Registra los comandos slash |
| `npm run music-api` | Inicia la API auxiliar de música |


---
## Aclaraciones

Al momento de promocionar Capcha y protecion de Cloudflare, queiro mencionar que el prollecto en el [.env](.env) De que el usuario que mantiene el bot deve de tener sus claves, igual que el sistema de IA y el agente de busqueda, Deben de poerse cada clave

- El prollecto fue con la intencion de ayudar a las personas que inician en los bots de discord y poder bindrarles una solucion.

---
# Recuerda...

Jamas compartas tus claves .env y si se llegan a perder... pues **no me hago responsable** sinceramente hehe.