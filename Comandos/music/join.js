const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const MusicService = require('../../src/services/MusicService');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('join')
		.setDescription('Une el bot a tu canal de voz.'),

	async execute(interaction) {
		const voiceChannel = interaction.member.voice?.channel;
		if (!voiceChannel) {
			return interaction.reply({
				content: 'Únete a un canal de voz antes de usar `/join`.',
				flags: MessageFlags.Ephemeral
			});
		}

		try {
			await MusicService.join(interaction.guild, voiceChannel);
			return interaction.reply(`🔊 Me uní a **${voiceChannel.name}**.`);
		} catch (error) {
			return interaction.reply({ content: `❌ ${error.message}`, flags: MessageFlags.Ephemeral });
		}
	}
};
