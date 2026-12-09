const fs = require('node:fs');
const path = require('node:path');
const { REST, Routes } = require('discord.js');

/**
 * Obtiene todos los comandos convertidos a JSON listos para la API de Discord
 * @param {string} [directorio]
 * @returns {Array<Object>}
 */
function obtenerComandosJSON(directorio = path.join(__dirname, '..', 'Comandos')) {
	const comandos = [];

	if (!fs.existsSync(directorio)) return comandos;

	function escanear(dir) {
		const elementos = fs.readdirSync(dir, { withFileTypes: true });
		for (const elemento of elementos) {
			const rutaCompleta = path.join(dir, elemento.name);
			if (elemento.isDirectory()) {
				escanear(rutaCompleta);
			} else if (elemento.isFile() && elemento.name.endsWith('.js')) {
				try {
					const comando = require(rutaCompleta);
					if (comando?.data?.toJSON) {
						comandos.push(comando.data.toJSON());
					}
				} catch (error) {
					console.error(`[Sincronizador] Error leyendo comando ${elemento.name}:`, error.message);
				}
			}
		}
	}

	escanear(directorio);
	return comandos;
}

/**
 * Sincroniza los comandos con la API de Discord:
 * - Carga los comandos actuales en el Guild ID configurado (D_BOT_GUILD_ID).
 * - Borra/Limpia comandos globales obsoletos que puedan quedar en caché de Discord.
 * - Respeta D_BOT_PREFIXED: si está activo, borra todos los slash commands.
 * @param {import('discord.js').Client} [client]
 */
async function sincronizarComandosDiscord(client) {
	const token = process.env.D_BOT_TOKEN;
	const clientId = process.env.D_BOT_CLIENT_ID || client?.user?.id;
	const guildId = process.env.D_BOT_GUILD_ID;
	const usarSoloPrefijo = String(process.env.D_BOT_PREFIXED).toLowerCase() === 'true';

	if (!token || !clientId) {
		console.warn('\x1b[33m[Deploy Auto]\x1b[0m Falta D_BOT_TOKEN o D_BOT_CLIENT_ID en .env, omitiendo sincronización.');
		return;
	}

	const rest = new REST({ version: '10' }).setToken(token);
	const listaComandos = usarSoloPrefijo ? [] : obtenerComandosJSON();

	try {
		// 1. Limpieza de comandos GLOBALES obsoletos
		// Muchos comandos antiguos quedan registrados a nivel global en la cuenta del bot (warn, slots, ban, ping, etc.)
		// Limpiamos los globales para que no aparezcan duplicados ni obsoletos en Discord.
		console.log('\x1b[36m[Deploy Auto]\x1b[0m Limpiando comandos globales obsoletos en Discord...');
		await rest.put(Routes.applicationCommands(clientId), { body: [] });
		console.log('\x1b[32m[Deploy Auto]\x1b[0m Comandos globales limpiados.');

		// 2. Registro en el GUILD_ID especificado
		if (guildId) {
			if (usarSoloPrefijo) {
				console.log(`\x1b[33m[Deploy Auto]\x1b[0m D_BOT_PREFIXED=True: Eliminando comandos slash del servidor (${guildId})...`);
				await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: [] });
			} else {
				console.log(`\x1b[36m[Deploy Auto]\x1b[0m Registrando ${listaComandos.length} comando(s) en el servidor (${guildId})...`);
				await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: listaComandos });
				console.log(`\x1b[32m[Deploy Auto]\x1b[0m ¡Comandos en servidor (${guildId}) sincronizados con éxito! [${listaComandos.map(c => c.name).join(', ')}]`);
			}
		} else {
			console.warn('\x1b[33m[Deploy Auto]\x1b[0m No se especificó D_BOT_GUILD_ID en .env');
		}
	} catch (error) {
		console.error('\x1b[31m[Deploy Auto]\x1b[0m Error al sincronizar comandos en Discord:', error);
	}
}

module.exports = {
	sincronizarComandosDiscord,
	obtenerComandosJSON
};
