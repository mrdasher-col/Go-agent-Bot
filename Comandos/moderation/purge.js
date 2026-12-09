const {
	SlashCommandBuilder,
	EmbedBuilder,
	MessageFlags,
	PermissionFlagsBits
} = require('discord.js');
const { tienePermisoRol, obtenerRolesConPermiso } = require('../../utiles/gestorRoles');

const MAX_MENSAJES = 1000;

async function buscarMensajes(canal, cantidad, usuarioId) {
	const seleccionados = [];
	let ultimoId;

	while (seleccionados.length < cantidad) {
		const opciones = { limit: 100 };
		if (ultimoId) opciones.before = ultimoId;
		const lote = await canal.messages.fetch(opciones);
		if (lote.size === 0) break;

		for (const mensaje of lote.values()) {
			if (!usuarioId || mensaje.author.id === usuarioId) {
				seleccionados.push(mensaje);
				if (seleccionados.length === cantidad) break;
			}
		}

		ultimoId = lote.last().id;
		if (lote.size < 100) break;
	}

	return seleccionados;
}

async function purgarMensajes(canal, mensajes) {
	let eliminados = 0;
	const errores = [];

	for (let inicio = 0; inicio < mensajes.length; inicio += 10) {
		if (inicio > 0) await new Promise((resolve) => setTimeout(resolve, 1000));
		const grupo = mensajes.slice(inicio, inicio + 10);
		const resultados = await Promise.allSettled(grupo.map((mensaje) => mensaje.delete()));

		for (const [indice, resultado] of resultados.entries()) {
			if (resultado.status === 'fulfilled') {
				eliminados++;
			} else {
				errores.push({ messageId: grupo[indice].id, error: resultado.reason });
				console.error(`[Purge] No se pudo eliminar el mensaje ${grupo[indice].id}:`, resultado.reason);
			}
		}
	}

	return { eliminados, errores };
}

function tienePermisoModeracion(miembro) {
	return tienePermisoRol(miembro, 'moderation_commands');
}

module.exports = {
	data: new SlashCommandBuilder()
		.setName('purge')
		.setDescription('Elimina hasta 1000 mensajes, incluidos los antiguos.')
		.addIntegerOption((option) =>
			option
				.setName('cantidad')
				.setDescription('Cantidad de mensajes que se intentarán eliminar (1-1000)')
				.setMinValue(1)
				.setMaxValue(MAX_MENSAJES)
				.setRequired(true)
		)
		.addUserOption((option) =>
			option
				.setName('usuario')
				.setDescription('Limitar la eliminación a los mensajes de una persona')
				.setRequired(false)
		),

	async execute(interaction, client) {
		const miembroEjecutor = interaction.member;
		if (!tienePermisoModeracion(miembroEjecutor)) {
			const rolesPermitidos = obtenerRolesConPermiso('moderation_commands');
			const mensajeRoles = rolesPermitidos.length > 0 ? rolesPermitidos.join(', ') : 'Admin, Owner';
			const embedSinPermiso = new EmbedBuilder()
				.setColor('#ED4245')
				.setTitle('⛔ Permiso denegado')
				.setDescription(
					`No tienes permiso para ejecutar este comando.\n` +
					`**Permiso requerido:** \`moderation_commands\`\n` +
					`**Roles autorizados:** ${mensajeRoles}`
				)
				.setFooter({ text: 'Sistema de Seguridad de Roles' });
			return interaction.reply({ embeds: [embedSinPermiso], flags: MessageFlags.Ephemeral });
		}

		const canal = interaction.channel;
		if (!canal?.messages?.fetch) {
			return interaction.reply({
				content: '❌ Este canal no permite consultar mensajes.',
				flags: MessageFlags.Ephemeral
			});
		}
		if (!canal.permissionsFor(client.user).has(PermissionFlagsBits.ManageMessages)) {
			return interaction.reply({
				content: '❌ Necesito el permiso **Gestionar mensajes** en este canal.',
				flags: MessageFlags.Ephemeral
			});
		}

		const cantidad = interaction.options.getInteger('cantidad');
		const usuarioFiltro = interaction.options.getUser('usuario');
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		try {
			const mensajes = await buscarMensajes(canal, cantidad, usuarioFiltro?.id);
			if (mensajes.length === 0) {
				return interaction.editReply('No encontré mensajes que coincidan con esos criterios.');
			}

			const { eliminados, errores } = await purgarMensajes(canal, mensajes);
			const embedExito = new EmbedBuilder()
				.setColor(errores.length ? '#E5A144' : '#2ECC71')
				.setTitle(errores.length ? '🧹 Purga completada con avisos' : '🗑️ Purga completada')
				.addFields(
					{ name: 'Canal', value: `${canal}`, inline: true },
					{ name: 'Eliminados', value: `${eliminados}`, inline: true },
					{ name: 'No eliminados', value: `${errores.length}`, inline: true },
					{ name: 'Moderador', value: interaction.user.tag, inline: true }
				)
				.setFooter({ text: 'Se eliminaron como máximo 10 mensajes por segundo.' })
				.setTimestamp();
			if (usuarioFiltro) {
				embedExito.addFields({ name: 'Filtrado por', value: usuarioFiltro.tag });
			}
			return interaction.editReply({ embeds: [embedExito] });
		} catch (error) {
			console.error('[Purge] Error:', error);
			return interaction.editReply(`❌ Error al buscar o eliminar mensajes: ${error.message}`);
		}
	},

	async executePrefix(message, args, client) {
		if (!tienePermisoModeracion(message.member)) {
			return message.reply('⛔ No tienes permiso para usar este comando.');
		}
		if (!message.channel?.messages?.fetch) {
			return message.reply('❌ Este canal no permite consultar mensajes.');
		}
		if (!message.channel.permissionsFor(client.user).has(PermissionFlagsBits.ManageMessages)) {
			return message.reply('❌ Necesito el permiso **Gestionar mensajes** en este canal.');
		}

		const cantidad = Number(args[0]);
		if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_MENSAJES) {
			return message.reply(`ℹ️ Uso: \`!purge <cantidad 1-${MAX_MENSAJES}> [@usuario]\``);
		}

		let usuarioId = null;
		if (args[1]) {
			usuarioId = args[1].replace(/[<@!>]/g, '');
			if (!/^\d{17,20}$/.test(usuarioId)) {
				return message.reply('❌ La mención o ID de usuario no es válida.');
			}
		}

		try {
			await message.delete();
			const mensajes = await buscarMensajes(message.channel, cantidad, usuarioId);
			if (mensajes.length === 0) {
				return message.channel.send('No encontré mensajes que coincidan con esos criterios.');
			}

			const { eliminados, errores } = await purgarMensajes(message.channel, mensajes);
			const respuesta = await message.channel.send(
				`🗑️ Purga completada: **${eliminados}** eliminados` +
				(errores.length ? ` y **${errores.length}** no se pudieron eliminar.` : '.')
			);
			setTimeout(() => respuesta.delete().catch((error) => {
				console.error('[Purge Prefijo] No se pudo borrar el resumen:', error.message);
			}), 10000);
		} catch (error) {
			console.error('[Purge Prefijo] Error:', error);
			await message.channel.send(`❌ Error al buscar o eliminar mensajes: ${error.message}`);
		}
	}
};
