const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const MusicService = require('../../src/services/MusicService');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('stop')
		.setDescription('Detiene la música y desconecta el bot del canal de voz.'),

	async execute(interaction) {
		try {
			MusicService.stop(interaction.guildId);
			return interaction.reply('⏹️ Música detenida y bot desconectado.');
		} catch (error) {
			return interaction.reply({ content: `❌ ${error.message}`, flags: MessageFlags.Ephemeral });
		}
	}
};
