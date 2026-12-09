const { SlashCommandBuilder, EmbedBuilder, MessageFlags, ChannelType } = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('announce')
        .setDescription('Envía un anuncio en formato embed a un canal.')
        .addChannelOption(option =>
            option.setName('canal')
                .setDescription('Canal donde enviar el anuncio')
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('mensaje')
                .setDescription('Contenido del anuncio')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('titulo')
                .setDescription('Título del anuncio')
                .setRequired(false)
        )
        .addStringOption(option =>
            option.setName('color')
                .setDescription('Color del embed en formato hexadecimal (ej: #FF0000)')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        // Solo Owner / Co-Owner
        if (!tienePermisoRol(miembroEjecutor, 'owner_commands')) {
            const rolesPermitidos = obtenerRolesConPermiso('owner_commands');
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Owner, Co-Owner';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(
                    `No tienes permiso para ejecutar este comando.\n` +
                    `**Permiso requerido:** \`owner_commands\`\n` +
                    `**Roles autorizados:** ${mensajeRoles}`
                )
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const canal = interaction.options.getChannel('canal');
        const mensaje = interaction.options.getString('mensaje');
        const titulo = interaction.options.getString('titulo') || '📢 Anuncio';
        const colorInput = interaction.options.getString('color');

        // Validar color hexadecimal
        let color = '#5865F2';
        if (colorInput) {
            const hexRegex = /^#?([0-9A-Fa-f]{6})$/;
            const match = colorInput.match(hexRegex);
            if (match) {
                color = `#${match[1]}`;
            } else {
                return interaction.reply({
                    content: '❌ Color inválido. Usa formato hexadecimal, ejemplo: `#FF0000`',
                    flags: MessageFlags.Ephemeral
                });
            }
        }

        const embedAnuncio = new EmbedBuilder()
            .setColor(color)
            .setTitle(titulo)
            .setDescription(mensaje)
            .setFooter({ text: `Anuncio de ${interaction.guild.name}`, iconURL: interaction.guild.iconURL({ dynamic: true }) })
            .setTimestamp();

        try {
            await canal.send({ embeds: [embedAnuncio] });

            const embedConfirmacion = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('✅ Anuncio Enviado')
                .addFields(
                    { name: '📺 Canal', value: `${canal}`, inline: true },
                    { name: '📝 Título', value: titulo, inline: true }
                )
                .setTimestamp();

            return interaction.reply({ embeds: [embedConfirmacion], flags: MessageFlags.Ephemeral });
        } catch (error) {
            console.error('[Announce] Error:', error);
            return interaction.reply({
                content: `❌ Error al enviar el anuncio: ${error.message}`,
                flags: MessageFlags.Ephemeral
            });
        }
    }
};
