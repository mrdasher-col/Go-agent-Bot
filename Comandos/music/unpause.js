const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const MusicService = require('../../src/services/MusicService');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('unpause')
		.setDescription('Reanuda la canción pausada.'),

	async execute(interaction) {
		try {
			MusicService.unpause(interaction.guildId);
			return interaction.reply('▶️ Reproducción reanudada.');
		} catch (error) {
			return interaction.reply({ content: `❌ ${error.message}`, flags: MessageFlags.Ephemeral });
		}
	}
};
