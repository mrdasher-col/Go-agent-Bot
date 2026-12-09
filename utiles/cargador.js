const fs = require('node:fs');
const path = require('node:path');

/**
 * Carga recursivamente todos los comandos en la colección del cliente
 * Soporta archivos directos en /Comandos y subcarpetas/categorías
 * @param {import('discord.js').Client} client
 * @param {string} [directorio]
 */
function cargarComandos(client, directorio = path.join(__dirname, '..', 'Comandos')) {
	if (!fs.existsSync(directorio)) return;

	const elementos = fs.readdirSync(directorio, { withFileTypes: true });

	for (const elemento of elementos) {
		const rutaCompleta = path.join(directorio, elemento.name);

		if (elemento.isDirectory()) {
			cargarComandos(client, rutaCompleta);
		} else if (elemento.isFile() && elemento.name.endsWith('.js')) {
			try {
				const comando = require(rutaCompleta);

				if (!comando?.data?.name || typeof comando.execute !== 'function') {
					continue;
				}

				client.comandos.set(comando.data.name, comando);
			} catch (error) {
				console.error(`[Cargador] Error al cargar comando en ${elemento.name}:`, error);
			}
		}
	}
}

/**
 * Carga todos los manejadores de eventos desde la carpeta /Eventos
 * @param {import('discord.js').Client} client
 * @param {string} [directorio]
 */
function cargarEventos(client, directorio = path.join(__dirname, '..', 'Eventos')) {
	if (!fs.existsSync(directorio)) return;

	const archivos = fs.readdirSync(directorio).filter((nombre) => nombre.endsWith('.js'));

	for (const archivo of archivos) {
		const ruta = path.join(directorio, archivo);
		try {
			const evento = require(ruta);

			if (!evento?.name || typeof evento.execute !== 'function') {
				continue;
			}

			const ejecutar = (...argumentos) => evento.execute(...argumentos, client);
			client[evento.once ? 'once' : 'on'](evento.name, ejecutar);
		} catch (error) {
			console.error(`[Cargador] Error al cargar evento en ${archivo}:`, error);
		}
	}
}

/**
 * Carga utilidades o extensiones adicionales desde la carpeta /utiles
 * @param {import('discord.js').Client} client
 * @param {string} [directorio]
 */
function cargarExtensiones(client, directorio = path.join(__dirname, '..', 'utiles')) {
	if (!fs.existsSync(directorio)) return;

	const archivos = fs.readdirSync(directorio).filter((nombre) => nombre.endsWith('.js') && nombre !== 'cargador.js');

	for (const archivo of archivos) {
		const ruta = path.join(directorio, archivo);
		try {
			const modulo = require(ruta);
			if (typeof modulo === 'function') {
				modulo(client);
			} else if (typeof modulo?.iniciar === 'function') {
				modulo.iniciar(client);
			}
		} catch (error) {
			console.error(`[Cargador] Error al cargar extensión en ${archivo}:`, error);
		}
	}
}

module.exports = {
	cargarComandos,
	cargarEventos,
	cargarExtensiones
};
