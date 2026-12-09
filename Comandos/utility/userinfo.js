const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('userinfo')
        .setDescription('Muestra información de un usuario.')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('El usuario del que quieres ver información')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const usuario = interaction.options.getUser('usuario') || interaction.user;
        const miembro = await interaction.guild.members.fetch(usuario.id).catch(() => null);
        
        let rolesTop10 = 'Ninguno';
        let esBooster = 'No';
        
        if (miembro) {
            const rolesArr = miembro.roles.cache
                .filter(r => r.id !== interaction.guild.id)
                .sort((a, b) => b.position - a.position)
                .map(r => r.toString());
            rolesTop10 = rolesArr.slice(0, 10).join(', ') || 'Ninguno';
            if (rolesArr.length > 10) rolesTop10 += ` ...y ${rolesArr.length - 10} más`;
            
            esBooster = miembro.premiumSince ? 'Sí' : 'No';
        }

        const embedInfo = new EmbedBuilder()
            .setColor(miembro ? miembro.displayHexColor : '#5865F2')
            .setThumbnail(usuario.displayAvatarURL({ dynamic: true, size: 512 }))
            .setTitle(`Información de ${usuario.username}`)
            .addFields(
                { name: 'ID', value: `\`${usuario.id}\``, inline: true },
                { name: 'Nombre de usuario', value: usuario.tag, inline: true },
                { name: 'Fecha de creación', value: `<t:${Math.floor(usuario.createdTimestamp / 1000)}:R>`, inline: true }
            );

        if (miembro) {
            embedInfo.addFields(
                { name: 'Fecha de ingreso', value: `<t:${Math.floor(miembro.joinedTimestamp / 1000)}:R>`, inline: true },
                { name: '¿Es booster?', value: esBooster, inline: true },
                { name: 'Roles', value: rolesTop10, inline: false }
            );
        }

        return interaction.reply({ embeds: [embedInfo] });
    }
};
