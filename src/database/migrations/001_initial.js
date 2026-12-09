module.exports = function(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            discord_id TEXT UNIQUE NOT NULL,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS economy (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER UNIQUE REFERENCES users(id),
            balance INTEGER DEFAULT 0,
            bank INTEGER DEFAULT 0,
            total_earned INTEGER DEFAULT 0,
            total_spent INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS daily_rewards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER UNIQUE REFERENCES users(id),
            last_daily_claim TEXT,
            daily_streak INTEGER DEFAULT 0,
            highest_daily_streak INTEGER DEFAULT 0,
            last_weekly_claim TEXT,
            last_work_claim TEXT
        );

        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            from_user_id INTEGER REFERENCES users(id),
            to_user_id INTEGER REFERENCES users(id),
            amount INTEGER NOT NULL,
            type TEXT NOT NULL,
            description TEXT,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS moderation_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            moderator_discord_id TEXT NOT NULL,
            target_discord_id TEXT NOT NULL,
            action TEXT NOT NULL,
            reason TEXT,
            created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS tickets (
            ticket_id TEXT PRIMARY KEY,
            creator_discord_id TEXT NOT NULL,
            channel_id TEXT NOT NULL UNIQUE,
            closed_by_discord_id TEXT,
            transcript_path TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            closed_at TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_users_discord_id ON users(discord_id);
        CREATE INDEX IF NOT EXISTS idx_economy_user_id ON economy(user_id);
        CREATE INDEX IF NOT EXISTS idx_daily_rewards_user_id ON daily_rewards(user_id);
        CREATE INDEX IF NOT EXISTS idx_transactions_from_user_id ON transactions(from_user_id);
        CREATE INDEX IF NOT EXISTS idx_transactions_to_user_id ON transactions(to_user_id);
        CREATE INDEX IF NOT EXISTS idx_moderation_logs_target_discord_id ON moderation_logs(target_discord_id);
        CREATE INDEX IF NOT EXISTS idx_tickets_creator_open ON tickets(creator_discord_id, closed_at);
    `);
};
