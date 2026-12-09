const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EconomyService = require('../../src/services/EconomyService');
const config = require('../../src/config/economy');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('Muestra los usuarios con más dinero.'),
    async execute(interaction, client) {
        try {
            await interaction.deferReply();
            const topUsers = await EconomyService.getLeaderboard(10);
            
            if (!topUsers || topUsers.length === 0) {
                const embed = new EmbedBuilder()
                    .setTitle('🏆 Tabla de Clasificación')
                    .setDescription('No hay usuarios en la economía aún.')
                    .setColor('#F1C40F');
                return interaction.editReply({ embeds: [embed] });
            }
            
            let description = '';
            for (let i = 0; i < topUsers.length; i++) {
                const userData = topUsers[i];
                let username = 'Usuario desconocido';
                try {
                    const user = await client.users.fetch(userData.discordId);
                    if (user) username = user.username;
                } catch (e) {
                    // fallthrough
                }
                
                let rankStr = `${i + 1}.`;
                if (i === 0) rankStr = '🥇';
                else if (i === 1) rankStr = '🥈';
                else if (i === 2) rankStr = '🥉';
                
                const totalFormatted = userData.total.toLocaleString('en-US');
                description += `${rankStr} **${username}** - ${config.CURRENCY_SYMBOL}${totalFormatted}\n`;
            }
            
            const embed = new EmbedBuilder()
                .setTitle('🏆 Tabla de Clasificación - Top 10')
                .setColor('#F1C40F')
                .setDescription(description)
                .setTimestamp();
                
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            const content = 'Ocurrió un error al obtener la tabla de clasificación.';
            if (interaction.deferred) {
                await interaction.editReply({ content });
            } else {
                await interaction.reply({ content, flags: MessageFlags.Ephemeral });
            }
        }
    }
};
