module.exports = function(db) {
    const columns = db.prepare('PRAGMA table_info(tickets)').all().map((column) => column.name);
    if (!columns.includes('ticket_type')) {
        db.exec("ALTER TABLE tickets ADD COLUMN ticket_type TEXT NOT NULL DEFAULT 'other'");
    }
    if (!columns.includes('form_data')) {
        db.exec('ALTER TABLE tickets ADD COLUMN form_data TEXT');
    }

    db.exec(`
        CREATE TABLE IF NOT EXISTS ticket_panels (
            guild_id TEXT NOT NULL,
            channel_id TEXT NOT NULL,
            message_id TEXT NOT NULL,
            created_at TEXT DEFAULT (datetime('now')),
            PRIMARY KEY (guild_id, channel_id, message_id)
        );
    `);
};
