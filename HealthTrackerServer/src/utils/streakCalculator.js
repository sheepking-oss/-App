const dateUtils = require('./dateUtils');
const { CheckInRecord, User, Achievement } = require('../models');
const { Op } = require('sequelize');

class StreakCalculator {
    constructor() {
        this.achievementRules = [
            { type: 'streak_7', days: 7, title: '周打卡达人', desc: '连续打卡7天', points: 70 },
            { type: 'streak_14', days: 14, title: '双周达人', desc: '连续打卡14天', points: 140 },
            { type: 'streak_30', days: 30, title: '月度达人', desc: '连续打卡30天', points: 300 },
            { type: 'streak_90', days: 90, title: '季度达人', desc: '连续打卡90天', points: 900 },
            { type: 'streak_365', days: 365, title: '年度达人', desc: '连续打卡365天', points: 3650 },
        ];
    }

    async calculateCurrentStreak(userId, referenceDate = null) {
        const checkIns = await CheckInRecord.findAll({
            where: { userId },
            attributes: ['checkInDate'],
            order: [['checkInDate', 'DESC']],
        });

        if (checkIns.length === 0) {
            return {
                currentStreak: 0,
                longestStreak: 0,
                lastCheckInDate: null,
                brokenAt: null,
            };
        }

        const dates = checkIns.map(c => c.checkInDate).sort().reverse();
        const today = referenceDate || dateUtils.getTodayString();
        const yesterday = dateUtils.subtractDays(today, 1);

        const todayCheckIn = dates.some(d => dateUtils.isSameDay(d, today));
        const yesterdayCheckIn = dates.some(d => dateUtils.isSameDay(d, yesterday));

        let currentStreak = 0;
        let longestStreak = 0;
        let tempStreak = 0;
        let brokenAt = null;
        let foundBreak = false;

        let startDate = null;
        if (todayCheckIn) {
            startDate = today;
        } else if (yesterdayCheckIn) {
            startDate = yesterday;
        }

        if (startDate) {
            currentStreak = 1;
            let checkDate = dateUtils.subtractDays(startDate, 1);
            
            while (dates.some(d => dateUtils.isSameDay(d, checkDate))) {
                currentStreak++;
                checkDate = dateUtils.subtractDays(checkDate, 1);
            }
        }

        const sortedAsc = [...dates].sort();
        let longestTemp = 1;
        for (let i = 1; i < sortedAsc.length; i++) {
            const daysDiff = dateUtils.daysBetween(sortedAsc[i-1], sortedAsc[i]);
            if (daysDiff === 1) {
                longestTemp++;
                if (longestTemp > longestStreak) {
                    longestStreak = longestTemp;
                }
            } else {
                longestTemp = 1;
            }
        }
        if (dates.length >= 1 && longestStreak === 0) {
            longestStreak = 1;
        }
        
        let expectedDate = today;
        for (let i = 0; i < dates.length; i++) {
            const checkInDate = dates[i];

            if (dateUtils.isSameDay(checkInDate, expectedDate)) {
                expectedDate = dateUtils.subtractDays(expectedDate, 1);
            }
            else if (dateUtils.isDateBefore(checkInDate, expectedDate)) {
                const daysDiff = dateUtils.daysBetween(expectedDate, checkInDate);
                
                if (daysDiff > 1) {
                    if (!foundBreak && i > 0) {
                        brokenAt = expectedDate;
                        foundBreak = true;
                    }
                }
                expectedDate = dateUtils.subtractDays(checkInDate, 1);
            }
        }

        return {
            currentStreak,
            longestStreak,
            lastCheckInDate: dates[0],
            brokenAt,
        };
    }

