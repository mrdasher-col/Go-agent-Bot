const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Muestra la latencia del bot y la API de Discord.'),

    async execute(interaction, client) {
        const inicio = Date.now();

        const mensajeInicial = await interaction.reply({
            content: '🏓 Calculando ping...',
            fetchReply: true
        });

        const latenciaIda = mensajeInicial.createdTimestamp - interaction.createdTimestamp;
        const latenciaWebSocket = client.ws.ping;
        const latenciaTotal = Date.now() - inicio;

        // Determinar color basado en la latencia
        let color = '#2ECC71'; // Verde: bueno
        if (latenciaWebSocket > 200) color = '#FFA500'; // Naranja: medio
        if (latenciaWebSocket > 500) color = '#ED4245'; // Rojo: alto

        // Emoji de estado
        let estado;
        if (latenciaWebSocket < 100) estado = '🟢 Excelente';
        else if (latenciaWebSocket < 200) estado = '🟡 Buena';
        else if (latenciaWebSocket < 500) estado = '🟠 Regular';
        else estado = '🔴 Alta';

        const embedPing = new EmbedBuilder()
            .setColor(color)
            .setTitle('🏓 Pong!')
            .addFields(
                { name: '📡 WebSocket', value: `\`${latenciaWebSocket}ms\``, inline: true },
                { name: '⏱️ Ida y vuelta', value: `\`${latenciaIda}ms\``, inline: true },
                { name: '📊 Latencia total', value: `\`${latenciaTotal}ms\``, inline: true },
                { name: '📶 Estado', value: estado, inline: true }
            )
            .setFooter({ text: `Solicitado por ${interaction.user.tag}` })
            .setTimestamp();

        return interaction.editReply({ content: null, embeds: [embedPing] });
    },

    async executePrefix(message, args, client) {
        const inicio = Date.now();
        const respuesta = await message.reply('🏓 Calculando ping...');
        const latenciaIda = respuesta.createdTimestamp - message.createdTimestamp;
        const latenciaWebSocket = client.ws.ping;

        let color = '#2ECC71';
        if (latenciaWebSocket > 200) color = '#FFA500';
        if (latenciaWebSocket > 500) color = '#ED4245';

        const embedPing = new EmbedBuilder()
            .setColor(color)
            .setTitle('🏓 Pong!')
            .addFields(
                { name: '📡 WebSocket', value: `\`${latenciaWebSocket}ms\``, inline: true },
                { name: '⏱️ Ida y vuelta', value: `\`${latenciaIda}ms\``, inline: true }
            )
            .setTimestamp();

        return respuesta.edit({ content: null, embeds: [embedPing] });
    }
};
