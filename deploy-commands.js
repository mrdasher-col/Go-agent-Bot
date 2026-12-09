require('dotenv').config();
const { REST, Routes } = require('discord.js');
const { obtenerComandosJSON } = require('./utiles/sincronizadorComandos');

const comandos = obtenerComandosJSON();

async function desplegar() {
    try {
        console.log(`[Deploy] Iniciando registro de ${comandos.length} comando(s)...`);

        const token = process.env.D_BOT_TOKEN;
        const clientId = process.env.D_BOT_CLIENT_ID;
        const guildId = process.env.D_BOT_GUILD_ID;
        const esGlobal = String(process.env.D_UPLOAD_GLOBAL_COMMANDS).toLowerCase() === 'true';

        if (!token || !clientId) {
            throw new Error('Falta D_BOT_TOKEN o D_BOT_CLIENT_ID en el entorno.');
        }

        const rest = new REST({ version: '10' }).setToken(token);

        if (esGlobal || !guildId) {
            console.log('[Deploy] Registrando comandos de forma GLOBAL...');
            await rest.put(
                Routes.applicationCommands(clientId),
                { body: comandos }
            );
            console.log('[Deploy] ¡Comandos globales registrados con éxito!');
        } else {
            console.log(`[Deploy] Registrando comandos en el servidor (${guildId})...`);
            await rest.put(
                Routes.applicationGuildCommands(clientId, guildId),
                { body: comandos }
            );
            console.log('[Deploy] ¡Comandos de servidor registrados con éxito!');
        }
    } catch (error) {
        console.error('[Deploy] Error al registrar comandos:', error);
        process.exitCode = 1;
    }
}

desplegar();