    async calculateStreakAfterCheckIn(userId, checkInDate) {
        const existingCheckIns = await CheckInRecord.findAll({
            where: { userId },
            attributes: ['checkInDate'],
            order: [['checkInDate', 'DESC']],
        });

        const dates = existingCheckIns.map(c => c.checkInDate);
        
        if (!dates.includes(checkInDate)) {
            dates.push(checkInDate);
        }

        const sortedDates = dates.sort().reverse();
        const today = dateUtils.getTodayString();

        let currentStreak = 0;
        let longestStreak = 0;
        let tempStreak = 0;
        let expectedDate = today;

        let checkInIndex = sortedDates.findIndex(d => dateUtils.isSameDay(d, checkInDate));
        if (checkInIndex === -1) {
            checkInIndex = 0;
        }

        for (let i = 0; i < sortedDates.length; i++) {
            const date = sortedDates[i];

            if (dateUtils.isSameDay(date, expectedDate)) {
                tempStreak++;
                if (i === 0 || dateUtils.isSameDay(date, checkInDate)) {
                    currentStreak = tempStreak;
                }
                if (tempStreak > longestStreak) {
                    longestStreak = tempStreak;
                }
                expectedDate = dateUtils.subtractDays(expectedDate, 1);
            }
            else if (dateUtils.isDateBefore(date, expectedDate)) {
                const daysDiff = dateUtils.daysBetween(expectedDate, date);
                
                if (daysDiff > 1) {
                    if (dateUtils.isSameDay(date, checkInDate)) {
                        if (i === 0 && !dateUtils.isSameDay(date, today)) {
                            if (dateUtils.isYesterday(date)) {
                                currentStreak = 1;
                                tempStreak = 1;
                            }
                            else {
                                currentStreak = 1;
                                tempStreak = 1;
                            }
                        }
                        else {
                            tempStreak = 1;
                        }
                    }
                    else {
                        tempStreak = 1;
                    }
                }
                else {
                    tempStreak++;
                    if (dateUtils.isSameDay(date, checkInDate)) {
                        currentStreak = tempStreak;
                    }
                }
                
                if (tempStreak > longestStreak) {
                    longestStreak = tempStreak;
                }
                expectedDate = dateUtils.subtractDays(date, 1);
            }
        }

        return {
            currentStreak,
            longestStreak,
        };
    }

    async canMakeupCheckIn(userId, targetDate) {
        const today = dateUtils.getTodayString();

        if (dateUtils.isDateAfter(targetDate, today)) {
            return {
                canMakeup: false,
                reason: '不能补签未来日期',
                code: 'FUTURE_DATE',
            };
        }

        if (dateUtils.isSameDay(targetDate, today)) {
            return {
                canMakeup: false,
                reason: '今日打卡无需补签',
                code: 'TODAY_DATE',
            };
        }

        const existingCheckIn = await CheckInRecord.findOne({
            where: { userId, checkInDate: targetDate },
        });

        if (existingCheckIn) {
            return {
                canMakeup: false,
                reason: '该日期已有打卡记录',
                code: 'ALREADY_EXISTS',
                existingRecord: existingCheckIn,
            };
        }

        const daysDiff = dateUtils.daysBetween(today, targetDate);
        
        const maxMakeupDays = 7;
        if (daysDiff > maxMakeupDays) {
            return {
                canMakeup: false,
                reason: `补签时间已过，最多允许补签过去 ${maxMakeupDays} 天`,
                code: 'EXPIRED',
                maxDays: maxMakeupDays,
            };
        }

        return {
            canMakeup: true,
            reason: '可以补签',
            code: 'ALLOWED',
            daysAgo: daysDiff,
        };
    }

    async processMakeupCheckIn(userId, checkInDate, checkInData) {
        const validation = await this.canMakeupCheckIn(userId, checkInDate);
        
        if (!validation.canMakeup) {
            return {
                success: false,
                ...validation,
            };
        }

        const existingCheckIns = await CheckInRecord.findAll({
            where: { userId },
            attributes: ['checkInDate'],
            order: [['checkInDate', 'DESC']],
        });

        const checkIn = await CheckInRecord.create({
            userId,
            checkInDate,
            checkInTime: dateUtils.formatTime(new Date()),
            ...checkInData,
            isSynced: true,
            isMakeup: true,
            makeupAt: new Date(),
        });

        const streakInfo = await this.recalculateStreakAfterMakeup(userId, checkInDate);

        return {
            success: true,
            checkIn,
            streakInfo,
            isMakeup: true,
            daysAgo: validation.daysAgo,
        };
    }

