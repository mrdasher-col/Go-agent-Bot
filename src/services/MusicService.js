const {
	ActionRowBuilder,
	EmbedBuilder,
	ButtonBuilder,
	ButtonStyle,
	PermissionFlagsBits
} = require('discord.js');
const {
	AudioPlayerStatus,
	NoSubscriberBehavior,
	StreamType,
	VoiceConnectionStatus,
	createAudioPlayer,
	createAudioResource,
	entersState,
	getVoiceConnection,
	joinVoiceChannel
} = require('@discordjs/voice');
const { Readable } = require('node:stream');

const API_URL = (process.env.SONG_DOWNLOADER_API_URL || 'http://127.0.0.1:8765').replace(/\/+$/, '');
const MAX_TRACKS_PER_REQUEST = 100;
const guildPlayers = new Map();

function getState(guildId) {
	let state = guildPlayers.get(guildId);
	if (state) return state;

	const player = createAudioPlayer({
		behaviors: { noSubscriber: NoSubscriberBehavior.Pause }
	});
	state = {
		player,
		connection: null,
		queue: [],
		history: [],
		currentTrack: null,
		panelMessage: null,
		textChannel: null,
		advancing: false,
		streamController: null,
		stopRequested: false
	};
	player.on('stateChange', (oldState, newState) => {
		if (oldState.status !== AudioPlayerStatus.Idle && newState.status === AudioPlayerStatus.Idle) {
			if (state.stopRequested) {
				state.stopRequested = false;
				return;
			}
			if (state.currentTrack) state.history.push(state.currentTrack);
			state.currentTrack = null;
			void playNext(guildId, state);
		}
		if ([AudioPlayerStatus.Paused, AudioPlayerStatus.Playing].includes(newState.status) && state.currentTrack) {
			void updateNowPlaying(guildId, state, state.currentTrack);
		}
	});
	player.on('error', (error) => {
		console.error(`[Música] Error de reproducción en ${guildId}:`, error);
		state.currentTrack = null;
		void playNext(guildId, state);
	});

	guildPlayers.set(guildId, state);
	return state;
}

async function connectToVoice(guild, voiceChannel) {
	if (!voiceChannel?.isVoiceBased()) {
		throw new Error('Únete primero a un canal de voz.');
	}

	const permissions = voiceChannel.permissionsFor(guild.members.me);
	if (!permissions?.has([PermissionFlagsBits.Connect, PermissionFlagsBits.Speak])) {
		throw new Error('Necesito los permisos Conectar y Hablar en ese canal.');
	}

	const state = getState(guild.id);
	let connection = getVoiceConnection(guild.id);
	if (!connection || connection.joinConfig.channelId !== voiceChannel.id) {
		connection = joinVoiceChannel({
			channelId: voiceChannel.id,
			guildId: guild.id,
			adapterCreator: guild.voiceAdapterCreator,
			selfDeaf: true
		});
	}

	try {
		await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
	} catch (error) {
		connection.destroy();
		throw new Error('No pude conectarme al canal de voz.', { cause: error });
	}

	state.connection = connection;
	connection.subscribe(state.player);
	return state;
}

async function fetchTracks(url) {
	let response;
	try {
		response = await fetch(`${API_URL}/tracks`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ url })
		});
	} catch (error) {
		throw new Error(`No se pudo conectar con la API de música (${API_URL}). Iníciala con «npm run music-api».`, { cause: error });
	}

	const result = await readApiResponse(response);
	if (!response.ok) {
		throw new Error(result.detail || `La API de música respondió con HTTP ${response.status}.`);
	}
	if (!Array.isArray(result.tracks)) {
		throw new Error('La API de música no devolvió una lista de canciones válida.');
	}
	return result;
}

async function readApiResponse(response) {
	try {
		const result = await response.json();
		if (!result || typeof result !== 'object') throw new TypeError('La respuesta JSON no es un objeto.');
		return result;
	} catch (error) {
		throw new Error(`La API de música devolvió una respuesta inválida (HTTP ${response.status}).`, { cause: error });
	}
}

function createMusicComponents(guildId, state) {
	const controls = new ActionRowBuilder().addComponents(
		new ButtonBuilder()
			.setCustomId(`music:previous:${guildId}`)
			.setLabel('Anterior')
			.setEmoji('◀️')
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(state.history.length === 0),
		new ButtonBuilder()
			.setCustomId(`music:skip:${guildId}`)
			.setLabel('Saltar')
			.setEmoji('▶️')
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(!state.currentTrack),
		new ButtonBuilder()
			.setCustomId(`music:toggle:${guildId}`)
			.setLabel(state.player.state.status === AudioPlayerStatus.Paused ? 'Reanudar' : 'Pausar')
			.setEmoji(state.player.state.status === AudioPlayerStatus.Paused ? '▶️' : '⏸️')
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(!state.currentTrack)
	);
	return [controls];
}

function createTrackEmbed(track) {
	const description = track.description || 'Sin descripción disponible.';
	const embed = new EmbedBuilder()
		.setColor(16715278)
		.setAuthor({ name: `Reproduciendo - ${track.title}`, url: track.url });
	if (track.thumbnail) embed.setThumbnail(track.thumbnail);
	embed.setDescription(`${description}\n\n**🎛️ | Opciones de reproducción**`);
	return embed;
}

async function updateNowPlaying(guildId, state, track) {
	if (!state.textChannel) return;
	const payload = {
		embeds: [createTrackEmbed(track)],
		components: createMusicComponents(guildId, state),
		allowedMentions: { parse: [] }
	};
	try {
		if (state.panelMessage) {
			await state.panelMessage.edit(payload);
		} else {
			state.panelMessage = await state.textChannel.send(payload);
		}
	} catch (error) {
		console.error(`[Música] No se pudo actualizar el panel en ${guildId}:`, error);
	}
}

