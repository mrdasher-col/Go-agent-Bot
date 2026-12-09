const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const EconomyService = require('../../src/services/EconomyService');
const config = require('../../src/config/economy');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pay')
        .setDescription('Transfiere dinero a otro usuario.')
        .addUserOption(option => 
            option.setName('usuario')
                .setDescription('El usuario al que quieres transferir')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option.setName('cantidad')
                .setDescription('La cantidad a transferir')
                .setRequired(true)
                .setMinValue(1)
        ),
    async execute(interaction, client) {
        const targetUser = interaction.options.getUser('usuario');
        const amount = interaction.options.getInteger('cantidad');
        
        if (targetUser.bot) {
            return interaction.reply({
                content: 'No puedes transferir dinero a bots.',
                flags: MessageFlags.Ephemeral
            });
        }
        
        if (targetUser.id === interaction.user.id) {
            return interaction.reply({
                content: 'No puedes transferirte dinero a ti mismo.',
                flags: MessageFlags.Ephemeral
            });
        }
        
        try {
            const result = await EconomyService.transfer(interaction.user.id, targetUser.id, amount);
            
            if (!result.success) {
                const embed = new EmbedBuilder()
                    .setTitle('Error en la transferencia')
                    .setDescription(result.error || 'Ocurrió un error desconocido.')
                    .setColor('#ED4245');
                return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            }
            
            const embed = new EmbedBuilder()
                .setTitle('Transferencia Exitosa')
                .setColor('#2ECC71')
                .setDescription(`Has transferido **${config.CURRENCY_SYMBOL}${amount.toLocaleString('en-US')}** a **${targetUser.username}**.`);
                
            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: 'Ocurrió un error durante la transferencia.',
                flags: MessageFlags.Ephemeral
            });
        }
    }
};
