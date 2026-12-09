const { MessageFlags } = require('discord.js');

/**
 * Extensión de ejemplo / utilidades para interacción con comandos y cliente
 * Puedes precargar helpers, extensiones de prototipos o registros adicionales aquí.
 * @param {import('discord.js').Client} client 
 */
module.exports = function extensionesComandos(client) {
	// Precarga de utilidades en el objeto client para fácil acceso desde cualquier comando
	client.utilidades = {
		/**
		 * Envía una respuesta de error estandarizada
		 */
		async responderError(interaction, mensaje) {
			const payload = {
				content: `❌ ${mensaje}`,
				flags: MessageFlags.Ephemeral
			};
			if (interaction.deferred || interaction.replied) {
				return await interaction.followUp(payload);
			}
			return await interaction.reply(payload);
		},

		/**
		 * Envía una respuesta de éxito estandarizada
		 */
		async responderExito(interaction, mensaje) {
			const payload = {
				content: `✅ ${mensaje}`,
				flags: MessageFlags.Ephemeral
			};
			if (interaction.deferred || interaction.replied) {
				return await interaction.followUp(payload);
			}
			return await interaction.reply(payload);
		}
	};
};
