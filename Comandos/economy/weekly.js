const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EconomyService = require('../../src/services/EconomyService');
const config = require('../../src/config/economy');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('weekly')
        .setDescription('Reclama tu recompensa semanal.'),
    async execute(interaction, client) {
        try {
            const result = await EconomyService.claimWeekly(interaction.user.id);
            
            if (result.alreadyClaimed) {
                const embed = new EmbedBuilder()
                    .setTitle('Ya reclamaste tu recompensa')
                    .setDescription(`Vuelve en **${EconomyService.formatTime(result.nextClaimMs)}**.`)
                    .setColor('#ED4245');
                return interaction.reply({ embeds: [embed] });
            }
            
            const embed = new EmbedBuilder()
                .setTitle('Recompensa Semanal')
                .setColor('#2ECC71')
                .setDescription(`Has reclamado tu recompensa semanal de **${config.CURRENCY_SYMBOL}${result.reward.toLocaleString('en-US')}**!`);
                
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
