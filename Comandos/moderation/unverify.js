const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol } = require('../../utiles/gestorRoles');
const { obtenerRolVerificadoId } = require('../../etc/servidorWeb');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unverify')
        .setDescription('Elimina la verificación de un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario al que se le quitará la verificación')
                .setRequired(true)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;
        const canUnverify = tienePermisoRol(miembroEjecutor, 'moderation_commands') || 
                            tienePermisoRol(miembroEjecutor, 'ban') || 
                            tienePermisoRol(miembroEjecutor, 'kick');

        if (!canUnverify) {
            return interaction.reply({ 
                content: '⛔ No tienes permiso para ejecutar este comando.', 
                flags: MessageFlags.Ephemeral 
            });
        }

        const usuarioObjetivo = interaction.options.getUser('usuario');
        const miembroObjetivo = await interaction.guild.members.fetch(usuarioObjetivo.id).catch(() => null);

        if (!miembroObjetivo) {
            return interaction.reply({ content: '❌ El usuario no está en el servidor.', flags: MessageFlags.Ephemeral });
        }

        const rolVerificadoId = obtenerRolVerificadoId();
        if (!rolVerificadoId) {
            return interaction.reply({ content: '❌ No se ha configurado un rol de verificado en el sistema.', flags: MessageFlags.Ephemeral });
        }

        if (!miembroObjetivo.roles.cache.has(rolVerificadoId)) {
            return interaction.reply({ content: '❌ Este usuario no está verificado.', flags: MessageFlags.Ephemeral });
        }

        try {
            await miembroObjetivo.roles.remove(rolVerificadoId);
            
            try {
                ModerationRepository.logAction({
                    moderatorDiscordId: interaction.user.id,
                    targetDiscordId: usuarioObjetivo.id,
                    action: 'UNVERIFY',
                    reason: 'Desverificación manual'
                });
            } catch (err) { console.error('[Unverify] DB Error:', err); }

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('✅ Usuario Desverificado')
                .setDescription(`El usuario ${usuarioObjetivo} ha sido desverificado correctamente.`)
                .addFields(
                    { name: '👤 Usuario', value: `${usuarioObjetivo.tag}`, inline: true },
                    { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true }
                )
                .setTimestamp();
            return interaction.reply({ embeds: [embedExito] });

        } catch (error) {
            return interaction.reply({ content: `❌ Error al intentar remover el rol: ${error.message}`, flags: MessageFlags.Ephemeral });
        }
    }
};
