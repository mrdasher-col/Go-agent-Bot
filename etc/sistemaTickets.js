const fs = require('node:fs');
const path = require('node:path');
const {
	EmbedBuilder,
	PermissionsBitField,
	ChannelType,
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	MessageFlags,
	StringSelectMenuBuilder,
	ModalBuilder,
	TextInputBuilder,
	TextInputStyle,
	AttachmentBuilder
} = require('discord.js');
const { tienePermisoRol, cargarConfigRoles } = require('../utiles/gestorRoles');

// ─── Rutas de persistencia ───────────────────────────────────────────────
const DATA_DIR = path.join(__dirname, '..', 'data');
const TICKETS_DIR = path.join(DATA_DIR, 'tickets');
const COUNTER_FILE = path.join(DATA_DIR, 'ticket-counter.json');

// ─── Estado en memoria ──────────────────────────────────────────────────
// Map<userId, Set<channelId>>  – tickets abiertos por usuario
const ticketsActivos = new Map();

const TIPOS_TICKET = {
	soporte: {
		nombre: 'Soporte',
		descripcion: 'Ayuda con un problema o pregunta.',
		campos: [
			{ id: 'asunto', etiqueta: 'Asunto', requerido: true, estilo: TextInputStyle.Short, maximo: 100 },
			{ id: 'detalles', etiqueta: 'Describe el problema', requerido: true, estilo: TextInputStyle.Paragraph, maximo: 1000 }
		]
	},
	derechos_autor: {
		nombre: 'Derechos de autor',
		descripcion: 'Reporta contenido que infringe tus derechos.',
		campos: [
			{ id: 'titular', etiqueta: 'Titular de los derechos', requerido: true, estilo: TextInputStyle.Short, maximo: 100 },
			{ id: 'obra_original', etiqueta: 'Enlace a la obra original', requerido: true, estilo: TextInputStyle.Short, maximo: 200 },
			{ id: 'contenido_reportado', etiqueta: 'Enlace al contenido reportado', requerido: true, estilo: TextInputStyle.Short, maximo: 200 },
			{ id: 'detalles', etiqueta: 'Detalles adicionales', requerido: false, estilo: TextInputStyle.Paragraph, maximo: 1000 }
		]
	},
	reporte_usuario: {
		nombre: 'Reporte de usuario',
		descripcion: 'Reporta el comportamiento de un usuario.',
		campos: [
			{ id: 'usuario_reportado', etiqueta: 'ID o mención del usuario', requerido: true, estilo: TextInputStyle.Short, maximo: 100 },
			{ id: 'motivo', etiqueta: 'Motivo del reporte', requerido: true, estilo: TextInputStyle.Paragraph, maximo: 1000 },
			{ id: 'pruebas', etiqueta: 'Enlace a pruebas o mensajes', requerido: false, estilo: TextInputStyle.Paragraph, maximo: 500 }
		]
	},
	sugerencia: {
		nombre: 'Sugerencia',
		descripcion: 'Comparte una idea para mejorar el servidor.',
		campos: [
			{ id: 'titulo', etiqueta: 'Titulo de la sugerencia', requerido: true, estilo: TextInputStyle.Short, maximo: 100 },
			{ id: 'propuesta', etiqueta: 'Describe tu sugerencia', requerido: true, estilo: TextInputStyle.Paragraph, maximo: 1000 }
		]
	},
	otro: {
		nombre: 'Otro tema',
		descripcion: 'Abre una solicitud sobre otro asunto.',
		campos: [
			{ id: 'asunto', etiqueta: 'Asunto', requerido: true, estilo: TextInputStyle.Short, maximo: 100 },
			{ id: 'detalles', etiqueta: 'Describe tu solicitud', requerido: true, estilo: TextInputStyle.Paragraph, maximo: 1000 }
		]
	}
};