    async recalculateStreakAfterMakeup(userId, makeupDate) {
        const user = await User.findByPk(userId);
        if (!user) {
            return null;
        }

        const streakData = await this.calculateCurrentStreak(userId);

        const updateData = {
            streak: streakData.currentStreak,
            lastCheckInDate: streakData.lastCheckInDate || user.lastCheckInDate,
        };

        if (streakData.longestStreak > user.longestStreak) {
            updateData.longestStreak = streakData.longestStreak;
        }

        await user.update(updateData);

        const newAchievements = await this.checkStreakAchievements(
            userId,
            streakData.currentStreak,
            user.streak
        );

        return {
            currentStreak: streakData.currentStreak,
            longestStreak: Math.max(streakData.longestStreak, user.longestStreak),
            newAchievements,
        };
    }

    async checkStreakAchievements(userId, newStreak, oldStreak) {
        const achievements = [];

        for (const rule of this.achievementRules) {
            if (newStreak >= rule.days && oldStreak < rule.days) {
                const existing = await Achievement.findOne({
                    where: { userId, achievementType: rule.type },
                });

                if (!existing) {
                    const achievement = await Achievement.create({
                        userId,
                        achievementType: rule.type,
                        title: rule.title,
                        description: rule.desc,
                        points: rule.points,
                        isNew: true,
                    });
                    achievements.push(achievement);
                }
            }
        }

        return achievements;
    }

    async updateUserStreakOnCheckIn(userId, checkInDate) {
        const user = await User.findByPk(userId);
        if (!user) {
            return null;
        }

        const streakInfo = await this.calculateStreakAfterCheckIn(userId, checkInDate);

        const updateData = {
            streak: streakInfo.currentStreak,
            totalCheckIns: user.totalCheckIns + 1,
            lastCheckInDate: checkInDate,
        };

        if (streakInfo.longestStreak > user.longestStreak) {
            updateData.longestStreak = streakInfo.longestStreak;
        }

        await user.update(updateData);

        const newAchievements = await this.checkStreakAchievements(
            userId,
            streakInfo.currentStreak,
            user.streak
        );

        return {
            user: {
                ...user.toJSON(),
                ...updateData,
            },
            streakInfo,
            newAchievements,
        };
    }

    getStreakDisplayInfo(currentStreak, longestStreak) {
        let status = 'normal';
        let message = '';

        if (currentStreak === 0) {
            status = 'needs_improvement';
            message = '开始你的打卡之旅吧！';
        } else if (currentStreak < 7) {
            status = 'good_start';
            message = `加油！再坚持 ${7 - currentStreak} 天即可获得周打卡达人成就！`;
        } else if (currentStreak < 14) {
            status = 'good';
            message = `太棒了！再坚持 ${14 - currentStreak} 天即可获得双周达人成就！`;
        } else if (currentStreak < 30) {
            status = 'excellent';
            message = `非常棒！再坚持 ${30 - currentStreak} 天即可获得月度达人成就！`;
        } else {
            status = 'amazing';
            message = '太厉害了！继续保持这个势头！';
        }

        const nextMilestone = this.achievementRules.find(r => r.days > currentStreak);
        
        return {
            currentStreak,
            longestStreak,
            status,
            message,
            nextMilestone: nextMilestone ? {
                days: nextMilestone.days,
                title: nextMilestone.title,
                daysRemaining: nextMilestone.days - currentStreak,
            } : null,
        };
    }
}

module.exports = new StreakCalculator();
