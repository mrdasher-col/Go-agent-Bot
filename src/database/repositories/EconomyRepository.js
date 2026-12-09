const { getDatabase } = require('../connection');
const UserRepository = require('./UserRepository');

class EconomyRepository {
    static getEconomy(discordId) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        
        let stmt = db.prepare('SELECT * FROM economy WHERE user_id = ?');
        let economy = stmt.get(user.id);
        
        if (!economy) {
            db.prepare('INSERT INTO economy (user_id) VALUES (?)').run(user.id);
            economy = stmt.get(user.id);
        }
        
        return {
            balance: economy.balance,
            bank: economy.bank,
            totalEarned: economy.total_earned,
            totalSpent: economy.total_spent
        };
    }

    static addBalance(discordId, amount) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        
        const transaction = db.transaction(() => {
            // ensure economy exists
            this.getEconomy(discordId);
            const stmt = db.prepare('UPDATE economy SET balance = balance + ?, total_earned = total_earned + ? WHERE user_id = ?');
            stmt.run(amount, amount, user.id);
        });
        
        transaction();
    }

    static subtractBalance(discordId, amount) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        
        const transaction = db.transaction(() => {
            this.getEconomy(discordId);
            const current = db.prepare('SELECT balance FROM economy WHERE user_id = ?').get(user.id);
            if (current.balance < amount) {
                return false;
            }
            
            const stmt = db.prepare('UPDATE economy SET balance = balance - ?, total_spent = total_spent + ? WHERE user_id = ?');
            stmt.run(amount, amount, user.id);
            return true;
        });
        
        return transaction();
    }

    static transfer(fromDiscordId, toDiscordId, amount) {
        const db = getDatabase();
        const fromUser = UserRepository.getOrCreate(fromDiscordId);
        const toUser = UserRepository.getOrCreate(toDiscordId);
        
        if (amount <= 0) return { success: false, error: 'Amount must be greater than 0' };

        const transaction = db.transaction(() => {
            this.getEconomy(fromDiscordId);
            this.getEconomy(toDiscordId);
            
            const current = db.prepare('SELECT balance FROM economy WHERE user_id = ?').get(fromUser.id);
            if (current.balance < amount) {
                return { success: false, error: 'Insufficient balance' };
            }
            
            // Subtract from sender
            db.prepare('UPDATE economy SET balance = balance - ?, total_spent = total_spent + ? WHERE user_id = ?').run(amount, amount, fromUser.id);
            
            // Add to receiver
            db.prepare('UPDATE economy SET balance = balance + ?, total_earned = total_earned + ? WHERE user_id = ?').run(amount, amount, toUser.id);
            
            // Log transaction
            db.prepare('INSERT INTO transactions (from_user_id, to_user_id, amount, type, description) VALUES (?, ?, ?, ?, ?)')
              .run(fromUser.id, toUser.id, amount, 'transfer', 'User to user transfer');
              
            return { success: true };
        });
        
        return transaction();
    }

    static getLeaderboard(limit = 10) {
        const db = getDatabase();
        const stmt = db.prepare(`
            SELECT u.discord_id, (e.balance + e.bank) as total_wealth
            FROM economy e
            JOIN users u ON e.user_id = u.id
            ORDER BY total_wealth DESC
            LIMIT ?
        `);
        return stmt.all(limit);
    }
}

module.exports = EconomyRepository;