// ─── Utilidades de persistencia del contador ─────────────────────────────
function asegurarDirectorios() {
	if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
	if (!fs.existsSync(TICKETS_DIR)) fs.mkdirSync(TICKETS_DIR, { recursive: true });
}

function leerContador() {
	asegurarDirectorios();
	try {
		if (fs.existsSync(COUNTER_FILE)) {
			const contenido = fs.readFileSync(COUNTER_FILE, 'utf8');
			const datos = JSON.parse(contenido);
			return typeof datos.counter === 'number' ? datos.counter : 0;
		}
	} catch (error) {
		console.error('[Tickets] Error al leer contador:', error.message);
	}
	return 0;
}

function guardarContador(valor) {
	asegurarDirectorios();
	fs.writeFileSync(COUNTER_FILE, JSON.stringify({ counter: valor }, null, 2), 'utf8');
}

function siguienteTicketId() {
	const actual = leerContador();
	const nuevo = actual + 1;
	guardarContador(nuevo);
	return nuevo;
}

// ─── Utilidad para sanitizar nombres de canal ────────────────────────────
function sanitizarNombreCanal(nombre) {
	return nombre
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')   // eliminar acentos
		.replace(/[^a-z0-9-]/g, '-')       // solo alfanuméricos y guiones
		.replace(/-+/g, '-')               // colapsar guiones
		.replace(/^-|-$/g, '')             // quitar guiones al inicio/fin
		.substring(0, 30);                 // limitar longitud
}

async function responderTicket(interaction, respuesta) {
	if (interaction.deferred) {
		return interaction.editReply(respuesta);
	}
	return interaction.reply(respuesta);
}

// ─── Obtener IDs de roles de staff desde Roles.json ──────────────────────
function obtenerRolesStaff() {
	const rolesConfig = cargarConfigRoles();
	const idsStaff = [];
	const nombresStaff = ['Owner', 'Co-Owner', 'Admin', 'Moderador', 'Helper'];

	for (const nombre of nombresStaff) {
		if (rolesConfig[nombre] && rolesConfig[nombre].id) {
			idsStaff.push(rolesConfig[nombre].id);
		}
	}

	return idsStaff;
}

// ─── Verificar si un miembro es staff ────────────────────────────────────
function esStaff(member) {
	return tienePermisoRol(member, 'owner_commands') ||
		tienePermisoRol(member, 'moderation_commands') ||
		tienePermisoRol(member, 'moderation_commands_level_1');
}

// ─── Registrar ticket activo en memoria ──────────────────────────────────
function registrarTicketActivo(userId, channelId) {
	if (!ticketsActivos.has(userId)) {
		ticketsActivos.set(userId, new Set());
	}
	ticketsActivos.get(userId).add(channelId);
}

function eliminarTicketActivo(userId, channelId) {
	if (ticketsActivos.has(userId)) {
		ticketsActivos.get(userId).delete(channelId);
		if (ticketsActivos.get(userId).size === 0) {
			ticketsActivos.delete(userId);
		}
	}
}

function contarTicketsActivos(userId) {
	if (!ticketsActivos.has(userId)) return 0;
	return ticketsActivos.get(userId).size;
}

