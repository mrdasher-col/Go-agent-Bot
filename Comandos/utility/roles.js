const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roles')
        .setDescription('Muestra todos los roles del servidor con la cantidad de miembros.'),

    async execute(interaction, client) {
        const roles = interaction.guild.roles.cache
            .filter(r => r.id !== interaction.guild.id) // Excluir @everyone
            .sort((a, b) => b.position - a.position);

        if (roles.size === 0) {
            return interaction.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor('#5865F2')
                        .setTitle('📋 Roles del Servidor')
                        .setDescription('Este servidor no tiene roles configurados.')
                ]
            });
        }

        // Construir lista de roles
        const listaRoles = roles.map(r => {
            const miembros = r.members.size;
            return `${r.toString()} — **${miembros}** miembro${miembros !== 1 ? 's' : ''}`;
        });

        // Si la lista es muy larga, dividir en chunks de ~1024 chars para fields
        const LIMITE_CHARS = 1024;
        const campos = [];
        let textoActual = '';

        for (const linea of listaRoles) {
            if ((textoActual + linea + '\n').length > LIMITE_CHARS) {
                campos.push(textoActual);
                textoActual = '';
            }
            textoActual += linea + '\n';
        }
        if (textoActual) campos.push(textoActual);

        const embedRoles = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`📋 Roles de ${interaction.guild.name}`)
            .setDescription(`Total de roles: **${roles.size}**`)
            .setFooter({ text: `Solicitado por ${interaction.user.tag}` })
            .setTimestamp();

        for (let i = 0; i < Math.min(campos.length, 25); i++) {
            embedRoles.addFields({
                name: i === 0 ? 'Roles' : '\u200b',
                value: campos[i]
            });
        }

        return interaction.reply({ embeds: [embedRoles] });
    }
};
