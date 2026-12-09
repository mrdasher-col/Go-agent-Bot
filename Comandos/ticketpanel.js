const {
	SlashCommandBuilder,
	PermissionFlagsBits,
	ChannelType,
	EmbedBuilder,
	ActionRowBuilder,
	StringSelectMenuBuilder,
	MessageFlags
} = require('discord.js');
const TicketRepository = require('../src/database/repositories/TicketRepository');

module.exports = {
	data: new SlashCommandBuilder()
		.setName('ticketpanel')
		.setDescription('Publica el panel de solicitudes con formularios por categoría.')
		.setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
		.addChannelOption((option) =>
			option
				.setName('canal')
				.setDescription('Canal donde se publicará el panel')
				.addChannelTypes(ChannelType.GuildText)
				.setRequired(false)
		),

	async execute(interaction) {
		const canal = interaction.options.getChannel('canal') || interaction.channel;
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		const embed = new EmbedBuilder()
			.setColor('#5865F2')
			.setTitle('Centro de solicitudes')
			.setDescription('Elige una opción. Te aparecerá un formulario para recopilar la información necesaria.')
			.addFields(
				{ name: 'Soporte', value: 'Ayuda con un problema o pregunta.', inline: true },
				{ name: 'Derechos de autor', value: 'Reporta contenido que infringe tus derechos.', inline: true },
				{ name: 'Reporte de usuario', value: 'Informa sobre el comportamiento de un usuario.', inline: true },
				{ name: 'Sugerencia', value: 'Propón una mejora para el servidor.', inline: true },
				{ name: 'Otro tema', value: 'Envía una solicitud de otro tipo.', inline: true }
			);
		const menu = new StringSelectMenuBuilder()
			.setCustomId('ticket_tipo_panel')
			.setPlaceholder('Selecciona el tipo de solicitud')
			.addOptions(
				{ label: 'Soporte', value: 'soporte', description: 'Ayuda con un problema o pregunta.' },
				{ label: 'Derechos de autor', value: 'derechos_autor', description: 'Reportar una infracción de derechos.' },
				{ label: 'Reporte de usuario', value: 'reporte_usuario', description: 'Reportar el comportamiento de alguien.' },
				{ label: 'Sugerencia', value: 'sugerencia', description: 'Proponer una mejora.' },
				{ label: 'Otro tema', value: 'otro', description: 'Enviar una solicitud diferente.' }
			);
		let panel;
		try {
			panel = await canal.send({
				embeds: [embed],
				components: [new ActionRowBuilder().addComponents(menu)]
			});
		} catch (error) {
			console.error('[TicketPanel] Error al publicar el panel:', error);
			return interaction.editReply('❌ No se pudo publicar el panel. Comprueba los permisos del bot en ese canal.');
		}

		try {
			TicketRepository.guardarPanel({
				guildId: interaction.guildId,
				channelId: canal.id,
				messageId: panel.id
			});
		} catch (error) {
			console.error('[TicketPanel] Error al guardar el panel:', error);
			await panel.delete().catch((deleteError) => {
				console.error('[TicketPanel] No se pudo retirar el panel sin registro:', deleteError.message);
			});
			return interaction.editReply('❌ No se pudo guardar el panel en la base de datos; no se dejó publicado.');
		}

		return interaction.editReply(`✅ Panel de solicitudes publicado en ${canal}.`);
	}
};
