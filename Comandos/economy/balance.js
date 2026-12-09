const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EconomyService = require('../../src/services/EconomyService');
const config = require('../../src/config/economy');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('balance')
        .setDescription('Muestra el balance de un usuario.')
        .addUserOption(option => 
            option.setName('usuario')
                .setDescription('El usuario del que quieres ver el balance')
                .setRequired(false)
        ),
    async execute(interaction, client) {
        const targetUser = interaction.options.getUser('usuario') || interaction.user;
        
        if (targetUser.bot) {
            return interaction.reply({
                content: 'Los bots no tienen economía.',
                flags: MessageFlags.Ephemeral
            });
        }
        
        try {
            const data = await EconomyService.getBalance(targetUser.id);
            const total = data.balance + data.bank;
            
            const embed = new EmbedBuilder()
                .setTitle(`Balance de ${targetUser.username}`)
                .setColor('#F1C40F')
                .setThumbnail(targetUser.displayAvatarURL())
                .addFields(
                    { name: 'Cartera', value: `${config.CURRENCY_SYMBOL}${data.balance.toLocaleString('en-US')}`, inline: true },
                    { name: 'Banco', value: `${config.CURRENCY_SYMBOL}${data.bank.toLocaleString('en-US')}`, inline: true },
                    { name: 'Total', value: `${config.CURRENCY_SYMBOL}${total.toLocaleString('en-US')}`, inline: true }
                )
                .setTimestamp();
                
            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: 'Ocurrió un error al obtener el balance.',
                flags: MessageFlags.Ephemeral
            });
        }
    }
};
