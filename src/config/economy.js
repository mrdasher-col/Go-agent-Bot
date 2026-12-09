module.exports = {
    DAILY_REWARD: parseInt(process.env.DAILY_REWARD) || 500,
    DAILY_STREAK_BONUS: parseInt(process.env.DAILY_STREAK_BONUS) || 50,
    DAILY_MAX_REWARD: parseInt(process.env.DAILY_MAX_REWARD) || 2500,
    WEEKLY_REWARD: parseInt(process.env.WEEKLY_REWARD) || 5000,
    WORK_MIN_REWARD: parseInt(process.env.WORK_MIN_REWARD) || 100,
    WORK_MAX_REWARD: parseInt(process.env.WORK_MAX_REWARD) || 1000,
    WORK_COOLDOWN: parseInt(process.env.WORK_COOLDOWN) || 3600, // seconds
    CURRENCY_SYMBOL: process.env.ECONOMY_CURRENCY_SYMBOL || '$',
};
