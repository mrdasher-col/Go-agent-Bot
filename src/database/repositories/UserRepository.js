const { getDatabase } = require('../connection');

class UserRepository {
    static findByDiscordId(discordId) {
        const db = getDatabase();
        const stmt = db.prepare('SELECT * FROM users WHERE discord_id = ?');
        return stmt.get(discordId) || null;
    }

    static getOrCreate(discordId) {
        const db = getDatabase();
        let user = this.findByDiscordId(discordId);
        if (!user) {
            const stmt = db.prepare('INSERT INTO users (discord_id) VALUES (?)');
            const info = stmt.run(discordId);
            user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
        }
        return user;
    }
}

module.exports = UserRepository;
