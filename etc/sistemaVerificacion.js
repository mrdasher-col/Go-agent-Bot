const { MessageFlags } = require('discord.js');
const { crearSesion, obtenerRolVerificadoId } = require('./servidorWeb');

/**
 * Maneja las interacciones del menú de selección para el sistema de verificación web
 * @param {import('discord.js').StringSelectMenuInteraction} interaction 
 */
async function manejarInteraccionVerificacion(interaction) {
	// ID específico del menú de selección según etc/verificacion.json
	if (!interaction.isStringSelectMenu() || interaction.customId !== 'p_348587087508803585') {
		return false;
	}

	const rolId = obtenerRolVerificadoId();

	if (interaction.member.roles.cache.has(rolId)) {
		await interaction.reply({
			content: 'Ya estás verificado en el servidor.',
			flags: MessageFlags.Ephemeral
		});
		return true;
	}

	const metodo = interaction.values[0];
	const esCloudflare = metodo === 'wk0KyRGEaE';
	const nombreMetodo = esCloudflare ? 'Cloudflare' : 'reCAPTCHA';

	const { code, url } = crearSesion({
		userId: interaction.user.id,
		guildId: interaction.guildId,
		method: metodo,
		interaction
	});

	const thumbnailCloudflare = 'https://www.clipartmax.com/png/middle/146-1469376_the-free-version-of-cloudflare-content-delivery-network-cloudflare-logo-png.png';
	const thumbnailRecaptcha = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/RecaptchaLogo.svg/250px-RecaptchaLogo.svg.png?utm_source=es.wikipedia.org&utm_campaign=index&utm_content=thumbnail';

	await interaction.reply({
		embeds: [
			{
				color: 3206693,
				title: `Metodo de verificacion: ${nombreMetodo}`,
				description: `## <:red_flag:1548821940632821911>  Aviso importante\n- Recuerda que, al acceder al enlace, serás redirigido a una página web externa que no pertenece a Discord. Esta página se utiliza únicamente para realizar el proceso de verificación y podría contener anuncios.\n\n### <:database:1548821931351085269>  Recuerda:\n* Ingresa a la página de verificación utilizando el botón que aparece a continuación.\n* Tu código asignado es: \`${code}\` (se colocará automáticamente al entrar).`,
				thumbnail: {
					url: esCloudflare ? thumbnailCloudflare : thumbnailRecaptcha
				}
			}
		],
		components: [
			{
				type: 1,
				components: [
					{
						type: 2,
						style: 5,
						label: `Web Con ${nombreMetodo}`,
						emoji: {
							name: '🔗'
						},
						url: url
					}
				]
			}
		],
		flags: MessageFlags.Ephemeral
	});

	return true;
}

module.exports = {
	manejarInteraccionVerificacion
};
