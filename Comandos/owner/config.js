const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('config')
        .setDescription('Muestra la configuración actual del bot (sin datos sensibles).'),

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

        // Recopilar configuración (sin exponer tokens ni API keys)
        const prefijado = process.env.D_BOT_PREFIXED || 'False';
        const prefijo = process.env.D_BOT_PREFIX || '!';
        const globalCommands = process.env.D_UPLOAD_GLOBAL_COMMANDS || 'False';
        const guildId = process.env.D_BOT_GUILD_ID || 'No configurado';

        // IA
        const iaActiva = process.env.IA || 'False';
        const iaProvider = process.env.PROVIDER || 'No configurado';
        const iaModelo = process.env.AI_MODEL || 'No configurado';
        const iaTemperatura = process.env.AI_MODEL_TEMPERATURE || 'No configurado';
        const iaAgenticMode = process.env.AI_AGENTIC_MODE || 'False';
        const iaCanSearch = process.env.AI_CAN_SEARCH || 'False';

        // Agentic Mode
        const agenticProvider = process.env.AGENTIC_MODE_PROVIDER || 'No configurado';
        const agenticModel = process.env.AGENTIC_MODE_MODEL || 'No configurado';

        // Tickets
        const ticketCategoryId = process.env.D_CATEGORY_TIKETS_ID || 'No configurado';
        const ticketPrefix = process.env.D_CHANEL_TIKETS_PREFIX || 'No configurado';
        const ticketMaxActive = process.env.D_CHANEL_TIKETS_MAX_USER_ACTIVELY || 'No configurado';

        // Database
        const redisActivo = process.env.DATABASE_REDIS || 'False';

        // Web
        const webPort = process.env.WEB_PORT || 'No configurado';
        const webBaseUrl = process.env.WEB_BASE_URL || 'No configurado';

        // Verificación
        const recaptchaConfigurado = process.env.GOOGLE_RECAPTCHA_SITE_KEY ? '✅ Configurado' : '❌ No configurado';
        const turnstileConfigurado = process.env.CLOUDFLARE_TURNSTILE_SITE_KEY ? '✅ Configurado' : '❌ No configurado';

        const embedConfig = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('⚙️ Configuración del Bot')
            .setThumbnail(client.user.displayAvatarURL({ dynamic: true }))
            .addFields(
                {
                    name: '🤖 General',
                    value: [
                        `**Modo prefijo:** ${prefijado}`,
                        `**Prefijo:** \`${prefijo}\``,
                        `**Comandos globales:** ${globalCommands}`,
                        `**Guild ID:** \`${guildId}\``,
                        `**Comandos cargados:** ${client.comandos.size}`
                    ].join('\n')
                },
                {
                    name: '🧠 Inteligencia Artificial',
                    value: [
                        `**IA activa:** ${iaActiva}`,
                        `**Proveedor:** ${iaProvider}`,
                        `**Modelo:** ${iaModelo}`,
                        `**Temperatura:** ${iaTemperatura}`,
                        `**Modo agéntico:** ${iaAgenticMode}`,
                        `**Búsqueda web:** ${iaCanSearch}`
                    ].join('\n')
                },
                {
                    name: '🤖 Modo Agéntico',
                    value: [
                        `**Proveedor:** ${agenticProvider}`,
                        `**Modelo:** ${agenticModel}`
                    ].join('\n'),
                    inline: true
                },
                {
                    name: '🎫 Tickets',
                    value: [
                        `**Categoría ID:** \`${ticketCategoryId}\``,
                        `**Prefijo canal:** ${ticketPrefix}`,
                        `**Máx activos por usuario:** ${ticketMaxActive}`
                    ].join('\n'),
                    inline: true
                },
                {
                    name: '💾 Base de Datos',
                    value: `**Redis:** ${redisActivo}`,
                    inline: true
                },
                {
                    name: '🌐 Servidor Web',
                    value: [
                        `**Puerto:** ${webPort}`,
                        `**URL base:** ${webBaseUrl}`
                    ].join('\n'),
                    inline: true
                },
                {
                    name: '🔐 Verificación',
                    value: [
                        `**reCAPTCHA:** ${recaptchaConfigurado}`,
                        `**Turnstile:** ${turnstileConfigurado}`
                    ].join('\n'),
                    inline: true
                }
            )
            .setFooter({ text: 'Los tokens y API keys están ocultos por seguridad.' })
            .setTimestamp();

        return interaction.reply({ embeds: [embedConfig], flags: MessageFlags.Ephemeral });
    }
};
