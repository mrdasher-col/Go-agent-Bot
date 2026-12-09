const { getDatabase } = require('../connection');
const UserRepository = require('./UserRepository');
const EconomyRepository = require('./EconomyRepository');

function timestampUtc(value) {
    return value ? new Date(`${value.replace(' ', 'T')}Z`) : new Date(0);
}

class DailyRewardRepository {
    static getOrCreateRecord(userId) {
        const db = getDatabase();
        let record = db.prepare('SELECT * FROM daily_rewards WHERE user_id = ?').get(userId);
        if (!record) {
            db.prepare('INSERT INTO daily_rewards (user_id) VALUES (?)').run(userId);
            record = db.prepare('SELECT * FROM daily_rewards WHERE user_id = ?').get(userId);
        }
        return record;
    }

    static getDailyInfo(discordId) {
        const user = UserRepository.getOrCreate(discordId);
        const record = this.getOrCreateRecord(user.id);
        
        let streak = record.daily_streak;
        if (record.last_daily_claim) {
            const lastClaim = timestampUtc(record.last_daily_claim);
            const now = new Date();
            const hoursDiff = (now - lastClaim) / (1000 * 60 * 60);
            if (hoursDiff > 48) {
                streak = 0;
            }
        }
        
        return {
            lastClaim: record.last_daily_claim,
            streak: streak,
            highestStreak: record.highest_daily_streak
        };
    }

    static claimDaily(discordId, rewardAmount, cooldownMs = 24 * 60 * 60 * 1000, resetThresholdMs = 48 * 60 * 60 * 1000) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        
        const transaction = db.transaction(() => {
            const record = this.getOrCreateRecord(user.id);
            const lastClaim = timestampUtc(record.last_daily_claim).getTime();
            const now = Date.now();

            if (record.last_daily_claim && now - lastClaim < cooldownMs) {
                return null;
            }

            const currentStreak = record.last_daily_claim && now - lastClaim > resetThresholdMs
                ? 0
                : record.daily_streak;
            const newStreak = currentStreak + 1;
            const newHighest = Math.max(record.highest_daily_streak, newStreak);
            
            db.prepare(`
                UPDATE daily_rewards 
                SET last_daily_claim = datetime('now'), daily_streak = ?, highest_daily_streak = ? 
                WHERE user_id = ?
            `).run(newStreak, newHighest, user.id);
            
            EconomyRepository.addBalance(discordId, rewardAmount);
            
            return this.getOrCreateRecord(user.id);
        });
        
        return transaction();
    }

    static getWeeklyInfo(discordId) {
        const user = UserRepository.getOrCreate(discordId);
        const record = this.getOrCreateRecord(user.id);
        return { lastWeeklyClaim: record.last_weekly_claim };
    }

    static claimWeekly(discordId, rewardAmount, cooldownMs = 7 * 24 * 60 * 60 * 1000) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        
        const transaction = db.transaction(() => {
            const record = this.getOrCreateRecord(user.id);
            const lastClaim = timestampUtc(record.last_weekly_claim).getTime();
            if (record.last_weekly_claim && Date.now() - lastClaim < cooldownMs) {
                return false;
            }

            db.prepare(`UPDATE daily_rewards SET last_weekly_claim = datetime('now') WHERE user_id = ?`).run(user.id);
            EconomyRepository.addBalance(discordId, rewardAmount);
            return true;
        });
        
        return transaction();
    }

    static getWorkInfo(discordId) {
        const user = UserRepository.getOrCreate(discordId);
        const record = this.getOrCreateRecord(user.id);
        return { lastWorkClaim: record.last_work_claim };
    }

    static claimWork(discordId, rewardAmount, cooldownMs) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        
        const transaction = db.transaction(() => {
            const record = this.getOrCreateRecord(user.id);
            const lastClaim = timestampUtc(record.last_work_claim).getTime();
            if (record.last_work_claim && Date.now() - lastClaim < cooldownMs) {
                return false;
            }

            db.prepare(`UPDATE daily_rewards SET last_work_claim = datetime('now') WHERE user_id = ?`).run(user.id);
            EconomyRepository.addBalance(discordId, rewardAmount);
            return true;
        });
        
        return transaction();
    }

    static resetStreak(discordId) {
        const db = getDatabase();
        const user = UserRepository.getOrCreate(discordId);
        db.prepare(`UPDATE daily_rewards SET daily_streak = 0 WHERE user_id = ?`).run(user.id);
    }
}

module.exports = DailyRewardRepository;
