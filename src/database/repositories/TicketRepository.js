const { getDatabase } = require('../connection');

class TicketRepository {
    static crearTicket({ ticketId, creatorDiscordId, channelId, ticketType = 'other', formData = {} }) {
        const db = getDatabase();
        return db.prepare(`
            INSERT INTO tickets (ticket_id, creator_discord_id, channel_id, ticket_type, form_data)
            VALUES (?, ?, ?, ?, ?)
        `).run(ticketId, creatorDiscordId, channelId, ticketType, JSON.stringify(formData));
    }

    static obtenerPorTicketId(ticketId) {
        const db = getDatabase();
        return db.prepare('SELECT * FROM tickets WHERE ticket_id = ?').get(ticketId) || null;
    }

    static obtenerTicketsAbiertos() {
        const db = getDatabase();
        return db.prepare('SELECT * FROM tickets WHERE closed_at IS NULL').all();
    }

    static contarTicketsAbiertos(creatorDiscordId) {
        const db = getDatabase();
        return db.prepare(`
            SELECT COUNT(*) AS total
            FROM tickets
            WHERE creator_discord_id = ? AND closed_at IS NULL
        `).get(creatorDiscordId).total;
    }

    static guardarPanel({ guildId, channelId, messageId }) {
        const db = getDatabase();
        return db.prepare(`
            INSERT OR IGNORE INTO ticket_panels (guild_id, channel_id, message_id)
            VALUES (?, ?, ?)
        `).run(guildId, channelId, messageId);
    }

    static cerrarTicket({ ticketId, closedByDiscordId, transcriptPath }) {
        const db = getDatabase();
        return db.prepare(`
            UPDATE tickets
            SET closed_by_discord_id = ?, transcript_path = ?, closed_at = datetime('now')
            WHERE ticket_id = ? AND closed_at IS NULL
        `).run(closedByDiscordId, transcriptPath, ticketId);
    }
}

module.exports = TicketRepository;
