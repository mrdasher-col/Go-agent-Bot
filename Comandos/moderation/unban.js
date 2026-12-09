const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('Desbanea a un usuario del servidor por su ID.')
        .addStringOption(option =>
            option.setName('id_usuario')
                .setDescription('La ID del usuario a desbanear')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón del desbaneo')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        if (!tienePermisoRol(miembroEjecutor, 'ban')) {
            const rolesPermitidos = obtenerRolesConPermiso('ban');
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Co-Owner, Owner';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(`No tienes permiso para ejecutar este comando.\n**Permiso requerido:** \`ban\`\n**Roles autorizados:** ${mensajeRoles}`)
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const idUsuario = interaction.options.getString('id_usuario');
        const razon = interaction.options.getString('razon') || 'No especificada';

        try {
            const bans = await interaction.guild.bans.fetch();
            const bannedUser = bans.find(ban => ban.user.id === idUsuario);

            if (!bannedUser) {
                return interaction.reply({
                    content: '❌ Este usuario no está baneado en el servidor.',
                    flags: MessageFlags.Ephemeral
                });
            }

            await interaction.guild.members.unban(idUsuario, `${razon} | Por: ${interaction.user.tag}`);

            try {
                ModerationRepository.logAction({
                    moderatorDiscordId: interaction.user.id,
                    targetDiscordId: idUsuario,
                    action: 'UNBAN',
                    reason: razon
                });
            } catch (err) {
                console.error('[Unban] Error logging to database:', err.message);
            }

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('🔓 Usuario Desbaneado')
                .addFields(
                    { name: '👤 Usuario', value: `<@${idUsuario}> (\`${idUsuario}\`)`, inline: true },
                    { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true },
                    { name: '📄 Razón', value: razon }
                )
                .setTimestamp();

            return interaction.reply({ embeds: [embedExito] });

        } catch (error) {
            console.error('[Comando Unban] Error:', error);
            return interaction.reply({
                content: `❌ Ocurrió un error al intentar desbanear: ${error.message}`,
                flags: MessageFlags.Ephemeral
            });
        }
    }
};