async function playNext(guildId, state) {
	if (state.advancing || !state.connection) return;
	if (state.queue.length === 0) {
		if (state.panelMessage) {
			await state.panelMessage.edit({
				components: createMusicComponents(guildId, state)
			}).catch((error) => console.error(`[Música] No se pudieron desactivar los controles en ${guildId}:`, error));
		}
		return;
	}
	state.advancing = true;

	try {
		const track = state.queue.shift();
		state.currentTrack = track;
		const controller = new AbortController();
		state.streamController = controller;
		const response = await fetch(`${API_URL}/stream/${encodeURIComponent(track.id)}`, {
			signal: controller.signal
		});
		if (!response.ok || !response.body) {
			const details = await readApiResponse(response);
			throw new Error(details.detail || `No se pudo obtener el audio (HTTP ${response.status}).`);
		}

		const audioStream = Readable.fromWeb(response.body);
		const resource = createAudioResource(audioStream, {
			inputType: StreamType.Arbitrary,
			metadata: track
		});
		state.player.play(resource);
		await updateNowPlaying(guildId, state, track);
	} catch (error) {
		if (error.name !== 'AbortError') {
			console.error(`[Música] No se pudo reproducir una canción en ${guildId}:`, error);
			state.currentTrack = null;
			if (state.textChannel) {
				await state.textChannel.send(`❌ No se pudo reproducir la canción: ${error.message}`).catch((sendError) => {
					console.error(`[Música] No se pudo informar el error en ${guildId}:`, sendError);
				});
			}
		}
	} finally {
		state.advancing = false;
		state.streamController = null;
	}

	if (!state.currentTrack && state.queue.length > 0) {
		void playNext(guildId, state);
	}
}

async function enqueue(guild, voiceChannel, textChannel, tracks) {
	const state = await connectToVoice(guild, voiceChannel);
	state.textChannel = textChannel;
	state.queue.push(...tracks);
	if (!state.currentTrack && state.player.state.status === AudioPlayerStatus.Idle) {
		await playNext(guild.id, state);
	}
	return state;
}

async function join(guild, voiceChannel) {
	return connectToVoice(guild, voiceChannel);
}

function pause(guildId) {
	const state = guildPlayers.get(guildId);
	if (!state?.currentTrack || !state.player.pause()) {
		throw new Error('No hay una canción reproduciéndose que se pueda pausar.');
	}
}

function unpause(guildId) {
	const state = guildPlayers.get(guildId);
	if (!state?.currentTrack || !state.player.unpause()) {
		throw new Error('No hay una canción pausada que se pueda reanudar.');
	}
}

function skip(guildId) {
	const state = guildPlayers.get(guildId);
	if (!state?.currentTrack) throw new Error('No hay una canción para saltar.');
	if (state.advancing && state.player.state.status === AudioPlayerStatus.Idle) {
		state.history.push(state.currentTrack);
		state.currentTrack = null;
		state.streamController?.abort();
		return;
	}
	state.player.stop(true);
}

function previous(guildId) {
	const state = guildPlayers.get(guildId);
	if (!state?.history.length) throw new Error('No hay una canción anterior.');
	const previousTrack = state.history.pop();
	const wasPlaying = state.player.state.status !== AudioPlayerStatus.Idle;
	if (state.currentTrack) state.queue.unshift(state.currentTrack);
	state.currentTrack = null;
	state.queue.unshift(previousTrack);
	if (state.advancing) state.streamController?.abort();
	if (wasPlaying) state.player.stop(true);
	else void playNext(guildId, state);
}

function stop(guildId) {
	const state = guildPlayers.get(guildId);
	if (!state?.connection) throw new Error('El bot no está conectado a un canal de voz.');
	const wasPlaying = state.player.state.status !== AudioPlayerStatus.Idle;
	state.queue.length = 0;
	state.history.length = 0;
	state.currentTrack = null;
	state.streamController?.abort();
	state.stopRequested = wasPlaying;
	state.player.stop(true);
	state.connection?.destroy();
	state.connection = null;
	if (state.panelMessage) {
		state.panelMessage.edit({
			components: createMusicComponents(guildId, state)
		}).catch((error) => console.error(`[Música] No se pudieron desactivar los controles en ${guildId}:`, error));
	}
}

async function handleButton(interaction) {
	if (!interaction.customId.startsWith('music:')) return false;
	const [, action, guildId] = interaction.customId.split(':');
	const state = guildPlayers.get(guildId);
	if (!state || interaction.guildId !== guildId) {
		await interaction.reply({ content: 'Este panel de música ya no está activo.', ephemeral: true });
		return true;
	}

	if (interaction.member.voice?.channelId !== state.connection?.joinConfig.channelId) {
		await interaction.reply({ content: 'Únete al mismo canal de voz que el bot para usar estos controles.', ephemeral: true });
		return true;
	}

	try {
		if (action === 'previous') previous(guildId);
		else if (action === 'skip') skip(guildId);
		else if (action === 'toggle') {
			if (state.player.state.status === AudioPlayerStatus.Paused) unpause(guildId);
			else pause(guildId);
		} else {
			await interaction.reply({ content: 'Este control de música no es válido.', ephemeral: true });
			return true;
		}
		await interaction.deferUpdate();
		if (state.currentTrack) await updateNowPlaying(guildId, state, state.currentTrack);
		return true;
	} catch (error) {
		await interaction.reply({ content: `❌ ${error.message}`, ephemeral: true });
		return true;
	}
}

module.exports = {
	MAX_TRACKS_PER_REQUEST,
	enqueue,
	fetchTracks,
	handleButton,
	join,
	pause,
	previous,
	skip,
	stop,
	unpause
};
