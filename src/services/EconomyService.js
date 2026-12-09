const config = require('../config/economy');
const EconomyRepository = require('../database/repositories/EconomyRepository');
const DailyRewardRepository = require('../database/repositories/DailyRewardRepository');
const TransactionRepository = require('../database/repositories/TransactionRepository');

const trabajos = [
    'programador', 'diseñador', 'chef', 'mecánico', 'profesor',
    'médico', 'abogado', 'arquitecto', 'bombero', 'piloto',
    'fotógrafo', 'músico', 'jardinero', 'electricista', 'carpintero'
];

function timestampUtc(value) {
    return value ? new Date(`${value.replace(' ', 'T')}Z`) : new Date(0);
}

class EconomyService {
    /**
     * Formatea milisegundos a texto legible (Xh Xm o Xm Xs)
     * @param {number} ms
     * @returns {string}
     */
    static formatTime(ms) {
        const hours = Math.floor(ms / (1000 * 60 * 60));
        const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((ms % (1000 * 60)) / 1000);

        if (hours > 0) return `${hours}h ${minutes}m`;
        if (minutes > 0) return `${minutes}m ${seconds}s`;
        return `${seconds}s`;
    }

    /**
     * Obtiene el balance de un usuario
     * @param {string} discordId
     * @returns {{ balance: number, bank: number, totalEarned: number, totalSpent: number }}
     */
    static getBalance(discordId) {
        return EconomyRepository.getEconomy(discordId);
    }

    /**
     * Reclama la recompensa diaria
     * @param {string} discordId
     * @returns {{ success: boolean, reward?: number, streak?: number, highestStreak?: number, nextClaimMs?: number, alreadyClaimed: boolean }}
     */
    static claimDaily(discordId) {
        const info = DailyRewardRepository.getDailyInfo(discordId);

        const now = new Date();
        const lastClaim = timestampUtc(info.lastClaim);
        const msSinceLastClaim = now.getTime() - lastClaim.getTime();
        const cooldownMs = 24 * 60 * 60 * 1000;

        // Verificar cooldown
        if (info.lastClaim && msSinceLastClaim < cooldownMs) {
            return {
                success: false,
                alreadyClaimed: true,
                nextClaimMs: cooldownMs - msSinceLastClaim
            };
        }

        // Calcular racha (se resetea si pasaron más de 48h)
        let currentStreak = info.streak;
        const resetThresholdMs = 48 * 60 * 60 * 1000;
        if (info.lastClaim && msSinceLastClaim > resetThresholdMs) {
            currentStreak = 0;
        }

        // Calcular recompensa con bonus de racha
        const streakBonus = currentStreak * config.DAILY_STREAK_BONUS;
        let totalReward = config.DAILY_REWARD + streakBonus;
        if (totalReward > config.DAILY_MAX_REWARD) {
            totalReward = config.DAILY_MAX_REWARD;
        }

        // Reclamar y actualizar base de datos (transaccional)
        const record = DailyRewardRepository.claimDaily(discordId, totalReward, cooldownMs, resetThresholdMs);
        if (!record) {
            const latestInfo = DailyRewardRepository.getDailyInfo(discordId);
            const latestClaim = timestampUtc(latestInfo.lastClaim).getTime();
            return {
                success: false,
                alreadyClaimed: true,
                nextClaimMs: Math.max(0, cooldownMs - (Date.now() - latestClaim))
            };
        }

        // Registrar transacción
        TransactionRepository.log(null, discordId, totalReward, 'DAILY', `Recompensa diaria (racha: ${currentStreak + 1})`);

        return {
            success: true,
            reward: totalReward,
            streak: currentStreak + 1,
            highestStreak: record.highest_daily_streak,
            alreadyClaimed: false
        };
    }

