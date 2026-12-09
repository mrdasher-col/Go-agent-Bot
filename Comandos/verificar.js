const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

/**
 * Carga y sanea el archivo etc/verificacion.json para evitar errores en la API de Discord
 */
function cargarMensajeVerificacion() {
    const ruta = path.join(__dirname, '..', 'etc', 'verificacion.json');
    const contenido = fs.readFileSync(ruta, 'utf8');
    const datos = JSON.parse(contenido);

    // Saneamiento: Discord rechaza embeds con image.url vacío ("")
    if (Array.isArray(datos.embeds)) {
        datos.embeds = datos.embeds.map((emb) => {
            const copia = { ...emb };
            if (copia.image && (!copia.image.url || copia.image.url.trim() === '')) {
                delete copia.image;
            }
            return copia;
        });
    }

    return datos;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('verificar')
        .setDescription('Envía el panel de verificación con menú al canal especificado o actual.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption((option) =>
            option
                .setName('canal')
                .setDescription('Canal donde se enviará el panel de verificación (opcional)')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const canal = interaction.options.getChannel('canal') || interaction.channel;

        try {
            const payload = cargarMensajeVerificacion();
            await canal.send({
                embeds: payload.embeds,
                components: payload.components
            });

            return await interaction.reply({
                content: `✅ Panel de verificación enviado correctamente en ${canal}.`,
                flags: MessageFlags.Ephemeral
            });
        } catch (error) {
            console.error('[Comando Verificar] Error al enviar panel:', error);
            return await interaction.reply({
                content: `❌ Error al enviar el panel de verificación: ${error.message}`,
                flags: MessageFlags.Ephemeral
            });
        }
    },

    /**
     * Soporte para ejecución con prefijo (ej: !verificar)
     */
    async executePrefix(message, args, client) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply('❌ No tienes permisos para usar este comando.');
        }

        try {
            const payload = cargarMensajeVerificacion();
            await message.channel.send({
                embeds: payload.embeds,
                components: payload.components
            });

            return message.reply('✅ Panel de verificación enviado con éxito.');
        } catch (error) {
            console.error('[Comando Verificar Prefijo] Error:', error);
            return message.reply(`❌ Error al enviar el panel de verificación: ${error.message}`);
        }
    }
};
