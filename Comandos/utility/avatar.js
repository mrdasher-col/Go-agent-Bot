const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('avatar')
        .setDescription('Muestra el avatar de un usuario en tamaño completo.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario del que quieres ver el avatar')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const usuario = interaction.options.getUser('usuario') || interaction.user;

        const avatarPNG = usuario.displayAvatarURL({ extension: 'png', size: 4096 });
        const avatarJPG = usuario.displayAvatarURL({ extension: 'jpg', size: 4096 });
        const avatarWEBP = usuario.displayAvatarURL({ extension: 'webp', size: 4096 });

        const embedAvatar = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`🖼️ Avatar de ${usuario.username}`)
            .setImage(usuario.displayAvatarURL({ dynamic: true, size: 4096 }))
            .setFooter({ text: `Solicitado por ${interaction.user.tag}` })
            .setTimestamp();

        // Verificar si tiene avatar animado (GIF)
        let avatarGIF = null;
        if (usuario.avatar && usuario.avatar.startsWith('a_')) {
            avatarGIF = usuario.displayAvatarURL({ extension: 'gif', size: 4096 });
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('PNG')
                .setStyle(ButtonStyle.Link)
                .setURL(avatarPNG),
            new ButtonBuilder()
                .setLabel('JPG')
                .setStyle(ButtonStyle.Link)
                .setURL(avatarJPG),
            new ButtonBuilder()
                .setLabel('WEBP')
                .setStyle(ButtonStyle.Link)
                .setURL(avatarWEBP)
        );

        if (avatarGIF) {
            row.addComponents(
                new ButtonBuilder()
                    .setLabel('GIF')
                    .setStyle(ButtonStyle.Link)
                    .setURL(avatarGIF)
            );
        }

        // Verificar avatar del servidor si el miembro está en el guild
        const miembro = await interaction.guild.members.fetch(usuario.id).catch(() => null);

        if (miembro && miembro.avatar) {
            const serverAvatar = miembro.displayAvatarURL({ dynamic: true, size: 4096 });
            embedAvatar.addFields(
                { name: '🌐 Avatar Global', value: `[Ver enlace](${avatarPNG})`, inline: true },
                { name: '🏠 Avatar del Servidor', value: `[Ver enlace](${serverAvatar})`, inline: true }
            );
            embedAvatar.setImage(serverAvatar);
        }

        return interaction.reply({ embeds: [embedAvatar], components: [row] });
    },

    async executePrefix(message, args, client) {
        let usuario;

        if (args[0]) {
            const targetId = args[0].replace(/[<@!>]/g, '');
            try {
                usuario = await client.users.fetch(targetId);
            } catch {
                return message.reply('❌ No se encontró ningún usuario con esa mención o ID.');
            }
        } else {
            usuario = message.author;
        }

        const avatarURL = usuario.displayAvatarURL({ dynamic: true, size: 4096 });
        const avatarPNG = usuario.displayAvatarURL({ extension: 'png', size: 4096 });

        const embedAvatar = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`🖼️ Avatar de ${usuario.username}`)
            .setImage(avatarURL)
            .setDescription(`[Descargar PNG](${avatarPNG})`)
            .setTimestamp();

        return message.reply({ embeds: [embedAvatar] });
    }
};
