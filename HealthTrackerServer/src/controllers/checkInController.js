const { Op } = require('sequelize');
const { CheckInRecord, User, Goal, Achievement } = require('../models');
const dateUtils = require('../utils/dateUtils');
const streakCalculator = require('../utils/streakCalculator');

const validateCheckInDate = (checkInDate) => {
    if (!checkInDate) {
        return {
            valid: true,
            date: dateUtils.getTodayString(),
            isToday: true,
        };
    }

    if (!dateUtils.isDateValid(checkInDate)) {
        return {
            valid: false,
            error: '日期格式无效，应为 YYYY-MM-DD',
            code: 'INVALID_DATE_FORMAT',
        };
    }

    const today = dateUtils.getTodayString();
    const isToday = dateUtils.isSameDay(checkInDate, today);
    const isFuture = dateUtils.isDateAfter(checkInDate, today);

    if (isFuture) {
        return {
            valid: false,
            error: '不能打卡未来日期',
            code: 'FUTURE_DATE',
        };
    }

    return {
        valid: true,
        date: checkInDate,
        isToday,
        isPast: !isToday,
    };
};

const createCheckIn = async (req, res) => {
    try {
        const userId = req.user.id;
        const {
            checkInDate,
            checkInTime,
            water,
            weight,
            steps,
            sleepHours,
            mood,
            notes,
            clientId,
        } = req.body;

        const dateValidation = validateCheckInDate(checkInDate);
        
        if (!dateValidation.valid) {
            return res.status(400).json({
                success: false,
                message: dateValidation.error,
                error: dateValidation.code,
            });
        }

        const targetDate = dateValidation.date;
        const time = checkInTime || dateUtils.formatTime(new Date());

        if (dateValidation.isPast) {
            return res.status(400).json({
                success: false,
                message: '过去日期请使用补签功能',
                error: 'USE_MAKEUP_API',
                canMakeup: true,
            });
        }

        const existingRecord = await CheckInRecord.findOne({
            where: { userId, checkInDate: targetDate },
        });

        if (existingRecord) {
            return res.status(409).json({
                success: false,
                message: '今日已打卡',
                error: 'ALREADY_CHECKED_IN',
                checkIn: existingRecord,
            });
        }

        if (clientId) {
            const existingByClientId = await CheckInRecord.findOne({
                where: { userId, clientId },
            });
            if (existingByClientId) {
                return res.status(200).json({
                    success: true,
                    message: '打卡记录已存在',
                    data: { 
                        checkIn: existingByClientId, 
                        newAchievements: [],
                        streakInfo: {
                            currentStreak: req.user.streak || 0,
                            longestStreak: req.user.longestStreak || 0,
                        }
                    },
                });
            }
        }

        const userGoals = await Goal.findAll({
            where: { userId, isActive: true, isDaily: true },
        });

        const goalMap = {};
        userGoals.forEach(goal => {
            goalMap[goal.goalType] = goal.targetValue;
        });

        const checkInData = {
            userId,
            checkInDate: targetDate,
            checkInTime: time,
            water: water || 0,
            waterCompleted: (water || 0) >= (goalMap.water || 2000),
            weight,
            steps: steps || 0,
            stepsCompleted: (steps || 0) >= (goalMap.steps || 8000),
            sleepHours: sleepHours || 0,
            sleepCompleted: (sleepHours || 0) >= (goalMap.sleep || 8),
            mood,
            notes,
            isSynced: true,
            isMakeup: false,
            clientId,
        };

        const checkIn = await CheckInRecord.create(checkInData);

        const streakResult = await streakCalculator.updateUserStreakOnCheckIn(userId, targetDate);

        const streakDisplay = streakCalculator.getStreakDisplayInfo(
            streakResult.streakInfo.currentStreak,
            streakResult.streakInfo.longestStreak
        );

        res.status(201).json({
            success: true,
            message: '打卡成功',
            data: {
                checkIn,
                streakInfo: {
                    currentStreak: streakResult.streakInfo.currentStreak,
                    longestStreak: streakResult.streakInfo.longestStreak,
                    display: streakDisplay,
                },
                newAchievements: streakResult.newAchievements || [],
            },
        });
    } catch (error) {
        console.error('打卡错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

const makeupCheckIn = async (req, res) => {
    try {
        const userId = req.user.id;
        const {
            checkInDate,
            checkInTime,
            water,
            weight,
            steps,
            sleepHours,
            mood,
            notes,
            clientId,
        } = req.body;

        if (!checkInDate) {
            return res.status(400).json({
                success: false,
                message: '请指定补签日期',
                error: 'MISSING_DATE',
            });
        }

        if (!dateUtils.isDateValid(checkInDate)) {
            return res.status(400).json({
                success: false,
                message: '日期格式无效，应为 YYYY-MM-DD',
                error: 'INVALID_DATE_FORMAT',
            });
        }

        const canMakeupResult = await streakCalculator.canMakeupCheckIn(userId, checkInDate);

        if (!canMakeupResult.canMakeup) {
            return res.status(400).json({
                success: false,
                message: canMakeupResult.reason,
                error: canMakeupResult.code,
                ...canMakeupResult,
            });
        }

        const userGoals = await Goal.findAll({
            where: { userId, isActive: true, isDaily: true },
        });

        const goalMap = {};
        userGoals.forEach(goal => {
            goalMap[goal.goalType] = goal.targetValue;
        });

        const checkInData = {
            water: water || 0,
            waterCompleted: (water || 0) >= (goalMap.water || 2000),
            weight,
            steps: steps || 0,
            stepsCompleted: (steps || 0) >= (goalMap.steps || 8000),
            sleepHours: sleepHours || 0,
            sleepCompleted: (sleepHours || 0) >= (goalMap.sleep || 8),
            mood,
            notes,
            isSynced: true,
            clientId,
        };

        const result = await streakCalculator.processMakeupCheckIn(
            userId,
            checkInDate,
            checkInData
        );

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: result.reason,
                error: result.code,
            });
        }

        const streakDisplay = streakCalculator.getStreakDisplayInfo(
            result.streakInfo.currentStreak,
            result.streakInfo.longestStreak
        );

        res.status(201).json({
            success: true,
            message: '补签成功',
            data: {
                checkIn: result.checkIn,
                isMakeup: true,
                daysAgo: result.daysAgo,
                streakInfo: {
                    currentStreak: result.streakInfo.currentStreak,
                    longestStreak: result.streakInfo.longestStreak,
                    display: streakDisplay,
                },
                newAchievements: result.streakInfo.newAchievements || [],
            },
        });
    } catch (error) {
        console.error('补签错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

const checkMakeupEligibility = async (req, res) => {
    try {
        const userId = req.user.id;
        const { date } = req.params;

        if (!date) {
            return res.status(400).json({
                success: false,
                message: '请指定日期',
                error: 'MISSING_DATE',
            });
        }

        if (!dateUtils.isDateValid(date)) {
            return res.status(400).json({
                success: false,
                message: '日期格式无效，应为 YYYY-MM-DD',
                error: 'INVALID_DATE_FORMAT',
            });
        }

        const result = await streakCalculator.canMakeupCheckIn(userId, date);

        res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error('检查补签资格错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

const getCurrentStreak = async (req, res) => {
    try {
        const userId = req.user.id;

        const streakData = await streakCalculator.calculateCurrentStreak(userId);

        const streakDisplay = streakCalculator.getStreakDisplayInfo(
            streakData.currentStreak,
            streakData.longestStreak
        );

        res.status(200).json({
            success: true,
            data: {
                currentStreak: streakData.currentStreak,
                longestStreak: streakData.longestStreak,
                lastCheckInDate: streakData.lastCheckInDate,
                brokenAt: streakData.brokenAt,
                display: streakDisplay,
            },
        });
    } catch (error) {
        console.error('获取连续打卡错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

const updateCheckIn = async (req, res) => {
    try {
        const userId = req.user.id;
        const { id } = req.params;
        const updateData = req.body;

        const checkIn = await CheckInRecord.findOne({
            where: { id, userId },
        });

        if (!checkIn) {
            return res.status(404).json({
                success: false,
                message: '打卡记录不存在',
                error: 'RECORD_NOT_FOUND',
            });
        }

        if (updateData.water !== undefined || updateData.steps !== undefined || updateData.sleepHours !== undefined) {
            const userGoals = await Goal.findAll({
                where: { userId, isActive: true, isDaily: true },
            });

            const goalMap = {};
            userGoals.forEach(goal => {
                goalMap[goal.goalType] = goal.targetValue;
            });

            if (updateData.water !== undefined) {
                updateData.waterCompleted = updateData.water >= (goalMap.water || 2000);
            }
            if (updateData.steps !== undefined) {
                updateData.stepsCompleted = updateData.steps >= (goalMap.steps || 8000);
            }
            if (updateData.sleepHours !== undefined) {
                updateData.sleepCompleted = updateData.sleepHours >= (goalMap.sleep || 8);
            }
        }

        delete updateData.id;
        delete updateData.userId;
        delete updateData.checkInDate;
        delete updateData.isMakeup;
        delete updateData.makeupAt;

        await checkIn.update(updateData);

        res.status(200).json({
            success: true,
            message: '更新成功',
            data: { checkIn: { ...checkIn.toJSON(), ...updateData } },
        });
    } catch (error) {
        console.error('更新打卡记录错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

const getCheckInByDate = async (req, res) => {
    try {
        const userId = req.user.id;
        const { date } = req.params;

        if (!dateUtils.isDateValid(date)) {
            return res.status(400).json({
                success: false,
                message: '日期格式无效',
                error: 'INVALID_DATE_FORMAT',
            });
        }

        const checkIn = await CheckInRecord.findOne({
            where: { userId, checkInDate: date },
        });

        res.status(200).json({
            success: true,
            data: { checkIn },
        });
    } catch (error) {
        console.error('获取打卡记录错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

const getCheckInsByRange = async (req, res) => {
    try {
        const userId = req.user.id;
        const { startDate, endDate } = req.query;

        if (!startDate || !endDate) {
            return res.status(400).json({
                success: false,
                message: '请提供开始和结束日期',
                error: 'MISSING_PARAMS',
            });
        }

        if (!dateUtils.isDateValid(startDate) || !dateUtils.isDateValid(endDate)) {
            return res.status(400).json({
                success: false,
                message: '日期格式无效',
                error: 'INVALID_DATE_FORMAT',
            });
        }

        const checkIns = await CheckInRecord.findAll({
            where: {
                userId,
                checkInDate: {
                    [Op.between]: [startDate, endDate],
                },
            },
            order: [['checkInDate', 'ASC']],
        });

        res.status(200).json({
            success: true,
            data: { checkIns },
        });
    } catch (error) {
        console.error('获取打卡记录范围错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

const getCalendarData = async (req, res) => {
    try {
        const userId = req.user.id;
        const { year, month } = req.query;

        if (!year || !month) {
            return res.status(400).json({
                success: false,
                message: '请提供年份和月份',
                error: 'MISSING_PARAMS',
            });
        }

        const monthDates = dateUtils.getMonthDates(parseInt(year), parseInt(month));
        const startDate = monthDates[0];
        const endDate = monthDates[monthDates.length - 1];

        const checkIns = await CheckInRecord.findAll({
            where: {
                userId,
                checkInDate: {
                    [Op.between]: [startDate, endDate],
                },
            },
            attributes: ['checkInDate', 'waterCompleted', 'stepsCompleted', 'sleepCompleted', 'isMakeup'],
        });

        const calendarData = {};
        checkIns.forEach(checkIn => {
            const completedCount = [checkIn.waterCompleted, checkIn.stepsCompleted, checkIn.sleepCompleted]
                .filter(Boolean).length;
            
            let status = 'partial';
            if (completedCount === 3) status = 'complete';
            else if (completedCount === 0) status = 'incomplete';

            calendarData[checkIn.checkInDate] = {
                hasCheckIn: true,
                status,
                completedGoals: completedCount,
                totalGoals: 3,
                isMakeup: checkIn.isMakeup,
            };
        });

        const today = dateUtils.getTodayString();
        const makeupEligibleDates = [];
        for (let i = 1; i <= 7; i++) {
            const pastDate = dateUtils.subtractDays(today, i);
            if (monthDates.includes(pastDate) && !calendarData[pastDate]) {
                makeupEligibleDates.push(pastDate);
            }
        }

        res.status(200).json({
            success: true,
            data: {
                year: parseInt(year),
                month: parseInt(month),
                startDate,
                endDate,
                records: calendarData,
                makeupEligibleDates,
                today,
            },
        });
    } catch (error) {
        console.error('获取日历数据错误:', error);
        res.status(500).json({
            success: false,
            message: '服务器错误',
            error: 'SERVER_ERROR',
        });
    }
};

module.exports = {
    createCheckIn,
    makeupCheckIn,
    checkMakeupEligibility,
    getCurrentStreak,
    updateCheckIn,
    getCheckInByDate,
    getCheckInsByRange,
    getCalendarData,
};
