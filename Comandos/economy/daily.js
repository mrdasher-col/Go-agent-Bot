const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EconomyService = require('../../src/services/EconomyService');
const config = require('../../src/config/economy');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('daily')
        .setDescription('Reclama tu recompensa diaria.'),
    async execute(interaction, client) {
        try {
            const result = await EconomyService.claimDaily(interaction.user.id);
            
            if (result.alreadyClaimed) {
                const embed = new EmbedBuilder()
                    .setTitle('Ya reclamaste tu recompensa')
                    .setDescription(`Vuelve en **${EconomyService.formatTime(result.nextClaimMs)}**.`)
                    .setColor('#ED4245');
                return interaction.reply({ embeds: [embed] });
            }
            
            const embed = new EmbedBuilder()
                .setTitle('Recompensa Diaria')
                .setColor('#2ECC71')
                .setDescription(`Has reclamado **${config.CURRENCY_SYMBOL}${result.reward.toLocaleString('en-US')}**!\nRacha actual: **${result.streak}**\nRacha más alta: **${result.highestStreak}**`)
                .setFooter({ text: '¡Vuelve mañana para continuar tu racha!' });
                
            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: 'Ocurrió un error al procesar tu recompensa.',
                flags: MessageFlags.Ephemeral
            });
        }
    }
};
