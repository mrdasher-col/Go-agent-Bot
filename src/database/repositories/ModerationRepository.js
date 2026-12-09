const { getDatabase } = require('../connection');

class ModerationRepository {
    static logAction({ moderatorDiscordId, targetDiscordId, action, reason }) {
        const db = getDatabase();
        const stmt = db.prepare(`
            INSERT INTO moderation_logs (moderator_discord_id, target_discord_id, action, reason)
            VALUES (?, ?, ?, ?)
        `);
        stmt.run(moderatorDiscordId, targetDiscordId, action, reason);
    }

    static getByTarget(targetDiscordId, limit = 20) {
        const db = getDatabase();
        const stmt = db.prepare(`
            SELECT * FROM moderation_logs
            WHERE target_discord_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        `);
        return stmt.all(targetDiscordId, limit);
    }

    static getByModerator(moderatorDiscordId, limit = 20) {
        const db = getDatabase();
        const stmt = db.prepare(`
            SELECT * FROM moderation_logs
            WHERE moderator_discord_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        `);
        return stmt.all(moderatorDiscordId, limit);
    }

    static getByTargetAndAction(targetDiscordId, action, limit = 50) {
        const db = getDatabase();
        const stmt = db.prepare(`
            SELECT * FROM moderation_logs
            WHERE target_discord_id = ? AND action = ?
            ORDER BY created_at DESC
            LIMIT ?
        `);
        return stmt.all(targetDiscordId, action, limit);
    }

    static deleteByTargetAndAction(targetDiscordId, action) {
        const db = getDatabase();
        const stmt = db.prepare(`
            DELETE FROM moderation_logs
            WHERE target_discord_id = ? AND action = ?
        `);
        return stmt.run(targetDiscordId, action);
    }
}

module.exports = ModerationRepository;
