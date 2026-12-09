const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const MusicService = require('../../src/services/MusicService');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('play')
		.setDescription('Reproduce un video o una lista de reproducción de YouTube.')
		.addStringOption((option) =>
			option.setName('url')
				.setDescription('URL de un video o playlist de YouTube')
				.setRequired(true)
		),

	async execute(interaction) {
		const voiceChannel = interaction.member.voice?.channel;
		if (!voiceChannel) {
			return interaction.reply({
				content: 'Únete a un canal de voz antes de usar `/play`.',
				flags: MessageFlags.Ephemeral
			});
		}

		await interaction.deferReply();
		try {
			const result = await MusicService.fetchTracks(interaction.options.getString('url'));
			const tracks = result.tracks.slice(0, MusicService.MAX_TRACKS_PER_REQUEST);
			await MusicService.enqueue(interaction.guild, voiceChannel, interaction.channel, tracks);
			const notice = result.truncated ? ' (se agregó un máximo de 100 canciones)' : '';
			await interaction.editReply(`🎶 Se agregaron **${tracks.length}** canción(es) a la cola${notice}.`);
		} catch (error) {
			console.error('[Música] Error en /play:', error);
			await interaction.editReply(`❌ ${error.message}`);
		}
	}
};
