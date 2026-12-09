const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clearwarnings')
        .setDescription('Elimina todas las advertencias de un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario del que quieres limpiar las advertencias')
                .setRequired(true)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        // Requiere moderation_commands u owner_commands
        if (!tienePermisoRol(miembroEjecutor, 'moderation_commands') && !tienePermisoRol(miembroEjecutor, 'owner_commands')) {
            const rolesPermitidos = [
                ...new Set([
                    ...obtenerRolesConPermiso('moderation_commands'),
                    ...obtenerRolesConPermiso('owner_commands')
                ])
            ];
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Owner, Co-Owner';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(
                    `No tienes permiso para ejecutar este comando.\n` +
                    `**Permiso requerido:** \`moderation_commands\` o \`owner_commands\`\n` +
                    `**Roles autorizados:** ${mensajeRoles}`
                )
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const usuarioObjetivo = interaction.options.getUser('usuario');

        // Obtener cantidad actual de warnings antes de borrar
        let cantidadWarns = 0;
        try {
            const warns = ModerationRepository.getByTargetAndAction(usuarioObjetivo.id, 'WARN');
            cantidadWarns = warns.length;
        } catch (_) {}

        if (cantidadWarns === 0) {
            const embedVacio = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('📋 Sin Advertencias')
                .setDescription(`**${usuarioObjetivo.tag}** no tiene advertencias registradas.`)
                .setTimestamp();

            return interaction.reply({ embeds: [embedVacio], flags: MessageFlags.Ephemeral });
        }

        // Eliminar todas las advertencias
        try {
            ModerationRepository.deleteByTargetAndAction(usuarioObjetivo.id, 'WARN');
        } catch (err) {
            console.error('[ClearWarnings] Error al eliminar:', err.message);
            return interaction.reply({ content: '❌ Error al eliminar las advertencias de la base de datos.', flags: MessageFlags.Ephemeral });
        }

        const embedExito = new EmbedBuilder()
            .setColor('#2ECC71')
            .setTitle('🧹 Advertencias Limpiadas')
            .setThumbnail(usuarioObjetivo.displayAvatarURL({ dynamic: true }))
            .addFields(
                { name: '👤 Usuario', value: `${usuarioObjetivo.tag} (\`${usuarioObjetivo.id}\`)`, inline: true },
                { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true },
                { name: '🗑️ Advertencias eliminadas', value: `${cantidadWarns}`, inline: true }
            )
            .setFooter({ text: 'Acción registrada según políticas de Roles.json' })
            .setTimestamp();

        return interaction.reply({ embeds: [embedExito] });
    }
};
