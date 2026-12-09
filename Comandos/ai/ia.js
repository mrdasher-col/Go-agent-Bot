const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const AIService = require('../../src/services/AIService');

const EMOJI_CARGA = '<a:3_dots_loanding:1554997325984825384>';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ia')
        .setDescription('Consulta a la Inteligencia Artificial (Modo Agéntico y Streaming).')
        .addStringOption(option =>
            option.setName('pregunta')
                .setDescription('La pregunta, problema o acertijo que deseas que la IA responda.')
                .setRequired(true)
                .setMaxLength(2000)
        ),

    async execute(interaction, client) {
        // Verificar si la IA está activada en .env
        const iaActivada = String(process.env.IA).toLowerCase() === 'true';
        if (!iaActivada) {
            return interaction.reply({
                content: '❌ Las funciones de Inteligencia Artificial están desactivadas en el archivo `.env`.',
                flags: MessageFlags.Ephemeral
            });
        }

        const pregunta = interaction.options.getString('pregunta', true).trim();
        if (!pregunta) {
            return interaction.reply({
                content: '❌ Escribe una pregunta que no esté vacía.',
                flags: MessageFlags.Ephemeral
            });
        }

        try {
            await interaction.deferReply();

            let ultimoEdit = 0;
            const INTERVALO_EDICION_MS = 1500; // Respetar rate limits de Discord (1.5 segundos entre updates)
            let editTimer = null;
            let textoPendiente = '';
            let colaEdiciones = Promise.resolve();

            const editarRespuesta = (content) => {
                colaEdiciones = colaEdiciones
                    .catch(() => {})
                    .then(() => interaction.editReply({ content }));
                return colaEdiciones;
            };

            const dividirRespuesta = (texto) => {
                if (texto.length <= 2000) return [texto];

                const partes = [];
                let resto = texto;
                while (resto.length > 0) {
                    if (resto.length <= 2000) {
                        partes.push(resto);
                        break;
                    }

                    let corte = resto.lastIndexOf('\n', 2000);
                    if (corte < 1000) corte = resto.lastIndexOf(' ', 2000);
                    if (corte < 1000) corte = 2000;

                    partes.push(resto.slice(0, corte).trimEnd());
                    resto = resto.slice(corte).trimStart();
                }
                return partes;
            };

            // Función para actualizar el mensaje en Discord
            const actualizarMensaje = async (texto, esFinal) => {
                if (esFinal) {
                    if (editTimer) clearTimeout(editTimer);

                    const respuesta = texto.trim() || 'La IA no generó una respuesta.';
                    const partes = dividirRespuesta(respuesta);
                    if (partes.length > 1) {
                        await editarRespuesta(partes[0]);

                        for (let i = 1; i < partes.length; i++) {
                            await interaction.followUp({ content: partes[i] }).catch((error) => {
                                console.error('[IA Command] Error al enviar continuación:', error.message);
                            });
                        }
                    } else {
                        await editarRespuesta(respuesta);
                    }
                    return;
                }

                if (!texto || texto.trim().length === 0) return;
                textoPendiente = texto;

                const textoConEmoji = `${texto}\n\n${EMOJI_CARGA}`;
                let textoPrevisualizacion = textoConEmoji;
                if (textoConEmoji.length > 1990) {
                    const limite = 1990 - EMOJI_CARGA.length - 10;
                    textoPrevisualizacion = `${texto.substring(0, limite)}...\n\n${EMOJI_CARGA}`;
                }

                const ahora = Date.now();
                const tiempoTranscurrido = ahora - ultimoEdit;

                if (tiempoTranscurrido >= INTERVALO_EDICION_MS) {
                    ultimoEdit = ahora;
                    await editarRespuesta(textoPrevisualizacion);
                } else if (!editTimer) {
                    editTimer = setTimeout(async () => {
                        editTimer = null;
                        ultimoEdit = Date.now();
                        const textoActualizado = `${textoPendiente}\n\n${EMOJI_CARGA}`;
                        const limite = 1990 - EMOJI_CARGA.length - 10;
                        const vista = textoActualizado.length > 1990
                            ? `${textoPendiente.substring(0, limite)}...\n\n${EMOJI_CARGA}`
                            : textoActualizado;
                        try {
                            await editarRespuesta(vista);
                        } catch (error) {
                            console.error('[IA Command] Error al actualizar respuesta streaming:', error.message);
                        }
                    }, INTERVALO_EDICION_MS - tiempoTranscurrido);
                }
            };

            // Primera actualización con estado inicial y emoji de carga
            await interaction.editReply({
                content: `🧠 **Iniciando consulta a la IA...**\n\n${EMOJI_CARGA}`
            });

            // Iniciar streaming con AIService
            await AIService.consultarStream(pregunta, actualizarMensaje);

        } catch (error) {
            console.error('[IA Command] Error:', error);
            const errorMsg = `❌ Ocurrió un error al procesar tu solicitud con la IA: \`${error.message}\``;
            
            if (interaction.deferred) {
                await interaction.editReply({ content: errorMsg }).catch(() => {});
            } else {
                await interaction.reply({ content: errorMsg, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        }
    }
};
