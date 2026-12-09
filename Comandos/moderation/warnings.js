const { SlashCommandBuilder, EmbedBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warnings')
        .setDescription('Muestra todas las advertencias de un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario del que quieres ver las advertencias')
                .setRequired(true)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        // Validar permiso: warn o user_info
        if (!tienePermisoRol(miembroEjecutor, 'warn') && !tienePermisoRol(miembroEjecutor, 'user_info')) {
            const rolesPermitidos = [
                ...new Set([
                    ...obtenerRolesConPermiso('warn'),
                    ...obtenerRolesConPermiso('user_info')
                ])
            ];
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Helper, Moderador';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(
                    `No tienes permiso para ejecutar este comando.\n` +
                    `**Permiso requerido:** \`warn\` o \`user_info\`\n` +
                    `**Roles autorizados:** ${mensajeRoles}`
                )
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const usuarioObjetivo = interaction.options.getUser('usuario');

        let warnings = [];
        try {
            warnings = ModerationRepository.getByTargetAndAction(usuarioObjetivo.id, 'WARN');
        } catch (err) {
            console.error('[Warnings] Error al consultar la base de datos:', err.message);
            return interaction.reply({ content: '❌ Error al consultar las advertencias.', flags: MessageFlags.Ephemeral });
        }

        if (warnings.length === 0) {
            const embedVacio = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle(`📋 Advertencias de ${usuarioObjetivo.tag}`)
                .setThumbnail(usuarioObjetivo.displayAvatarURL({ dynamic: true }))
                .setDescription('Este usuario no tiene advertencias registradas. ✅')
                .setTimestamp();

            return interaction.reply({ embeds: [embedVacio] });
        }

        // Paginación: 5 advertencias por página
        const ITEMS_PER_PAGE = 5;
        const totalPages = Math.ceil(warnings.length / ITEMS_PER_PAGE);
        let currentPage = 0;

        function buildEmbed(page) {
            const start = page * ITEMS_PER_PAGE;
            const pageWarnings = warnings.slice(start, start + ITEMS_PER_PAGE);

            const embed = new EmbedBuilder()
                .setColor('#FFA500')
                .setTitle(`📋 Advertencias de ${usuarioObjetivo.tag}`)
                .setThumbnail(usuarioObjetivo.displayAvatarURL({ dynamic: true }))
                .setDescription(`Total de advertencias: **${warnings.length}**`)
                .setFooter({ text: `Página ${page + 1} de ${totalPages}` })
                .setTimestamp();

            for (let i = 0; i < pageWarnings.length; i++) {
                const warn = pageWarnings[i];
                const fecha = warn.created_at ? `<t:${Math.floor(new Date(warn.created_at).getTime() / 1000)}:R>` : 'Desconocida';
                embed.addFields({
                    name: `#${start + i + 1} — ${fecha}`,
                    value: `**Razón:** ${warn.reason || 'No especificada'}\n**Moderador:** <@${warn.moderator_discord_id}>`
                });
            }

            return embed;
        }

        function buildButtons(page) {
            if (totalPages <= 1) return [];

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('warnings_prev')
                    .setLabel('◀ Anterior')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 0),
                new ButtonBuilder()
                    .setCustomId('warnings_next')
                    .setLabel('Siguiente ▶')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages - 1)
            );

            return [row];
        }

        const respuesta = await interaction.reply({
            embeds: [buildEmbed(currentPage)],
            components: buildButtons(currentPage),
            fetchReply: true
        });

        if (totalPages <= 1) return;

        const collector = respuesta.createMessageComponentCollector({
            filter: (i) => i.user.id === interaction.user.id,
            time: 120_000
        });

        collector.on('collect', async (i) => {
            if (i.customId === 'warnings_prev' && currentPage > 0) {
                currentPage--;
            } else if (i.customId === 'warnings_next' && currentPage < totalPages - 1) {
                currentPage++;
            }

            await i.update({
                embeds: [buildEmbed(currentPage)],
                components: buildButtons(currentPage)
            });
        });

        collector.on('end', async () => {
            try {
                await respuesta.edit({ components: [] });
            } catch (_) {}
        });
    }
};