    /**
     * Reclama la recompensa semanal
     * @param {string} discordId
     * @returns {{ success: boolean, reward?: number, nextClaimMs?: number, alreadyClaimed: boolean }}
     */
    static claimWeekly(discordId) {
        const info = DailyRewardRepository.getWeeklyInfo(discordId);

        const now = new Date();
        const lastClaim = timestampUtc(info.lastWeeklyClaim);
        const msSinceLastClaim = now.getTime() - lastClaim.getTime();
        const cooldownMs = 7 * 24 * 60 * 60 * 1000;

        if (info.lastWeeklyClaim && msSinceLastClaim < cooldownMs) {
            return {
                success: false,
                alreadyClaimed: true,
                nextClaimMs: cooldownMs - msSinceLastClaim
            };
        }

        const totalReward = config.WEEKLY_REWARD;
        const claimed = DailyRewardRepository.claimWeekly(discordId, totalReward, cooldownMs);
        if (!claimed) {
            const latestInfo = DailyRewardRepository.getWeeklyInfo(discordId);
            const latestClaim = timestampUtc(latestInfo.lastWeeklyClaim).getTime();
            return {
                success: false,
                alreadyClaimed: true,
                nextClaimMs: Math.max(0, cooldownMs - (Date.now() - latestClaim))
            };
        }

        TransactionRepository.log(null, discordId, totalReward, 'WEEKLY', 'Recompensa semanal');

        return {
            success: true,
            reward: totalReward,
            alreadyClaimed: false
        };
    }

    /**
     * Realiza un trabajo y recibe recompensa aleatoria
     * @param {string} discordId
     * @returns {{ success: boolean, reward?: number, jobName?: string, onCooldown: boolean, remainingMs?: number }}
     */
    static doWork(discordId) {
        const info = DailyRewardRepository.getWorkInfo(discordId);

        const now = new Date();
        const lastWork = timestampUtc(info.lastWorkClaim);
        const msSinceLastWork = now.getTime() - lastWork.getTime();
        const cooldownMs = config.WORK_COOLDOWN * 1000;

        if (info.lastWorkClaim && msSinceLastWork < cooldownMs) {
            return {
                success: false,
                onCooldown: true,
                remainingMs: cooldownMs - msSinceLastWork
            };
        }

        const reward = Math.floor(
            Math.random() * (config.WORK_MAX_REWARD - config.WORK_MIN_REWARD + 1)
        ) + config.WORK_MIN_REWARD;

        const jobName = trabajos[Math.floor(Math.random() * trabajos.length)];

        const claimed = DailyRewardRepository.claimWork(discordId, reward, cooldownMs);
        if (!claimed) {
            const latestInfo = DailyRewardRepository.getWorkInfo(discordId);
            const latestClaim = timestampUtc(latestInfo.lastWorkClaim).getTime();
            return {
                success: false,
                onCooldown: true,
                remainingMs: Math.max(0, cooldownMs - (Date.now() - latestClaim))
            };
        }
        TransactionRepository.log(null, discordId, reward, 'WORK', `Trabajo como ${jobName}`);

        return {
            success: true,
            reward,
            jobName,
            onCooldown: false
        };
    }

    /**
     * Transfiere dinero entre dos usuarios (atómico)
     * @param {string} fromDiscordId
     * @param {string} toDiscordId
     * @param {number} amount
     * @returns {{ success: boolean, error?: string }}
     */
    static transfer(fromDiscordId, toDiscordId, amount) {
        if (amount <= 0) {
            return { success: false, error: 'La cantidad debe ser mayor a 0.' };
        }
        if (fromDiscordId === toDiscordId) {
            return { success: false, error: 'No puedes transferirte dinero a ti mismo.' };
        }

        // La transferencia es atómica dentro del repositorio (usa db.transaction())
        return EconomyRepository.transfer(fromDiscordId, toDiscordId, amount);
    }

    /**
     * Obtiene el ranking de economía
     * @param {number} limit
     * @returns {Array<{ discordId: string, total: number }>}
     */
    static getLeaderboard(limit = 10) {
        const rows = EconomyRepository.getLeaderboard(limit);
        return rows.map(r => ({
            discordId: r.discord_id,
            total: r.total_wealth
        }));
    }
}

module.exports = EconomyService;
