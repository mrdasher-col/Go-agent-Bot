const readline = require('node:readline');
const { estaEnMantenimiento, establecerMantenimiento } = require('./estado');

// Códigos ANSI para colores y estilos en la terminal
const C = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    bgBlue: '\x1b[44m'
};

/**
 * Muestra el banner o menú de opciones de la consola
 */
function mostrarMenu() {
    const estado = estaEnMantenimiento()
        ? `${C.yellow}${C.bold}[ MANTENIMIENTO ACTIVO ]${C.reset}`
        : `${C.green}${C.bold}[ MODO NORMAL ]${C.reset}`;

    console.log(`\n${C.cyan}${C.bold}┌──────────────────────────────────────────────┐${C.reset}`);
    console.log(`${C.cyan}${C.bold}│             PANEL DE CONTROL BOT             │${C.reset}`);
    console.log(`${C.cyan}${C.bold}├──────────────────────────────────────────────┤${C.reset}`);
    console.log(`│ Estado actual: ${estado.padEnd(41)} │`);
    console.log(`${C.cyan}${C.bold}├──────────────────────────────────────────────┤${C.reset}`);
    console.log(`│  ${C.white}${C.bold}[1]${C.reset} Modo Mantenimiento (Pausar interacciones) │`);
    console.log(`│  ${C.white}${C.bold}[2]${C.reset} Modo Normal (Reanudar servicio)          │`);
    console.log(`│  ${C.white}${C.bold}[3]${C.reset} Estado del Bot (Servidores, ping, RAM)   │`);
    console.log(`│  ${C.white}${C.bold}[4]${C.reset} Lista de Comandos Cargados               │`);
    console.log(`│  ${C.white}${C.bold}[c]${C.reset} Limpiar Pantalla                         │`);
    console.log(`│  ${C.white}${C.bold}[0]${C.reset} ${C.red}Apagar Bot y Servidores${C.reset}                  │`);
    console.log(`${C.cyan}${C.bold}└──────────────────────────────────────────────┘${C.reset}\n`);
}

/**
 * Muestra información de estado del bot
 * @param {import('discord.js').Client} client 
 */
function mostrarEstado(client) {
    console.log(`\n${C.magenta}${C.bold}=== Estadísticas del Sistema y Bot ===${C.reset}`);
    if (client && client.user) {
        console.log(`• ${C.bold}Tag:${C.reset} ${client.user.tag} (${client.user.id})`);
        console.log(`• ${C.bold}Ping Discord:${C.reset} ${Math.round(client.ws.ping)} ms`);
        console.log(`• ${C.bold}Servidores:${C.reset} ${client.guilds.cache.size}`);
        console.log(`• ${C.bold}Usuarios en caché:${C.reset} ${client.users.cache.size}`);
        console.log(`• ${C.bold}Comandos cargados:${C.reset} ${client.comandos?.size || 0}`);
    } else {
        console.log(`• ${C.yellow}Bot aún no conectado o en proceso de conexión.${C.reset}`);
    }

    const memoria = process.memoryUsage();
    console.log(`• ${C.bold}RAM en uso (RSS):${C.reset} ${(memoria.rss / 1024 / 1024).toFixed(2)} MB`);
    console.log(`• ${C.bold}RAM Heap:${C.reset} ${(memoria.heapUsed / 1024 / 1024).toFixed(2)} MB / ${(memoria.heapTotal / 1024 / 1024).toFixed(2)} MB`);
    console.log(`• ${C.bold}Node.js:${C.reset} ${process.version}`);
    console.log(`• ${C.bold}Mantenimiento:${C.reset} ${estaEnMantenimiento() ? `${C.yellow}Sí${C.reset}` : `${C.green}No${C.reset}`}`);
    console.log(`${C.magenta}=======================================${C.reset}\n`);
}

/**
 * Muestra los comandos registrados en el bot
 * @param {import('discord.js').Client} client 
 */
function listarComandos(client) {
    if (!client || !client.comandos || client.comandos.size === 0) {
        console.log(`\n${C.yellow}No hay comandos registrados actualmente.${C.reset}\n`);
        return;
    }

    console.log(`\n${C.blue}${C.bold}=== Comandos Disponibles (${client.comandos.size}) ===${C.reset}`);
    for (const [nombre, cmd] of client.comandos.entries()) {
        const desc = cmd.data?.description || 'Sin descripción';
        const tienePrefijo = typeof cmd.executePrefix === 'function' ? `${C.green}[Prefijo]${C.reset}` : '';
        console.log(`• ${C.bold}/${nombre}${C.reset} ${tienePrefijo}: ${desc}`);
    }
    console.log(`${C.blue}==========================================${C.reset}\n`);
}

/**
 * Inicializa la consola interactiva con comandos mejorados
 * @param {Object} param0
 * @param {Function} param0.apagar
 * @param {import('discord.js').Client} [param0.client]
 */
function iniciarConsola({ apagar, client }) {
    const interfaz = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        prompt: `${C.cyan}${C.bold}> ${C.reset}`
    });

    mostrarMenu();
    interfaz.prompt();

    interfaz.on('line', async (linea) => {
        const entrada = linea.trim().toLowerCase();

        switch (entrada) {
            case '1':
                establecerMantenimiento(true);
                console.log(`\n${C.yellow}${C.bold}⚠️ Modo mantenimiento ACTIVADO.${C.reset} (Las interacciones de usuarios serán pausadas)\n`);
                interfaz.prompt();
                break;

            case '2':
                establecerMantenimiento(false);
                console.log(`\n${C.green}${C.bold}✅ Modo normal ACTIVADO.${C.reset} (El bot responde normalmente)\n`);
                interfaz.prompt();
                break;

            case '3':
            case 'status':
            case 'estado':
                mostrarEstado(client);
                interfaz.prompt();
                break;

            case '4':
            case 'comandos':
            case 'cmds':
                listarComandos(client);
                interfaz.prompt();
                break;

            case 'c':
            case 'clear':
            case 'cls':
                console.clear();
                mostrarMenu();
                interfaz.prompt();
                break;

            case 'h':
            case 'help':
            case 'menu':
                mostrarMenu();
                interfaz.prompt();
                break;

            case '0':
            case 'exit':
            case 'quit':
                console.log(`\n${C.red}${C.bold}Apagando sistema de forma segura...${C.reset}`);
                interfaz.close();
                await apagar();
                break;

            case '':
                interfaz.prompt();
                break;

            default:
                console.log(`\n${C.yellow}Opción "${entrada}" no reconocida.${C.reset} Escribe ${C.bold}h${C.reset} o ${C.bold}help${C.reset} para ver el menú.`);
                interfaz.prompt();
        }
    });
}

module.exports = { iniciarConsola, mostrarMenu };