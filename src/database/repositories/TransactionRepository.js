const { getDatabase } = require('../connection');
const UserRepository = require('./UserRepository');

class TransactionRepository {
    static log(fromDiscordId, toDiscordId, amount, type, description) {
        const db = getDatabase();
        
        let fromUserId = null;
        if (fromDiscordId) {
            fromUserId = UserRepository.getOrCreate(fromDiscordId).id;
        }
        
        let toUserId = null;
        if (toDiscordId) {
            toUserId = UserRepository.getOrCreate(toDiscordId).id;
        }
        
        const stmt = db.prepare(`
            INSERT INTO transactions (from_user_id, to_user_id, amount, type, description)
            VALUES (?, ?, ?, ?, ?)
        `);
        stmt.run(fromUserId, toUserId, amount, type, description);
    }

    static getByUser(discordId, limit = 20) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        
        const stmt = db.prepare(`
            SELECT t.*, 
                   u1.discord_id as from_discord_id, 
                   u2.discord_id as to_discord_id
            FROM transactions t
            LEFT JOIN users u1 ON t.from_user_id = u1.id
            LEFT JOIN users u2 ON t.to_user_id = u2.id
            WHERE t.from_user_id = ? OR t.to_user_id = ?
            ORDER BY t.created_at DESC
            LIMIT ?
        `);
        return stmt.all(user.id, user.id, limit);
    }
}

module.exports = TransactionRepository;
