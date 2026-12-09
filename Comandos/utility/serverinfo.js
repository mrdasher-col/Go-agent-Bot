const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('serverinfo')
        .setDescription('Muestra información del servidor.'),

    async execute(interaction, client) {
        const guild = interaction.guild;
        const owner = await guild.fetchOwner();
        
        const channelsCount = guild.channels.cache.size;
        const rolesCount = guild.roles.cache.size;

        const embedInfo = new EmbedBuilder()
            .setColor('#5865F2')
            .setThumbnail(guild.iconURL({ dynamic: true, size: 512 }))
            .setTitle(`Información de ${guild.name}`)
            .addFields(
                { name: 'Nombre', value: guild.name, inline: true },
                { name: 'ID', value: `\`${guild.id}\``, inline: true },
                { name: 'Propietario', value: `${owner.user.tag}`, inline: true },
                { name: 'Miembros', value: `${guild.memberCount}`, inline: true },
                { name: 'Canales', value: `${channelsCount}`, inline: true },
                { name: 'Roles', value: `${rolesCount}`, inline: true },
                { name: 'Nivel de boost', value: `${guild.premiumTier}`, inline: true },
                { name: 'Fecha de creación', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true }
            )
            .setTimestamp();

        return interaction.reply({ embeds: [embedInfo] });
    }
};
