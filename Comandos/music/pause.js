const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const MusicService = require('../../src/services/MusicService');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('pause')
		.setDescription('Pausa la canción actual.'),

	async execute(interaction) {
		try {
			MusicService.pause(interaction.guildId);
			return interaction.reply('⏸️ Reproducción pausada.');
		} catch (error) {
			return interaction.reply({ content: `❌ ${error.message}`, flags: MessageFlags.Ephemeral });
		}
	}
};
