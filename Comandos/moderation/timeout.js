const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol, esRolImportante, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Silencia temporalmente a un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario que deseas silenciar')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option.setName('duracion')
                .setDescription('Duración en minutos (1 a 40320)')
                .setMinValue(1)
                .setMaxValue(40320)
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón del timeout')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        const canTimeout = tienePermisoRol(miembroEjecutor, 'moderation_commands') || 
                           tienePermisoRol(miembroEjecutor, 'moderation_commands_level_1') || 
                           tienePermisoRol(miembroEjecutor, 'kick');

        if (!canTimeout) {
            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(`No tienes permiso para ejecutar este comando.`);
            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const usuarioObjetivo = interaction.options.getUser('usuario');
        const duracion = interaction.options.getInteger('duracion');
        const razon = interaction.options.getString('razon') || 'No especificada';

        if (usuarioObjetivo.id === interaction.user.id || usuarioObjetivo.id === client.user.id || usuarioObjetivo.id === interaction.guild.ownerId) {
            return interaction.reply({ content: '❌ No puedes aplicar timeout a este usuario.', flags: MessageFlags.Ephemeral });
        }

        const miembroObjetivo = await interaction.guild.members.fetch(usuarioObjetivo.id).catch(() => null);
        if (!miembroObjetivo) {
            return interaction.reply({ content: '❌ El usuario no está en el servidor.', flags: MessageFlags.Ephemeral });
        }

        if (interaction.guild.ownerId !== interaction.user.id && miembroObjetivo.roles.highest.position >= miembroEjecutor.roles.highest.position) {
            return interaction.reply({ content: '❌ No puedes silenciar a alguien con rol igual o superior al tuyo.', flags: MessageFlags.Ephemeral });
        }

        const esObjetivoImportante = esRolImportante(miembroObjetivo);
        const esEjecutorOwner = tienePermisoRol(miembroEjecutor, 'owner_commands');

        if (esObjetivoImportante && !esEjecutorOwner) {
            return interaction.reply({ content: '❌ Usuario con Rol Importante. Solo Owner puede silenciarlo.', flags: MessageFlags.Ephemeral });
        }

        try {
            await miembroObjetivo.timeout(duracion * 60 * 1000, `${razon} | Por: ${interaction.user.tag}`);

            try {
                ModerationRepository.logAction({
                    moderatorDiscordId: interaction.user.id,
                    targetDiscordId: usuarioObjetivo.id,
                    action: 'TIMEOUT',
                    reason: `${razon} (${duracion} minutos)`
                });
            } catch (err) { console.error('[Timeout] DB Error:', err); }

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('⏳ Usuario Silenciado (Timeout)')
                .addFields(
                    { name: '👤 Usuario', value: `${usuarioObjetivo.tag}`, inline: true },
                    { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true },
                    { name: '⏱️ Duración', value: `${duracion} minuto(s)`, inline: true },
                    { name: '📄 Razón', value: razon }
                )
                .setTimestamp();
            return interaction.reply({ embeds: [embedExito] });
        } catch (error) {
            return interaction.reply({ content: `❌ Error: ${error.message}`, flags: MessageFlags.Ephemeral });
        }
    }
};
