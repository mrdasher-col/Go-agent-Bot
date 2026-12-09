const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol, esRolImportante, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');
const ModerationRepository = require('../../src/database/repositories/ModerationRepository');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Expulsa a un usuario del servidor.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario que deseas expulsar')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('razon')
                .setDescription('Razón de la expulsión')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        if (!tienePermisoRol(miembroEjecutor, 'kick')) {
            const rolesPermitidos = obtenerRolesConPermiso('kick');
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Co-Owner, Owner, Helper';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(`No tienes permiso para ejecutar este comando.\n**Permiso requerido:** \`kick\`\n**Roles autorizados:** ${mensajeRoles}`);

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const usuarioObjetivo = interaction.options.getUser('usuario');
        const razon = interaction.options.getString('razon') || 'No especificada';

        if (usuarioObjetivo.id === interaction.user.id) {
            return interaction.reply({ content: '❌ No puedes expulsarte a ti mismo.', flags: MessageFlags.Ephemeral });
        }
        if (usuarioObjetivo.id === client.user.id) {
            return interaction.reply({ content: '❌ No puedes expulsar al bot.', flags: MessageFlags.Ephemeral });
        }
        if (usuarioObjetivo.id === interaction.guild.ownerId) {
            return interaction.reply({ content: '❌ No puedes expulsar al dueño del servidor.', flags: MessageFlags.Ephemeral });
        }

        const miembroObjetivo = await interaction.guild.members.fetch(usuarioObjetivo.id).catch(() => null);

        if (miembroObjetivo) {
            if (!miembroObjetivo.kickable) {
                return interaction.reply({ content: '❌ No tengo los permisos o jerarquía para expulsar a este miembro.', flags: MessageFlags.Ephemeral });
            }

            if (interaction.guild.ownerId !== interaction.user.id && miembroObjetivo.roles.highest.position >= miembroEjecutor.roles.highest.position) {
                return interaction.reply({ content: '❌ No puedes expulsar a un miembro con rol igual o superior al tuyo.', flags: MessageFlags.Ephemeral });
            }

            const esObjetivoImportante = esRolImportante(miembroObjetivo);
            const esEjecutorOwner = tienePermisoRol(miembroEjecutor, 'owner_commands');

            if (esObjetivoImportante && !esEjecutorOwner) {
                return interaction.reply({ content: '❌ Este usuario tiene un **Rol Importante**. Solo Owner puede expulsarlo.', flags: MessageFlags.Ephemeral });
            }
        } else {
            return interaction.reply({ content: '❌ El usuario no está en el servidor.', flags: MessageFlags.Ephemeral });
        }

        let dmEnviado = false;
        try {
            const embedDM = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle(`Has sido expulsado de ${interaction.guild.name}`)
                .addFields({ name: 'Razón', value: razon }, { name: 'Moderador', value: interaction.user.tag })
                .setTimestamp();
            await usuarioObjetivo.send({ embeds: [embedDM] });
            dmEnviado = true;
        } catch (_) { dmEnviado = false; }

        try {
            await miembroObjetivo.kick(`${razon} | Expulsado por: ${interaction.user.tag}`);

            try {
                ModerationRepository.logAction({
                    moderatorDiscordId: interaction.user.id,
                    targetDiscordId: usuarioObjetivo.id,
                    action: 'KICK',
                    reason: razon
                });
            } catch (err) { console.error('[Kick] DB Error:', err); }

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('👞 Usuario Expulsado Exitosamente')
                .setThumbnail(usuarioObjetivo.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '👤 Usuario', value: `${usuarioObjetivo.tag}`, inline: true },
                    { name: '🛡️ Moderador', value: `${interaction.user.tag}`, inline: true },
                    { name: '📄 Razón', value: razon },
                    { name: '📬 Notificación DM', value: dmEnviado ? 'Enviada' : 'No enviada' }
                )
                .setTimestamp();

            return interaction.reply({ embeds: [embedExito] });
        } catch (error) {
            return interaction.reply({ content: `❌ Error: ${error.message}`, flags: MessageFlags.Ephemeral });
        }
    },

    async executePrefix(message, args, client) {
        const miembroEjecutor = message.member;

        if (!tienePermisoRol(miembroEjecutor, 'kick')) {
            return message.reply('⛔ No tienes permiso para usar este comando.');
        }

        if (!args[0]) return message.reply('ℹ️ Uso: `!kick <@usuario o ID> [razón]`');

        const targetId = args[0].replace(/[<@!>]/g, '');
        let usuarioObjetivo;
        try { usuarioObjetivo = await client.users.fetch(targetId); }
        catch { return message.reply('❌ No se encontró ningún usuario con esa mención o ID.'); }

        if (usuarioObjetivo.id === message.author.id) return message.reply('❌ No puedes expulsarte a ti mismo.');
        if (usuarioObjetivo.id === client.user.id) return message.reply('❌ No puedes expulsar al bot.');
        if (usuarioObjetivo.id === message.guild.ownerId) return message.reply('❌ No puedes expulsar al dueño del servidor.');

        const razon = args.slice(1).join(' ') || 'No especificada';
        const miembroObjetivo = await message.guild.members.fetch(usuarioObjetivo.id).catch(() => null);

        if (!miembroObjetivo) return message.reply('❌ El usuario no está en el servidor.');

        if (!miembroObjetivo.kickable) return message.reply('❌ No tengo jerarquía suficiente en Discord para expulsarlo.');
        if (message.guild.ownerId !== message.author.id && miembroObjetivo.roles.highest.position >= miembroEjecutor.roles.highest.position) {
            return message.reply('❌ No puedes expulsar a alguien con rol igual o superior al tuyo.');
        }

        const esObjetivoImportante = esRolImportante(miembroObjetivo);
        const esEjecutorOwner = tienePermisoRol(miembroEjecutor, 'owner_commands');

        if (esObjetivoImportante && !esEjecutorOwner) return message.reply('❌ Usuario con Rol Importante. Solo Owner puede expulsarlo.');

        try {
            await miembroObjetivo.kick(`${razon} | Expulsado por: ${message.author.tag}`);
            
            try {
                ModerationRepository.logAction({
                    moderatorDiscordId: message.author.id,
                    targetDiscordId: usuarioObjetivo.id,
                    action: 'KICK',
                    reason: razon
                });
            } catch (err) {}

            const embedExito = new EmbedBuilder()
                .setColor('#2ECC71')
                .setTitle('👞 Usuario Expulsado')
                .setDescription(`**${usuarioObjetivo.tag}** expulsado correctamente.`)
                .addFields({ name: 'Moderador', value: message.author.tag, inline: true }, { name: 'Razón', value: razon, inline: true })
                .setTimestamp();
            return message.reply({ embeds: [embedExito] });
        } catch (error) {
            return message.reply(`❌ Error al expulsar: ${error.message}`);
        }
    }
};
