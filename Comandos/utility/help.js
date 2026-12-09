const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol } = require('../../utiles/gestorRoles');

const PERMISOS_COMANDOS = {
    // Existing
    help: { categoria: '👤 General', permiso: 'user_commands', rolesRequeridos: ['Verificado', 'Cualquiera'], usoSlash: '/help [comando]', descripcion: 'Muestra la lista de comandos disponibles.' },
    // Moderation
    ban: { categoria: '🛡️ Moderación', permiso: 'ban', rolesRequeridos: ['Admin', 'Co-Owner', 'Owner'], usoSlash: '/ban <usuario> [razon] [dias_mensajes]', descripcion: 'Banea a un usuario del servidor.' },
    unban: { categoria: '🛡️ Moderación', permiso: 'ban', rolesRequeridos: ['Admin', 'Co-Owner', 'Owner'], usoSlash: '/unban <id_usuario> [razon]', descripcion: 'Desbanea a un usuario por su ID.' },
    kick: { categoria: '🛡️ Moderación', permiso: 'kick', rolesRequeridos: ['Admin', 'Co-Owner', 'Owner', 'Helper'], usoSlash: '/kick <usuario> [razon]', descripcion: 'Expulsa a un usuario del servidor.' },
    timeout: { categoria: '🛡️ Moderación', permiso: 'moderation_commands', rolesRequeridos: ['Admin', 'Co-Owner', 'Owner', 'Moderador', 'Helper'], usoSlash: '/timeout <usuario> <duracion> [razon]', descripcion: 'Silencia temporalmente a un usuario.' },
    unverify: { categoria: '🛡️ Moderación', permiso: 'moderation_commands', rolesRequeridos: ['Admin', 'Co-Owner', 'Owner'], usoSlash: '/unverify <usuario>', descripcion: 'Elimina la verificación de un usuario.' },
    verificar: { categoria: '⚙️ Administración', permiso: 'owner_commands', rolesRequeridos: ['Admin', 'Co-Owner', 'Owner'], usoSlash: '/verificar [canal]', descripcion: 'Envía el panel de verificación.' },
    // Economy
    balance: { categoria: '💰 Economía', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/balance [@usuario]', descripcion: 'Muestra tu balance o el de otro usuario.' },
    daily: { categoria: '💰 Economía', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/daily', descripcion: 'Reclama tu recompensa diaria.' },
    weekly: { categoria: '💰 Economía', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/weekly', descripcion: 'Reclama tu recompensa semanal.' },
    work: { categoria: '💰 Economía', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/work', descripcion: 'Trabaja para ganar dinero.' },
    pay: { categoria: '💰 Economía', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/pay <usuario> <cantidad>', descripcion: 'Transfiere dinero a otro usuario.' },
    leaderboard: { categoria: '💰 Economía', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/leaderboard', descripcion: 'Muestra el ranking de economía.' },
    // AI
    ia: { categoria: '🧠 Inteligencia Artificial', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/ia <pregunta>', descripcion: 'Consulta a la IA en Modo Agéntico (Junta de IAs) con respuestas en tiempo real.' },
    // Music
    play: { categoria: '🎵 Música', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/play <url>', descripcion: 'Reproduce un video o playlist de YouTube en un canal de voz.' },
    join: { categoria: '🎵 Música', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/join', descripcion: 'Une el bot a tu canal de voz.' },
    pause: { categoria: '🎵 Música', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/pause', descripcion: 'Pausa la canción actual.' },
    unpause: { categoria: '🎵 Música', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/unpause', descripcion: 'Reanuda la canción pausada.' },
    stop: { categoria: '🎵 Música', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/stop', descripcion: 'Detiene la música y desconecta el bot del canal de voz.' },
    // Utility
    userinfo: { categoria: '👤 General', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/userinfo [@usuario]', descripcion: 'Muestra información de un usuario.' },
    serverinfo: { categoria: '👤 General', permiso: 'user_commands', rolesRequeridos: ['Cualquiera'], usoSlash: '/serverinfo', descripcion: 'Muestra información del servidor.' },
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Muestra la lista de comandos disponibles.')
        .addStringOption(option =>
            option.setName('comando')
                .setDescription('Nombre del comando para ver detalles')
                .setRequired(false)
        ),

    async execute(interaction, client) {
        const miembro = interaction.member;
        const comandoOpcion = interaction.options.getString('comando');

        if (comandoOpcion) {
            const cmdData = PERMISOS_COMANDOS[comandoOpcion.toLowerCase()];
            if (!cmdData) {
                return interaction.reply({ content: `❌ El comando \`${comandoOpcion}\` no existe o no está documentado.`, flags: MessageFlags.Ephemeral });
            }

            if (!tienePermisoRol(miembro, cmdData.permiso) && cmdData.permiso !== 'user_commands') {
                return interaction.reply({ content: '⛔ No tienes permiso para ver información de este comando.', flags: MessageFlags.Ephemeral });
            }

            const embedDetalle = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle(`Comando: ${comandoOpcion}`)
                .setDescription(cmdData.descripcion)
                .addFields(
                    { name: 'Categoría', value: cmdData.categoria, inline: true },
                    { name: 'Roles Requeridos', value: cmdData.rolesRequeridos.join(', '), inline: true },
                    { name: 'Uso Slash', value: `\`${cmdData.usoSlash}\``, inline: false }
                );

            return interaction.reply({ embeds: [embedDetalle] });
        }

        const comandosPorCategoria = {};
        for (const [cmdName, cmdInfo] of Object.entries(PERMISOS_COMANDOS)) {
            if (tienePermisoRol(miembro, cmdInfo.permiso) || cmdInfo.permiso === 'user_commands') {
                if (!comandosPorCategoria[cmdInfo.categoria]) comandosPorCategoria[cmdInfo.categoria] = [];
                comandosPorCategoria[cmdInfo.categoria].push(`**/${cmdName}** - ${cmdInfo.descripcion}`);
            }
        }

        const embedHelp = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('📚 Lista de Comandos')
            .setDescription('Aquí tienes los comandos a los que tienes acceso:');

        for (const [categoria, comandos] of Object.entries(comandosPorCategoria)) {
            if (comandos.length > 0) {
                embedHelp.addFields({ name: categoria, value: comandos.join('\n') });
            }
        }

        return interaction.reply({ embeds: [embedHelp] });
    }
};
