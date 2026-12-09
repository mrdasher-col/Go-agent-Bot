const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');
const path = require('node:path');
const fs = require('node:fs');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reload')
        .setDescription('Recarga un comando específico o todos los comandos.')
        .addStringOption(option =>
            option.setName('comando')
                .setDescription('Nombre del comando a recargar (vacío para recargar todos)')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembroEjecutor = interaction.member;

        // Solo Owner / Co-Owner
        if (!tienePermisoRol(miembroEjecutor, 'owner_commands')) {
            const rolesPermitidos = obtenerRolesConPermiso('owner_commands');
            const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Owner, Co-Owner';

            const embedSinPermiso = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⛔ Permiso Denegado')
                .setDescription(
                    `No tienes permiso para ejecutar este comando.\n` +
                    `**Permiso requerido:** \`owner_commands\`\n` +
                    `**Roles autorizados:** ${mensajeRoles}`
                )
                .setFooter({ text: 'Sistema de Seguridad de Roles' });

            return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
        }

        const nombreComando = interaction.options.getString('comando');

        if (nombreComando) {
            // Recargar un comando específico
            const comando = client.comandos.get(nombreComando.toLowerCase());

            if (!comando) {
                return interaction.reply({
                    content: `❌ No se encontró el comando \`${nombreComando}\`.`,
                    flags: MessageFlags.Ephemeral
                });
            }

            // Buscar el archivo del comando en las carpetas
            const comandosDir = path.join(__dirname, '..');
            const archivoEncontrado = buscarArchivoComando(comandosDir, nombreComando.toLowerCase());

            if (!archivoEncontrado) {
                return interaction.reply({
                    content: `❌ No se encontró el archivo del comando \`${nombreComando}\`.`,
                    flags: MessageFlags.Ephemeral
                });
            }

            try {
                delete require.cache[require.resolve(archivoEncontrado)];
                const comandoRecargado = require(archivoEncontrado);
                client.comandos.set(comandoRecargado.data.name, comandoRecargado);

                const embedExito = new EmbedBuilder()
                    .setColor('#2ECC71')
                    .setTitle('🔄 Comando Recargado')
                    .setDescription(`El comando \`${comandoRecargado.data.name}\` fue recargado exitosamente.`)
                    .setTimestamp();

                return interaction.reply({ embeds: [embedExito], flags: MessageFlags.Ephemeral });
            } catch (error) {
                console.error(`[Reload] Error al recargar ${nombreComando}:`, error);
                return interaction.reply({
                    content: `❌ Error al recargar \`${nombreComando}\`: ${error.message}`,
                    flags: MessageFlags.Ephemeral
                });
            }
        } else {
            // Recargar todos los comandos
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });

            let recargados = 0;
            let errores = 0;
            const comandosDir = path.join(__dirname, '..');

            function recargarDirectorio(directorio) {
                if (!fs.existsSync(directorio)) return;

                const elementos = fs.readdirSync(directorio, { withFileTypes: true });

                for (const elemento of elementos) {
                    const rutaCompleta = path.join(directorio, elemento.name);

                    if (elemento.isDirectory()) {
                        recargarDirectorio(rutaCompleta);
                    } else if (elemento.isFile() && elemento.name.endsWith('.js')) {
                        try {
                            delete require.cache[require.resolve(rutaCompleta)];
                            const cmd = require(rutaCompleta);

                            if (cmd?.data?.name && typeof cmd.execute === 'function') {
                                client.comandos.set(cmd.data.name, cmd);
                                recargados++;
                            }
                        } catch (err) {
                            console.error(`[Reload] Error en ${elemento.name}:`, err.message);
                            errores++;
                        }
                    }
                }
            }

            recargarDirectorio(comandosDir);

            const embedExito = new EmbedBuilder()
                .setColor(errores > 0 ? '#FFA500' : '#2ECC71')
                .setTitle('🔄 Comandos Recargados')
                .addFields(
                    { name: '✅ Recargados', value: `${recargados}`, inline: true },
                    { name: '❌ Errores', value: `${errores}`, inline: true }
                )
                .setTimestamp();

            return interaction.editReply({ embeds: [embedExito] });
        }
    }
};

/**
 * Busca recursivamente el archivo de un comando por su nombre
 */
function buscarArchivoComando(directorio, nombreComando) {
    if (!fs.existsSync(directorio)) return null;

    const elementos = fs.readdirSync(directorio, { withFileTypes: true });

    for (const elemento of elementos) {
        const rutaCompleta = path.join(directorio, elemento.name);

        if (elemento.isDirectory()) {
            const resultado = buscarArchivoComando(rutaCompleta, nombreComando);
            if (resultado) return resultado;
        } else if (elemento.isFile() && elemento.name.endsWith('.js')) {
            try {
                const cmd = require(rutaCompleta);
                if (cmd?.data?.name === nombreComando) {
                    return rutaCompleta;
                }
            } catch (_) {}
        }
    }

    return null;
}
