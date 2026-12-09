const { SlashCommandBuilder, EmbedBuilder, MessageFlags, ChannelType } = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('slowmode')
        .setDescription('Establece el modo lento en un canal.')
        .addIntegerOption(option =>
            option.setName('segundos')
                .setDescription('Segundos de modo lento (0 para desactivar, máx 21600)')
                .setMinValue(0)
                .setMaxValue(21600)
                .setRequired(true)
        )
        .addChannelOption(option =>
            option.setName('canal')
                .setDescription('Canal donde aplicar el modo lento (por defecto el actual)')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        // Requiere moderation_commands o moderation_commands_level_1
        if (!tienePermisoRol(miembroEjecutor, 'moderation_commands') && !tienePermisoRol(miembroEjecutor, 'moderation_commands_level_1')) {
            const rolesPermitidos = [
                ...new Set([
                    ...obtenerRolesConPermiso('moderation_commands'),
                    ...obtenerRolesConPermiso('moderation_commands_level_1')
                ])
            ];
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Moderador';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(
                    `No tienes permiso para ejecutar este comando.\n` +
                    `**Permiso requerido:** \`moderation_commands\` o \`moderation_commands_level_1\`\n` +
                    `**Roles autorizados:** ${mensajeRoles}`
                )
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const segundos = interaction.options.getInteger('segundos');
        const canal = interaction.options.getChannel('canal') || interaction.channel;

        try {
            await canal.setRateLimitPerUser(segundos, `Slowmode establecido por ${interaction.user.tag}`);

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('🐌 Modo Lento Actualizado')
                .addFields(
                    { name: '📺 Canal', value: `${canal}`, inline: true },
                    { name: '⏱️ Intervalo', value: segundos === 0 ? 'Desactivado' : `${segundos} segundo(s)`, inline: true },
                    { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true }
                )
                .setTimestamp();

            return interaction.reply({ embeds: [embedExito] });
        } catch (error) {
            console.error('[Slowmode] Error:', error);
            return interaction.reply({ content: `❌ Error al establecer el modo lento: ${error.message}`, flags: MessageFlags.Ephemeral });
        }
    }
};
