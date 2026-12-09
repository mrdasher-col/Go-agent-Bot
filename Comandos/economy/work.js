const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EconomyService = require('../../src/services/EconomyService');
const config = require('../../src/config/economy');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('work')
        .setDescription('Trabaja para ganar algo de dinero.'),
    async execute(interaction, client) {
        try {
            const result = await EconomyService.doWork(interaction.user.id);
            
            if (result.onCooldown) {
                const embed = new EmbedBuilder()
                    .setTitle('Estás descansando')
                    .setDescription(`Vuelve a trabajar en **${EconomyService.formatTime(result.remainingMs)}**.`)
                    .setColor('#ED4245');
                return interaction.reply({ embeds: [embed] });
            }
            
            const embed = new EmbedBuilder()
                .setTitle('¡Buen trabajo!')
                .setColor('#2ECC71')
                .setDescription(`Trabajaste como **${result.jobName}** y ganaste **${config.CURRENCY_SYMBOL}${result.reward.toLocaleString('en-US')}**.`);
                
            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: 'Ocurrió un error al intentar trabajar.',
                flags: MessageFlags.Ephemeral
            });
        }
    }
};
