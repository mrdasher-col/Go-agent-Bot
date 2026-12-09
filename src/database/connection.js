const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let dbInstance = null;

function getDatabase() {
    if (dbInstance) {
        return dbInstance;
    }

    const dbDir = path.join(__dirname, '../../data');
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }

    const dbPath = path.join(dbDir, 'bot.sqlite');
    dbInstance = new Database(dbPath);

    // Enable WAL mode for better concurrent reads
    dbInstance.pragma('journal_mode = WAL');

    // Run migrations on first connection
    require('./migrations/001_initial')(dbInstance);
    require('./migrations/002_ticket_forms')(dbInstance);

    return dbInstance;
}

module.exports = {
    getDatabase
};
