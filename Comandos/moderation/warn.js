const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol, esRolImportante, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Advierte a un usuario del servidor.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario que deseas advertir')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón de la advertencia')
                .setRequired(true)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        // Validar permiso según Roles.json
        if (!tienePermisoRol(miembroEjecutor, 'warn')) {
            const rolesPermitidos = obtenerRolesConPermiso('warn');
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Helper, Owner';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(
                    `No tienes permiso para ejecutar este comando.\n` +
                    `**Permiso requerido:** \`warn\`\n` +
                    `**Roles autorizados:** ${mensajeRoles}`
                )
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const usuarioObjetivo = interaction.options.getUser('usuario');
        const razon = interaction.options.getString('razon');

        // Validaciones básicas
        if (usuarioObjetivo.id === interaction.user.id) {
            return interaction.reply({ content: '❌ No puedes advertirte a ti mismo.', flags: MessageFlags.Ephemeral });
        }
        if (usuarioObjetivo.id === client.user.id) {
            return interaction.reply({ content: '❌ No puedes advertir al bot.', flags: MessageFlags.Ephemeral });
        }
        if (usuarioObjetivo.id === interaction.guild.ownerId) {
            return interaction.reply({ content: '❌ No puedes advertir al dueño del servidor.', flags: MessageFlags.Ephemeral });
        }

        const miembroObjetivo = await interaction.guild.members.fetch(usuarioObjetivo.id).catch(() => null);

        // Validaciones de jerarquía
        if (miembroObjetivo) {
            if (
                interaction.guild.ownerId !== interaction.user.id &&
                miembroObjetivo.roles.highest.position >= miembroEjecutor.roles.highest.position
            ) {
                return interaction.reply({ content: '❌ No puedes advertir a un miembro con rol igual o superior al tuyo.', flags: MessageFlags.Ephemeral });
            }

            const esObjetivoImportante = esRolImportante(miembroObjetivo);
            const esEjecutorOwner = tienePermisoRol(miembroEjecutor, 'owner_commands');

            if (esObjetivoImportante && !esEjecutorOwner) {
                return interaction.reply({ content: '❌ Este usuario tiene un **Rol Importante**. Solo Owner puede advertirlo.', flags: MessageFlags.Ephemeral });
            }
        }

        // Registrar advertencia en la base de datos
        try {
            ModerationRepository.logAction({
                moderatorDiscordId: interaction.user.id,
                targetDiscordId: usuarioObjetivo.id,
                action: 'WARN',
                reason: razon
            });
        } catch (err) {
            console.error('[Warn] Error al registrar en la base de datos:', err.message);
        }

        // Obtener total de advertencias
        let totalWarns = 0;
        try {
            const warns = ModerationRepository.getByTargetAndAction(usuarioObjetivo.id, 'WARN');
            totalWarns = warns.length;
        } catch (_) {}

        // Enviar DM al usuario
        let dmEnviado = false;
        try {
            const embedDM = new EmbedBuilder()
                .setColor('#FFA500')
                .setTitle(`⚠️ Has sido advertido en ${interaction.guild.name}`)
                .addFields(
                    { name: '📄 Razón', value: razon },
                    { name: '🛡️ Moderador', value: interaction.user.tag },
                    { name: '⚠️ Advertencias totales', value: `${totalWarns}` }
                )
                .setFooter({ text: 'Por favor, respeta las reglas del servidor.' })
                .setTimestamp();
            await usuarioObjetivo.send({ embeds: [embedDM] });
            dmEnviado = true;
        } catch (_) {
            dmEnviado = false;
        }

        // Embed de éxito en el canal
        const embedExito = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⚠️ Usuario Advertido')
            .setThumbnail(usuarioObjetivo.displayAvatarURL({ dynamic: true }))
            .addFields(
                { name: '👤 Usuario', value: `${usuarioObjetivo.tag} (\`${usuarioObjetivo.id}\`)`, inline: true },
                { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true },
                { name: '⚠️ Advertencias totales', value: `${totalWarns}`, inline: true },
                { name: '📄 Razón', value: razon },
                { name: '📬 Notificación DM', value: dmEnviado ? 'Enviada' : 'No enviada (DMs cerrados)' }
            )
            .setFooter({ text: 'Acción registrada según políticas de Roles.json' })
            .setTimestamp();

        return interaction.reply({ embeds: [embedExito] });
    },

    async executePrefix(message, args, client) {
        const miembroEjecutor = message.member;

        if (!tienePermisoRol(miembroEjecutor, 'warn')) {
            return message.reply('⛔ No tienes permiso para usar este comando.');
        }

        if (!args[0]) return message.reply('ℹ️ Uso: `!warn <@usuario o ID> <razón>`');
        if (!args[1]) return message.reply('ℹ️ Debes especificar una razón. Uso: `!warn <@usuario o ID> <razón>`');

        const targetId = args[0].replace(/[<@!>]/g, '');
        let usuarioObjetivo;
        try {
            usuarioObjetivo = await client.users.fetch(targetId);
        } catch {
            return message.reply('❌ No se encontró ningún usuario con esa mención o ID.');
        }

        if (usuarioObjetivo.id === message.author.id) return message.reply('❌ No puedes advertirte a ti mismo.');
        if (usuarioObjetivo.id === client.user.id) return message.reply('❌ No puedes advertir al bot.');
        if (usuarioObjetivo.id === message.guild.ownerId) return message.reply('❌ No puedes advertir al dueño del servidor.');

        const razon = args.slice(1).join(' ');
        const miembroObjetivo = await message.guild.members.fetch(usuarioObjetivo.id).catch(() => null);

        if (miembroObjetivo) {
            if (
                message.guild.ownerId !== message.author.id &&
                miembroObjetivo.roles.highest.position >= miembroEjecutor.roles.highest.position
            ) {
                return message.reply('❌ No puedes advertir a alguien con rol igual o superior al tuyo.');
            }

            const esObjetivoImportante = esRolImportante(miembroObjetivo);
            const esEjecutorOwner = tienePermisoRol(miembroEjecutor, 'owner_commands');
            if (esObjetivoImportante && !esEjecutorOwner) {
                return message.reply('❌ Usuario con Rol Importante. Solo Owner puede advertirlo.');
            }
        }

        try {
            ModerationRepository.logAction({
                moderatorDiscordId: message.author.id,
                targetDiscordId: usuarioObjetivo.id,
                action: 'WARN',
                reason: razon
            });
        } catch (err) {
            console.error('[Warn] DB Error:', err.message);
        }

        let totalWarns = 0;
        try {
            const warns = ModerationRepository.getByTargetAndAction(usuarioObjetivo.id, 'WARN');
            totalWarns = warns.length;
        } catch (_) {}

        const embedExito = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⚠️ Usuario Advertido')
            .setDescription(`**${usuarioObjetivo.tag}** ha sido advertido.`)
            .addFields(
                { name: '🛡️ Moderador', value: message.author.tag, inline: true },
                { name: '📄 Razón', value: razon, inline: true },
                { name: '⚠️ Advertencias totales', value: `${totalWarns}`, inline: true }
            )
            .setFooter({ text: 'Acción registrada según políticas de Roles.json' })
            .setTimestamp();

        return message.reply({ embeds: [embedExito] });
    }
};