// ─── Crear ticket ────────────────────────────────────────────────────────
async function crearTicket(guild, usuario, interaction, tipoTicket = 'otro', datosFormulario = {}) {
	const maxActivos = parseInt(process.env.D_CHANEL_TIKETS_MAX_USER_ACTIVELY) || 1;
	const categoriaId = process.env.D_CATEGORY_TIKETS_ID;
	const TicketRepository = require('../src/database/repositories/TicketRepository');

	if (!categoriaId) {
		return await responderTicket(interaction, {
			content: '❌ El sistema de tickets no está configurado correctamente. Falta `D_CATEGORY_TIKETS_ID` en el entorno.',
			flags: MessageFlags.Ephemeral
		});
	}

	// Verificar límite de tickets activos
	let ticketsAbiertos;
	try {
		ticketsAbiertos = TicketRepository.contarTicketsAbiertos(usuario.id);
	} catch (error) {
		console.error('[Tickets] Error al consultar tickets abiertos:', error);
		return responderTicket(interaction, {
			content: '❌ No se pudo comprobar si tienes solicitudes abiertas. Inténtalo más tarde.',
			flags: MessageFlags.Ephemeral
		});
	}

	if (Math.max(contarTicketsActivos(usuario.id), ticketsAbiertos) >= maxActivos) {
		return await responderTicket(interaction, {
			embeds: [
				new EmbedBuilder()
					.setColor('#ED4245')
					.setTitle('❌ Límite de Tickets Alcanzado')
					.setDescription(
						`Ya tienes **${maxActivos}** ticket(s) abierto(s).\n` +
						'Cierra tu ticket actual antes de crear uno nuevo.'
					)
					.setTimestamp()
			],
			flags: MessageFlags.Ephemeral
		});
	}

	// Obtener el miembro del guild
	const miembro = await guild.members.fetch(usuario.id).catch(() => null);
	if (!miembro) {
		return await responderTicket(interaction, {
			content: '❌ No se pudo obtener tu información de miembro.',
			flags: MessageFlags.Ephemeral
		});
	}

	// Generar ID incremental y nombre del canal
	const ticketNumero = siguienteTicketId();
	const ticketIdStr = String(ticketNumero).padStart(3, '0');
	const nombreSanitizado = sanitizarNombreCanal(miembro.displayName);
	const nombreCanal = `tiket-${ticketIdStr}-${nombreSanitizado}`;

	// Construir permisos del canal
	const rolesStaff = obtenerRolesStaff();
	const permissionOverwrites = [
		// Denegar a @everyone
		{
			id: guild.id,
			deny: [PermissionsBitField.Flags.ViewChannel]
		},
		// Permitir al creador del ticket
		{
			id: usuario.id,
			allow: [
				PermissionsBitField.Flags.ViewChannel,
				PermissionsBitField.Flags.SendMessages,
				PermissionsBitField.Flags.ReadMessageHistory,
				PermissionsBitField.Flags.AttachFiles,
				PermissionsBitField.Flags.EmbedLinks
			]
		}
	];

	// Permitir a cada rol de staff
	for (const rolId of rolesStaff) {
		permissionOverwrites.push({
			id: rolId,
			allow: [
				PermissionsBitField.Flags.ViewChannel,
				PermissionsBitField.Flags.SendMessages,
				PermissionsBitField.Flags.ReadMessageHistory,
				PermissionsBitField.Flags.AttachFiles,
				PermissionsBitField.Flags.EmbedLinks,
				PermissionsBitField.Flags.ManageMessages
			]
		});
	}

	// Crear el canal
	let canal;
	try {
		canal = await guild.channels.create({
			name: nombreCanal,
			type: ChannelType.GuildText,
			parent: categoriaId,
			permissionOverwrites,
			topic: `Ticket #${ticketIdStr} | Creado por ${miembro.displayName} (${usuario.id})`,
			reason: `Ticket #${ticketIdStr} creado por ${usuario.tag}`
		});
	} catch (error) {
		console.error('[Tickets] Error al crear canal:', error);
		return await responderTicket(interaction, {
			content: '❌ No se pudo crear el canal del ticket. Verifica que la categoría exista y el bot tenga permisos.',
			flags: MessageFlags.Ephemeral
		});
	}

	// Registrar en memoria
	registrarTicketActivo(usuario.id, canal.id);

	// Registrar en base de datos junto con las respuestas del formulario
	try {
		TicketRepository.crearTicket({
			ticketId: ticketIdStr,
			creatorDiscordId: usuario.id,
			channelId: canal.id,
			ticketType: tipoTicket,
			formData: datosFormulario
		});
	} catch (dbError) {
		console.error('[Tickets] Error al registrar en DB:', dbError);
		eliminarTicketActivo(usuario.id, canal.id);
		await canal.delete('No se pudo registrar el ticket en la base de datos.').catch((error) => {
			console.error('[Tickets] Error al limpiar un canal sin registro:', error.message);
		});
		return responderTicket(interaction, {
			content: '❌ No se pudo guardar el ticket. No se creó ningún ticket; inténtalo de nuevo más tarde.',
			flags: MessageFlags.Ephemeral
		});
	}

	// Enviar embed informativo dentro del canal del ticket
	const embedTicket = new EmbedBuilder()
		.setColor('#5865F2')
		.setTitle(`🎫 ${TIPOS_TICKET[tipoTicket]?.nombre || 'Solicitud'} #${ticketIdStr}`)
		.setDescription(
			`Solicitud de ${usuario}. Un miembro del equipo te atenderá lo antes posible.\n\n` +
			'> Cuando se resuelva, puedes cerrar este ticket con el botón.'
		)
		.addFields(
			{ name: '👤 Creado por', value: `${usuario.tag}`, inline: true },
			{ name: '🆔 Ticket ID', value: `#${ticketIdStr}`, inline: true },
			{ name: '📅 Fecha', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
		)
		.setFooter({ text: 'Sistema de Tickets' })
		.setTimestamp();
	for (const [nombre, valor] of Object.entries(datosFormulario)) {
		embedTicket.addFields({
			name: nombre.replace(/_/g, ' ').slice(0, 256),
			value: String(valor || '—').slice(0, 1024),
			inline: false
		});
	}

	const botonCerrar = new ActionRowBuilder().addComponents(
		new ButtonBuilder()
			.setCustomId(`ticket_cerrar_${ticketIdStr}_${usuario.id}`)
			.setLabel('🔒 Cerrar Ticket')
			.setStyle(ButtonStyle.Danger)
	);

	await canal.send({ embeds: [embedTicket], components: [botonCerrar] });

	// Responder al usuario
	await responderTicket(interaction, {
		embeds: [
			new EmbedBuilder()
				.setColor('#2ECC71')
				.setTitle('✅ Ticket Creado')
				.setDescription(`Tu ticket ha sido creado en ${canal}.\nDirígete allí para continuar.`)
				.setTimestamp()
		],
		flags: MessageFlags.Ephemeral
	});
}

// ─── Cerrar ticket ───────────────────────────────────────────────────────
async function cerrarTicket(canal, cerradoPor, interaction) {
	// Extraer info del ticket del topic o nombre del canal
	const nombreCanal = canal.name;
	const matchTicket = nombreCanal.match(/^tiket-(\d+)/);

	if (!matchTicket) {
		return await interaction.reply({
			content: '❌ Este canal no parece ser un ticket válido.',
			flags: MessageFlags.Ephemeral
		});
	}

	const ticketIdStr = matchTicket[1];

	// Extraer ID del creador del topic
	const topicMatch = canal.topic ? canal.topic.match(/\((\d{17,20})\)$/) : null;
	let creadorId = topicMatch ? topicMatch[1] : null;

	const TicketRepository = require('../src/database/repositories/TicketRepository');
	let ticketDb = null;
	try {
		ticketDb = TicketRepository.obtenerPorTicketId(ticketIdStr);
	} catch (error) {
		console.error('[Tickets] Error al consultar ticket en DB:', error);
		return interaction.reply({
			content: '❌ No se pudo consultar el ticket en la base de datos. No se cerró.',
			flags: MessageFlags.Ephemeral
		});
	}

	// Si no se puede obtener del topic, intentar desde la DB
	if (!creadorId) {
		if (ticketDb) creadorId = ticketDb.creator_discord_id;
	}

	// Verificar permisos: creador del ticket o staff
	const miembro = await canal.guild.members.fetch(cerradoPor.id).catch(() => null);
	if (!miembro) {
		return await interaction.reply({
			content: '❌ No se pudo verificar tus permisos.',
			flags: MessageFlags.Ephemeral
		});
	}

	const esCreador = creadorId && cerradoPor.id === creadorId;
	const esStaffMiembro = esStaff(miembro);

	if (!esCreador && !esStaffMiembro) {
		return await interaction.reply({
			embeds: [
				new EmbedBuilder()
					.setColor('#ED4245')
					.setTitle('⛔ Permiso Denegado')
					.setDescription('Solo el creador del ticket o un miembro del staff puede cerrarlo.')
					.setTimestamp()
			],
			flags: MessageFlags.Ephemeral
		});
	}

	// Responder que se está procesando el cierre
	await interaction.reply({
		embeds: [
			new EmbedBuilder()
				.setColor('#5865F2')
				.setTitle('🔒 Cerrando Ticket...')
				.setDescription('Recopilando mensajes y generando transcripción. Por favor espera...')
		]
	});

	// Recopilar todos los mensajes del canal
	const mensajes = await recopilarMensajes(canal);

	// Construir datos del creador
	let datosCreador = { id: creadorId || 'desconocido', tag: 'desconocido', displayName: 'desconocido' };
	if (creadorId) {
		try {
			const miembroCreador = await canal.guild.members.fetch(creadorId).catch(() => null);
			const usuarioCreador = miembroCreador?.user || await canal.guild.client.users.fetch(creadorId).catch(() => null);
			if (usuarioCreador) {
				datosCreador = {
					id: usuarioCreador.id,
					tag: usuarioCreador.tag,
					displayName: miembroCreador?.displayName || usuarioCreador.username
				};
			}
		} catch (_) {}
	}

	// Calcular participantes
	const participantesMap = new Map();
	for (const msg of mensajes) {
		if (!participantesMap.has(msg.author.id)) {
			participantesMap.set(msg.author.id, {
				id: msg.author.id,
				tag: msg.author.tag,
				messageCount: 0
			});
		}
		participantesMap.get(msg.author.id).messageCount++;
	}

	// Construir nombre sanitizado para archivo
	const nombreArchivo = `tiket-${ticketIdStr}-by-${sanitizarNombreCanal(datosCreador.displayName)}`;

	// Construir objeto de transcripción
	const transcripcion = {
		ticketId: ticketIdStr,
		createdBy: datosCreador,
		createdAt: canal.createdAt ? canal.createdAt.toISOString() : new Date().toISOString(),
		closedBy: {
			id: cerradoPor.id,
			tag: cerradoPor.tag,
			displayName: miembro.displayName || cerradoPor.username
		},
		closedAt: new Date().toISOString(),
		channelName: nombreCanal,
		ticketType: ticketDb?.ticket_type || 'other',
		formData: ticketDb?.form_data ? JSON.parse(ticketDb.form_data) : {},
		messages: mensajes.map((msg) => ({
			id: msg.id,
			author: {
				id: msg.author.id,
				tag: msg.author.tag,
				displayName: msg.member?.displayName || msg.author.username,
				bot: msg.author.bot
			},
			content: msg.content || '',
			editedAt: msg.editedTimestamp ? new Date(msg.editedTimestamp).toISOString() : null,
			createdAt: msg.createdAt.toISOString(),
			embeds: msg.embeds.map((embed) => embed.toJSON()),
			attachments: [...msg.attachments.values()].map((att) => ({
				name: att.name,
				url: att.url,
				size: att.size
			})),
			reactions: [...msg.reactions.cache.values()].map((reaccion) => ({
				emoji: reaccion.emoji.toString(),
				count: reaccion.count
			})),
			type: resolverTipoMensaje(msg.type),
			referencedMessageId: msg.reference?.messageId || null
		})),
		totalMessages: mensajes.length,
		participants: [...participantesMap.values()]
	};

	// Guardar archivo JSON
	asegurarDirectorios();
	const rutaArchivo = path.join(TICKETS_DIR, `${nombreArchivo}.json`);
	const rutaTexto = path.join(TICKETS_DIR, `${nombreArchivo}.txt`);
	try {
		fs.writeFileSync(rutaArchivo, JSON.stringify(transcripcion, null, 2), 'utf8');
		fs.writeFileSync(rutaTexto, crearTranscripcionTexto(transcripcion), 'utf8');
		console.log(`[Tickets] Transcripciones guardadas: ${rutaArchivo}, ${rutaTexto}`);
	} catch (error) {
		console.error('[Tickets] Error al guardar transcripción:', error.message);
		return interaction.followUp({
			content: '❌ No se pudieron guardar las transcripciones. El ticket sigue abierto.',
			flags: MessageFlags.Ephemeral
		});
	}

	// Actualizar base de datos
	try {
		const resultadoCierre = TicketRepository.cerrarTicket({
			ticketId: ticketIdStr,
			closedByDiscordId: cerradoPor.id,
			transcriptPath: rutaArchivo
		});
		if (resultadoCierre.changes === 0) {
			return interaction.followUp({
				content: '❌ El ticket no existe o ya estaba cerrado en la base de datos. El canal se conservará.',
				flags: MessageFlags.Ephemeral
			});
		}
	} catch (dbError) {
		console.error('[Tickets] Error al actualizar DB:', dbError.message);
		return interaction.followUp({
			content: '❌ No se pudo registrar el cierre en la base de datos. El canal se conservará.',
			flags: MessageFlags.Ephemeral
		});
	}

	// Eliminar de memoria
	if (creadorId) {
		eliminarTicketActivo(creadorId, canal.id);
	}

	// Enviar al creador ambas versiones de la transcripción
	if (creadorId) {
		try {
			const usuarioCreador = await canal.guild.client.users.fetch(creadorId).catch(() => null);
			if (usuarioCreador) {
				const embedDM = new EmbedBuilder()
					.setColor('#5865F2')
					.setTitle(`🎫 Ticket #${ticketIdStr} Cerrado`)
					.setDescription(
						`Tu ticket en **${canal.guild.name}** ha sido cerrado.\n\n` +
						`**Cerrado por:** ${cerradoPor.tag}\n` +
						`**Total de mensajes:** ${mensajes.length}\n` +
						`**Participantes:** ${participantesMap.size}\n` +
						`**Fecha de cierre:** <t:${Math.floor(Date.now() / 1000)}:F>`
					)
					.setFooter({ text: 'Se adjunta la transcripción en TXT y JSON.' })
					.setTimestamp();

				await usuarioCreador.send({
					embeds: [embedDM],
					files: [
						new AttachmentBuilder(rutaTexto),
						new AttachmentBuilder(rutaArchivo)
					]
				});
			} else {
				throw new Error('No se pudo encontrar al creador del ticket.');
			}
		} catch (error) {
			console.error('[Tickets] No se pudo enviar la transcripción por DM:', error.message);
			await canal.send(`⚠️ No pude enviar la transcripción por mensaje directo a <@${creadorId}>. Revisa que tenga los mensajes directos habilitados.`);
		}
	}

	// Esperar un momento y eliminar el canal
	setTimeout(async () => {
		try {
			await canal.delete(`Ticket #${ticketIdStr} cerrado por ${cerradoPor.tag}`);
		} catch (error) {
			console.error('[Tickets] Error al eliminar canal:', error.message);
		}
	}, 3000);
}

// ─── Recopilar todos los mensajes del canal ──────────────────────────────
async function recopilarMensajes(canal) {
	const todosMensajes = [];
	let ultimoId = null;

	while (true) {
		const opciones = { limit: 100 };
		if (ultimoId) opciones.before = ultimoId;

		const lote = await canal.messages.fetch(opciones);
		if (lote.size === 0) break;

		todosMensajes.push(...lote.values());
		ultimoId = lote.last().id;

		if (lote.size < 100) break;
	}

	// Ordenar cronológicamente (más antiguo primero)
	todosMensajes.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
	return todosMensajes;
}

function crearTranscripcionTexto(transcripcion) {
	const lineas = [
		`Transcripción del ticket #${transcripcion.ticketId}`,
		`Tipo: ${TIPOS_TICKET[transcripcion.ticketType]?.nombre || 'Otro tema'}`,
		`Creado por: ${transcripcion.createdBy.tag} (${transcripcion.createdBy.id})`,
		`Creado: ${transcripcion.createdAt}`,
		`Cerrado por: ${transcripcion.closedBy.tag} (${transcripcion.closedBy.id})`,
		`Cerrado: ${transcripcion.closedAt}`,
		`Mensajes: ${transcripcion.totalMessages}`,
		'',
		'RESPUESTAS DEL FORMULARIO'
	];

	for (const [nombre, valor] of Object.entries(transcripcion.formData || {})) {
		lineas.push(`${nombre.replace(/_/g, ' ')}: ${valor}`);
	}

	lineas.push('', 'CONVERSACIÓN', '');
	for (const mensaje of transcripcion.messages) {
		lineas.push(`[${mensaje.createdAt}] ${mensaje.author.tag}${mensaje.author.bot ? ' (bot)' : ''}:`);
		if (mensaje.content) lineas.push(mensaje.content);
		for (const adjunto of mensaje.attachments) {
			lineas.push(`Adjunto: ${adjunto.name} (${adjunto.url})`);
		}
		for (const embed of mensaje.embeds) {
			if (embed.title) lineas.push(`Embed: ${embed.title}`);
			if (embed.description) lineas.push(embed.description);
		}
		lineas.push('');
	}

	return lineas.join('\n');
}

// ─── Resolver tipo de mensaje a string legible ───────────────────────────
function resolverTipoMensaje(tipo) {
	const { MessageType } = require('discord.js');
	const tipos = {
		[MessageType.Default]: 'DEFAULT',
		[MessageType.Reply]: 'REPLY',
		[MessageType.ChatInputCommand]: 'SLASH_COMMAND',
		[MessageType.ContextMenuCommand]: 'CONTEXT_MENU',
		[MessageType.ThreadCreated]: 'THREAD_CREATED',
		[MessageType.GuildMemberJoin]: 'MEMBER_JOIN',
		[MessageType.UserPremiumGuildSubscription]: 'BOOST',
		[MessageType.ChannelPinnedMessage]: 'PIN'
	};
	return tipos[tipo] || 'DEFAULT';
}

// ─── Manejador central de interacciones de botones ───────────────────────
async function manejarInteraccionTicket(interaction) {
	if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_tipo_panel') {
		const tipoTicket = interaction.values[0];
		const definicion = TIPOS_TICKET[tipoTicket];
		if (!definicion) {
			await interaction.reply({ content: '❌ Ese tipo de solicitud no es válido.', flags: MessageFlags.Ephemeral });
			return true;
		}

		if (!tienePermisoRol(interaction.member, 'user_commands') && !esStaff(interaction.member)) {
			await interaction.reply({
				content: 'Necesitas estar verificado para enviar una solicitud.',
				flags: MessageFlags.Ephemeral
			});
			return true;
		}

		const modal = new ModalBuilder()
			.setCustomId(`ticket_form_${tipoTicket}`)
			.setTitle(`Formulario: ${definicion.nombre}`);
		const filas = definicion.campos.map((campo) => new ActionRowBuilder().addComponents(
			new TextInputBuilder()
				.setCustomId(campo.id)
				.setLabel(campo.etiqueta)
				.setStyle(campo.estilo)
				.setRequired(campo.requerido)
				.setMaxLength(campo.maximo)
		));
		modal.addComponents(...filas);
		await interaction.showModal(modal);
		return true;
	}

	if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_form_')) {
		const tipoTicket = interaction.customId.slice('ticket_form_'.length);
		const definicion = TIPOS_TICKET[tipoTicket];
		if (!definicion) {
			await interaction.reply({ content: '❌ Ese formulario ya no está disponible.', flags: MessageFlags.Ephemeral });
			return true;
		}

		if (!tienePermisoRol(interaction.member, 'user_commands') && !esStaff(interaction.member)) {
			await interaction.reply({
				content: 'Necesitas estar verificado para enviar una solicitud.',
				flags: MessageFlags.Ephemeral
			});
			return true;
		}

		const datosFormulario = Object.fromEntries(definicion.campos.map((campo) => [
			campo.id,
			interaction.fields.getTextInputValue(campo.id).trim()
		]));
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		await crearTicket(interaction.guild, interaction.user, interaction, tipoTicket, datosFormulario);
		return true;
	}

	if (!interaction.isButton()) return false;

	const customId = interaction.customId;

	// Botón "Crear Ticket" del panel
	if (customId === 'ticket_crear_panel') {
		// Verificar que el usuario tiene el permiso user_commands o es staff
		const miembro = interaction.member;
		const tienePermiso = tienePermisoRol(miembro, 'user_commands') || esStaff(miembro);

		if (!tienePermiso) {
			await interaction.reply({
				embeds: [
					new EmbedBuilder()
						.setColor('#ED4245')
						.setTitle('⛔ Permiso Denegado')
						.setDescription('Necesitas estar verificado para crear un ticket.\nObtén el rol de **Verificado** primero.')
						.setTimestamp()
				],
				flags: MessageFlags.Ephemeral
			});
			return true;
		}

		await interaction.reply({
			content: 'Selecciona el tipo de solicitud para abrir su formulario.',
			components: [
				new ActionRowBuilder().addComponents(
					new StringSelectMenuBuilder()
						.setCustomId('ticket_tipo_panel')
						.setPlaceholder('Selecciona el tipo de solicitud')
						.addOptions(Object.entries(TIPOS_TICKET).map(([value, tipo]) => ({
							label: tipo.nombre,
							value,
							description: tipo.descripcion
						})))
				)
			],
			flags: MessageFlags.Ephemeral
		});
		return true;
	}

	// Botón "Cerrar Ticket"
	if (customId.startsWith('ticket_cerrar_')) {
		await cerrarTicket(interaction.channel, interaction.user, interaction);
		return true;
	}

	return false;
}

