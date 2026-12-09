const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');
const {
    tienePermisoRol,
    esRolImportante,
    obtenerRolesConPermiso
} = require('../../utiles/gestorRoles');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Banea a un usuario del servidor según los permisos de Roles.json.')
        .addUserOption((option) =>
            option
                .setName('usuario')
                .setDescription('El usuario o miembro que deseas banear')
                .setRequired(true)
        )
        .addStringOption((option) =>
            option
                .setName('razon')
                .setDescription('Motivo por el cual se sanciona al usuario')
                .setRequired(false)
        )
        .addIntegerOption((option) =>
            option
                .setName('dias_mensajes')
                .setDescription('Días de mensajes a borrar del usuario (0 a 7)')
                .setMinValue(0)
                .setMaxValue(7)
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        // 1. Validar permiso según Roles.json
        if (!tienePermisoRol(miembroEjecutor, 'ban')) {
            const rolesPermitidos = obtenerRolesConPermiso('ban');
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Co-Owner, Owner';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(
                    `No tienes permiso para ejecutar este comando según la configuración de roles (\`Roles.json\`).\n` +
                    `**Permiso requerido:** \`ban\`\n` +
                    `**Roles autorizados:** ${mensajeRoles}`
                )
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return await interaction.reply({
                embeds: [embedSinPermiso],
                flags: MessageFlags.Ephemeral
            });
        }

        const usuarioObjetivo = interaction.options.getUser('usuario');
        const razon = interaction.options.getString('razon') || 'No especificada';
        const diasMensajes = interaction.options.getInteger('dias_mensajes') ?? 0;
        const segundosBorrado = diasMensajes * 86400;

        // 2. Validaciones básicas del objetivo
        if (usuarioObjetivo.id === interaction.user.id) {
            return await interaction.reply({
                content: '❌ No puedes banearte a ti mismo.',
                flags: MessageFlags.Ephemeral
            });
        }

        if (usuarioObjetivo.id === client.user.id) {
            return await interaction.reply({
                content: '❌ No puedes usar el bot para banear al propio bot.',
                flags: MessageFlags.Ephemeral
            });
        }

        if (usuarioObjetivo.id === interaction.guild.ownerId) {
            return await interaction.reply({
                content: '❌ No puedes banear al dueño del servidor.',
                flags: MessageFlags.Ephemeral
            });
        }

        const miembroObjetivo = await interaction.guild.members.fetch(usuarioObjetivo.id).catch(() => null);

        // 3. Validaciones de jerarquía y roles importantes
        if (miembroObjetivo) {
            // Verificar si el bot puede banear al objetivo
            if (!miembroObjetivo.bannable) {
                return await interaction.reply({
                    content: '❌ No tengo los permisos o la jerarquía de roles suficiente en Discord para banear a este miembro.',
                    flags: MessageFlags.Ephemeral
                });
            }

            // Verificar jerarquía de rol frente al ejecutor (a menos que el ejecutor sea el dueño del servidor)
            if (
                interaction.guild.ownerId !== interaction.user.id &&
                miembroObjetivo.roles.highest.position >= miembroEjecutor.roles.highest.position
            ) {
                return await interaction.reply({
                    content: '❌ No puedes banear a un miembro con un rol igual o superior al tuyo.',
                    flags: MessageFlags.Ephemeral
                });
            }

            // Protección de Roles.json: Si el objetivo tiene important_role = true
            const esObjetivoImportante = esRolImportante(miembroObjetivo);
            const esEjecutorOwner = tienePermisoRol(miembroEjecutor, 'owner_commands');

            if (esObjetivoImportante && !esEjecutorOwner) {
                return await interaction.reply({
                    content: '❌ Este usuario tiene asignado un **Rol Importante** en `Roles.json`. Solo miembros con permisos de `Owner` pueden sancionarlo.',
                    flags: MessageFlags.Ephemeral
                });
            }
        }

        // 4. Notificar al usuario por mensaje directo (si está disponible)
        let dmEnviado = false;
        try {
            const embedDM = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle(`Has sido baneado de ${interaction.guild.name}`)
                .addFields(
                    { name: 'Razón', value: razon },
                    { name: 'Moderador', value: interaction.user.tag }
                )
                .setTimestamp();
            await usuarioObjetivo.send({ embeds: [embedDM] });
            dmEnviado = true;
        } catch (_) {
            dmEnviado = false;
        }

        // 5. Aplicar la sanción de ban
        try {
            await interaction.guild.members.ban(usuarioObjetivo.id, {
                reason: `${razon} | Sancionado por: ${interaction.user.tag} (${interaction.user.id})`,
                deleteMessageSeconds: segundosBorrado
            });
            
            try {
                ModerationRepository.logAction({
                    moderatorDiscordId: interaction.user.id,
                    targetDiscordId: usuarioObjetivo.id,
                    action: 'BAN',
                    reason: razon
                });
            } catch (logErr) {
                console.error('[Ban] Error logging to database:', logErr.message);
            }

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('🔨 Usuario Baneado Exitosamente')
                .setThumbnail(usuarioObjetivo.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '👤 Usuario', value: `${usuarioObjetivo.tag} (\`${usuarioObjetivo.id}\`)`, inline: true },
                    { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true },
                    { name: '🗑️ Mensajes borrados', value: `${diasMensajes} día(s)`, inline: true },
                    { name: '📄 Razón', value: razon },
                    { name: '📬 Notificación DM', value: dmEnviado ? 'Enviada al usuario' : 'No enviada (DMs cerrados o bloqueados)' }
                )
                .setFooter({ text: 'Acción registrada según políticas de Roles.json' })
                .setTimestamp();

            return await interaction.reply({ embeds: [embedExito] });
        } catch (error) {
            console.error('[Comando Ban] Error al banear:', error);
            return await interaction.reply({
                content: `❌ Ocurrió un error al intentar banear al usuario: ${error.message}`,
                flags: MessageFlags.Ephemeral
            });
        }
    },

    /**
     * Soporte para ejecución con prefijo (ej: !ban @usuario [razón])
     */
    async executePrefix(message, args, client) {
        const miembroEjecutor = message.member;

        // 1. Validar permisos según Roles.json
        if (!tienePermisoRol(miembroEjecutor, 'ban')) {
            const rolesPermitidos = obtenerRolesConPermiso('ban');
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Co-Owner, Owner';
            return message.reply(`⛔ No tienes permiso para usar este comando según \`Roles.json\` (Permiso requerido: \`ban\`, Roles: ${mensajeRoles}).`);
        }

        if (!args[0]) {
            return message.reply('ℹ️ Uso correcto: `!ban <@usuario o ID> [razón]`');
        }

        // Buscar usuario por mención o ID
        const targetId = args[0].replace(/[<@!>]/g, '');
        let usuarioObjetivo;

        try {
            usuarioObjetivo = await client.users.fetch(targetId);
        } catch {
            return message.reply('❌ No se encontró ningún usuario con esa mención o ID.');
        }

        if (usuarioObjetivo.id === message.author.id) {
            return message.reply('❌ No puedes banearte a ti mismo.');
        }

        if (usuarioObjetivo.id === client.user.id) {
            return message.reply('❌ No puedes banear al bot.');
        }

        if (usuarioObjetivo.id === message.guild.ownerId) {
            return message.reply('❌ No puedes banear al dueño del servidor.');
        }

        const razon = args.slice(1).join(' ') || 'No especificada';
        const miembroObjetivo = await message.guild.members.fetch(usuarioObjetivo.id).catch(() => null);

        if (miembroObjetivo) {
            if (!miembroObjetivo.bannable) {
                return message.reply('❌ No tengo la jerarquía suficiente en Discord para banear a este usuario.');
            }

            if (
                message.guild.ownerId !== message.author.id &&
                miembroObjetivo.roles.highest.position >= miembroEjecutor.roles.highest.position
            ) {
                return message.reply('❌ No puedes banear a un miembro con un rol igual o superior al tuyo.');
            }

            const esObjetivoImportante = esRolImportante(miembroObjetivo);
            const esEjecutorOwner = tienePermisoRol(miembroEjecutor, 'owner_commands');

            if (esObjetivoImportante && !esEjecutorOwner) {
                return message.reply('❌ Este usuario tiene asignado un **Rol Importante** en `Roles.json`. Solo `Owner` puede banearlo.');
            }
        }

        try {
            await message.guild.members.ban(usuarioObjetivo.id, {
                reason: `${razon} | Sancionado por: ${message.author.tag} (${message.author.id})`
            });
            
            try {
                ModerationRepository.logAction({
                    moderatorDiscordId: message.author.id,
                    targetDiscordId: usuarioObjetivo.id,
                    action: 'BAN',
                    reason: razon
                });
            } catch (logErr) {
                console.error('[Ban] Error logging to database:', logErr.message);
            }

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('🔨 Usuario Baneado')
                .setDescription(`El usuario **${usuarioObjetivo.tag}** (\`${usuarioObjetivo.id}\`) fue baneado correctamente.`)
                .addFields(
                    { name: '🛡️ Moderador', value: message.author.tag, inline: true },
                    { name: '📄 Razón', value: razon, inline: true }
                )
                .setFooter({ text: 'Acción registrada según políticas de Roles.json' })
                .setTimestamp();

            return message.reply({ embeds: [embedExito] });
        } catch (error) {
            console.error('[Comando Ban Prefijo] Error:', error);
            return message.reply(`❌ Error al banear: ${error.message}`);
        }
    }
};
