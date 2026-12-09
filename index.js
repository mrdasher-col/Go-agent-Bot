require('dotenv').config();

const {
	Client,
	Collection,
	GatewayIntentBits,
	Partials
} = require('discord.js');

// Módulos y servicios de soporte en etc
const { iniciarConsola } = require('./etc/consola');
const { estaEnMantenimiento, verificarMantenimiento } = require('./etc/estado');
const { iniciarServidorWeb, detenerServidorWeb } = require('./etc/servidorWeb');
const { manejarInteraccionVerificacion } = require('./etc/sistemaVerificacion');
const { manejarInteraccionTicket } = require('./etc/sistemaTickets');
const MusicService = require('./src/services/MusicService');

// Utilidades y cargadores
const { cargarComandos, cargarEventos, cargarExtensiones } = require('./utiles/cargador');
const { sincronizarComandosDiscord } = require('./utiles/sincronizadorComandos');

const client = new Client({
	intents: [
		GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.MessageContent,
		GatewayIntentBits.GuildMembers,
		GatewayIntentBits.GuildMessageReactions,
		GatewayIntentBits.GuildVoiceStates
	],
	partials: [
		Partials.Channel,
		Partials.Message,
		Partials.Reaction,
		Partials.User
	]
});

// Colección central de comandos
client.comandos = new Collection();

// Ciclo de vida y eventos principales
client.once('clientReady', async (cliente) => {
	console.log(`\x1b[32m[Discord]\x1b[0m Conectado como ${cliente.user.tag}`);

	// Sincronizar (crear, actualizar o eliminar) comandos slash con Discord según .env
	await sincronizarComandosDiscord(cliente);

	// Iniciar servidor web de verificación
	iniciarServidorWeb(cliente);
});

// Manejador central de interacciones (Slash commands, botones, menús)
client.on('interactionCreate', async (interaction) => {
	if (estaEnMantenimiento() && await verificarMantenimiento(interaction)) {
		return;
	}

	if (interaction.isButton() && interaction.customId.startsWith('music:')) {
		try {
			await MusicService.handleButton(interaction);
		} catch (error) {
			console.error('[Música] Error al procesar un botón:', error);
			const respuesta = { content: '❌ No se pudo ejecutar este control de música.', ephemeral: true };
			if (interaction.deferred || interaction.replied) {
				await interaction.followUp(respuesta).catch((replyError) => {
					console.error('[Música] No se pudo responder al error del botón:', replyError);
				});
			} else {
				await interaction.reply(respuesta).catch((replyError) => {
					console.error('[Música] No se pudo responder al error del botón:', replyError);
				});
			}
		}
		return;
	}

	// Comandos Slash
	if (interaction.isChatInputCommand()) {
		const comando = client.comandos.get(interaction.commandName);
		if (comando) {
			try {
				await comando.execute(interaction, client);
			} catch (error) {
				console.error(`[Comando] Error en /${interaction.commandName}:`, error);
				const respuesta = { content: '❌ Ocurrió un error al ejecutar este comando.', ephemeral: true };
				if (interaction.deferred || interaction.replied) {
					await interaction.followUp(respuesta).catch(() => {});
				} else {
					await interaction.reply(respuesta).catch(() => {});
				}
			}
		}
		return;
	}

	// Interacciones del sistema de tickets
	if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
		const procesadoTicket = await manejarInteraccionTicket(interaction, client);
		if (procesadoTicket) return;
	}

	// Menús de selección y sistema de verificación web
	if (interaction.isStringSelectMenu()) {
		const procesado = await manejarInteraccionVerificacion(interaction);
		if (procesado) return;
	}
});

// Manejador de comandos con prefijo de texto
client.on('messageCreate', async (mensaje) => {
	if (mensaje.author.bot) return;

	const prefijo = process.env.D_BOT_PREFIX || '!';
	if (!mensaje.content.startsWith(prefijo)) return;

	if (estaEnMantenimiento()) {
		await verificarMantenimiento(mensaje);
		return;
	}

	const argumentos = mensaje.content.slice(prefijo.length).trim().split(/ +/);
	const nombreComando = argumentos.shift().toLowerCase();

	const comando = client.comandos.get(nombreComando);
	if (comando && typeof comando.executePrefix === 'function') {
		try {
			await comando.executePrefix(mensaje, argumentos, client);
		} catch (error) {
			console.error(`[Prefijo] Error en !${nombreComando}:`, error);
			await mensaje.reply('❌ Ocurrió un error al ejecutar este comando.').catch(() => {});
		}
	}
});

// Control de apagado controlado
async function apagar() {
	console.log('Cerrando conexión con Discord y servidor web...');
	detenerServidorWeb();
	await client.destroy();
	process.exit(0);
}

// Inicialización de componentes modulares
cargarComandos(client);
cargarEventos(client);
cargarExtensiones(client);
iniciarConsola({ apagar, client });

// Conectar a Discord
client.login(process.env.D_BOT_TOKEN).catch((error) => {
	console.error('No se pudo iniciar sesión en Discord:', error.message);
	process.exitCode = 1;
});