// ─── Obtener tickets activos ─────────────────────────────────────────────
function obtenerTicketsActivos() {
	const resultado = {};
	for (const [userId, canales] of ticketsActivos) {
		resultado[userId] = [...canales];
	}
	return resultado;
}

// ─── Sincronizar tickets activos desde la DB al iniciar ──────────────────
function sincronizarTicketsDesdeDB() {
	try {
		const TicketRepository = require('../src/database/repositories/TicketRepository');
		const ticketsAbiertos = TicketRepository.obtenerTicketsAbiertos();
		for (const ticket of ticketsAbiertos) {
			if (ticket.creator_discord_id && ticket.channel_id) {
				registrarTicketActivo(ticket.creator_discord_id, ticket.channel_id);
			}
		}
		console.log(`[Tickets] Sincronizados ${ticketsAbiertos.length} ticket(s) abierto(s) desde la DB.`);
	} catch (error) {
		console.error('[Tickets] Error al sincronizar desde DB:', error.message);
	}
}

// Sincronizar al cargar el módulo
sincronizarTicketsDesdeDB();

module.exports = {
	manejarInteraccionTicket,
	obtenerTicketsActivos,
	crearTicket,
	cerrarTicket,
	esStaff,
	contarTicketsActivos,
	registrarTicketActivo,
	eliminarTicketActivo
};
