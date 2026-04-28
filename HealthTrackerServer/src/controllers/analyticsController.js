const { spawn } = require('child_process');
const path = require('path');
const { sequelize } = require('../models');
const User = require('../models/User');
const CheckInRecord = require('../models/CheckInRecord');
const ExerciseRecord = require('../models/ExerciseRecord');
const streakCalculator = require('../utils/streakCalculator');
const dateUtils = require('../utils/dateUtils');

const ANALYZER_DIR = path.join(__dirname, '..', '..', '..', 'HealthAnalyzer');
const DEFAULT_WATER_GOAL = 2000;
const DEFAULT_STEPS_GOAL = 8000;
const DEFAULT_SLEEP_GOAL = 8;

const runPythonAnalysis = async (args) => {
  return new Promise((resolve, reject) => {
    const pythonArgs = ['realtime_analyzer.py', ...args];
    
    const pythonProcess = spawn('python', pythonArgs, {
      cwd: ANALYZER_DIR,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    });
    
    let stdout = '';
    let stderr = '';
    
    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    pythonProcess.on('close', (code) => {
      if (code !== 0) {
        console.error('Python analysis error:', stderr);
        reject(new Error(`Analysis failed with code ${code}: ${stderr}`));
        return;
      }
      
      try {
        const result = JSON.parse(stdout.trim());
        resolve(result);
      } catch (parseError) {
        reject(new Error(`Failed to parse analysis result: ${stdout}`));
      }
    });
    
    pythonProcess.on('error', (error) => {
      reject(new Error(`Failed to start analysis: ${error.message}`));
    });
  });
};

const calculateNativeAnalytics = async (userId, startDate, endDate) => {
  try {
    const user = await User.findByPk(userId);
    if (!user) {
      return {
        success: false,
        error: 'USER_NOT_FOUND',
        message: `未找到用户: ${userId}`
      };
    }
    
    const checkIns = await CheckInRecord.findAll({
      where: {
        userId,
        checkInDate: {
          [sequelize.Op.between]: [startDate, endDate]
        }
      },
      order: [['checkInDate', 'ASC']]
    });
    
    const exercises = await ExerciseRecord.findAll({
      where: {
        userId,
        exerciseDate: {
          [sequelize.Op.between]: [startDate, endDate]
        }
      },
      order: [['exerciseDate', 'ASC']]
    });
    
    if (checkIns.length === 0) {
      return {
        success: true,
        data: {
          user_id: userId,
          user: user.toJSON(),
          check_in_count: 0,
          message: '该时间段暂无打卡记录'
        },
        generated_at: new Date().toISOString(),
        is_live: true
      };
    }
    
    const streakData = await streakCalculator.calculateCurrentStreak(userId);
    
    const stats = buildStatistics(checkIns, exercises, user, startDate, endDate, streakData);
    
    const report = generateReport(stats, user, startDate, endDate);
    
    return {
      success: true,
      data: report,
      generated_at: new Date().toISOString(),
      is_live: true
    };
    
  } catch (error) {
    console.error('Native analytics error:', error);
    return {
      success: false,
      error: 'ANALYSIS_ERROR',
      message: error.message
    };
  }
};

const buildStatistics = (checkIns, exercises, user, startDate, endDate, streakData) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
  
  const waterData = checkIns.filter(c => c.water !== null).map(c => c.water);
  const stepsData = checkIns.filter(c => c.steps !== null).map(c => c.steps);
  const sleepData = checkIns.filter(c => c.sleepHours !== null).map(c => c.sleepHours);
  const weightData = checkIns.filter(c => c.weight !== null).map(c => c.weight);
  
  const stats = {
    user_id: user.id,
    user: user.toJSON(),
    period: {
      start: startDate,
      end: endDate,
      days: days,
      type: 'weekly'
    },
    check_in_stats: {
      total_days: days,
      checked_in_days: checkIns.length,
      completion_rate: Math.round((checkIns.length / days) * 1000) / 10
    },
    water_stats: {
      avg_daily: waterData.length > 0 ? Math.round(waterData.reduce((a, b) => a + b, 0) / waterData.length * 10) / 10 : 0,
      total: waterData.length > 0 ? Math.round(waterData.reduce((a, b) => a + b, 0) * 10) / 10 : 0,
      days_completed: checkIns.filter(c => c.waterCompleted).length,
      goal: DEFAULT_WATER_GOAL
    },
    steps_stats: {
      avg_daily: stepsData.length > 0 ? Math.round(stepsData.reduce((a, b) => a + b, 0) / stepsData.length * 10) / 10 : 0,
      total: stepsData.length > 0 ? stepsData.reduce((a, b) => a + b, 0) : 0,
      days_completed: checkIns.filter(c => c.stepsCompleted).length,
      goal: DEFAULT_STEPS_GOAL
    },
    sleep_stats: {
      avg_daily: sleepData.length > 0 ? Math.round(sleepData.reduce((a, b) => a + b, 0) / sleepData.length * 10) / 10 : 0,
      total: sleepData.length > 0 ? Math.round(sleepData.reduce((a, b) => a + b, 0) * 10) / 10 : 0,
      days_completed: checkIns.filter(c => c.sleepCompleted).length,
      goal: DEFAULT_SLEEP_GOAL
    },
    weight_stats: {},
    exercise_stats: {},
    streak_stats: {
      current_streak: streakData.currentStreak || user.streak || 0,
      longest_streak: streakData.longestStreak || user.longestStreak || 0,
      total_check_ins: user.totalCheckIns || 0
    }
  };
  
  if (weightData.length > 0) {
    const trend = calculateWeightTrend(checkIns);
    stats.weight_stats = {
      avg: Math.round(weightData.reduce((a, b) => a + b, 0) / weightData.length * 10) / 10,
      min: Math.min(...weightData),
      max: Math.max(...weightData),
      trend: trend
    };
  }
  
  if (exercises.length > 0) {
    const durationData = exercises.filter(e => e.duration !== null).map(e => e.duration);
    const caloriesData = exercises.filter(e => e.calories !== null).map(e => e.calories);
    const distanceData = exercises.filter(e => e.distance !== null).map(e => e.distance);
    
    const byType = {};
    exercises.forEach(e => {
      if (!byType[e.exerciseType]) {
        byType[e.exerciseType] = { count: 0, total_duration: 0, total_calories: 0 };
      }
      byType[e.exerciseType].count++;
      if (e.duration) byType[e.exerciseType].total_duration += e.duration;
      if (e.calories) byType[e.exerciseType].total_calories += e.calories;
    });
    
    stats.exercise_stats = {
      total_sessions: exercises.length,
      total_duration: durationData.length > 0 ? durationData.reduce((a, b) => a + b, 0) : 0,
      total_calories: caloriesData.length > 0 ? Math.round(caloriesData.reduce((a, b) => a + b, 0) * 10) / 10 : 0,
      total_distance: distanceData.length > 0 ? Math.round(distanceData.reduce((a, b) => a + b, 0) * 10) / 10 : 0,
      by_type: byType
    };
  }
  
  return stats;
};

const calculateWeightTrend = (checkIns) => {
  const weights = checkIns.filter(c => c.weight !== null).map(c => c.weight);
  if (weights.length < 2) return 'stable';
  
  const firstWeight = weights[0];
  const lastWeight = weights[weights.length - 1];
  const diff = lastWeight - firstWeight;
  
  if (Math.abs(diff) < 0.5) return 'stable';
  return diff > 0 ? 'gaining' : 'losing';
};

const RECOMMENDATIONS = {
  water: {
    low: '您的饮水量偏低，建议每天至少饮用2000毫升水。可以设置定时提醒，每次喝200-300毫升。',
    normal: '您的饮水量保持良好，继续保持！建议在运动前后适当增加饮水量。',
    high: '您的饮水量充足，继续保持健康的饮水习惯。'
  },
  steps: {
    low: '您的步数偏低，建议每天至少走8000步。可以尝试在工作间隙多走动，或者选择步行代替短途乘车。',
    normal: '您的步数保持在健康范围内，继续保持！可以尝试增加一些快步走或慢跑。',
    high: '您的活动量非常充足！继续保持这种积极的生活方式。'
  },
  sleep: {
    low: '您的睡眠时间不足，建议每天保证7-9小时的睡眠。可以尝试建立规律的作息时间，睡前避免使用电子设备。',
    normal: '您的睡眠时间合适，继续保持规律的作息习惯。',
    high: '您的睡眠时间充足，如果感到精力充沛则很好。如果仍然感到疲劳，可能需要关注睡眠质量。'
  },
  exercise: {
    low: '建议每周进行至少150分钟的中等强度有氧运动。可以从每天30分钟的散步开始，逐步增加运动强度。',
    normal: '您的运动频率适中，继续保持！可以尝试增加一些力量训练。',
    high: '您的运动习惯非常好！注意适当休息，避免过度训练。'
  },
  weight: {
    stable: '您的体重保持稳定，继续保持健康的饮食和运动习惯。',
    gaining: '您的体重有上升趋势，建议关注饮食结构，适当增加运动量。',
    losing: '您的体重有下降趋势，如果不是刻意减重，建议咨询医生了解原因。'
  },
  streak: {
    excellent: '太棒了！您的连续打卡表现非常出色，继续保持这种自律！',
    good: '您的打卡习惯很好，继续坚持！可以设置提醒帮助保持连续性。',
    needs_improvement: '建议每天固定时间打卡，设置提醒可以帮助您养成习惯。'
  }
};

const analyzeMetric = (stats, metricType) => {
  let metricStats, goal, level;
  
  switch (metricType) {
    case 'water':
      metricStats = stats.water_stats;
      goal = metricStats.goal || DEFAULT_WATER_GOAL;
      const avgWater = metricStats.avg_daily || 0;
      if (avgWater < goal * 0.8) level = 'low';
      else if (avgWater < goal * 1.2) level = 'normal';
      else level = 'high';
      
      return {
        metric: 'water_intake',
        display_name: '饮水',
        average: avgWater,
        goal: goal,
        percentage: goal > 0 ? Math.round((avgWater / goal) * 1000) / 10 : 0,
        days_completed: metricStats.days_completed || 0,
        completion_rate: stats.check_in_stats.checked_in_days > 0 
          ? Math.round((metricStats.days_completed / stats.check_in_stats.checked_in_days) * 1000) / 10 
          : 0,
        level: level,
        status: level === 'normal' || level === 'high' ? 'good' : 'needs_attention',
        recommendation: RECOMMENDATIONS.water[level]
      };
    
    case 'steps':
      metricStats = stats.steps_stats;
      goal = metricStats.goal || DEFAULT_STEPS_GOAL;
      const avgSteps = metricStats.avg_daily || 0;
      if (avgSteps < goal * 0.8) level = 'low';
      else if (avgSteps < goal * 1.5) level = 'normal';
      else level = 'high';
      
      return {
        metric: 'steps',
        display_name: '步数',
        average: avgSteps,
        goal: goal,
        percentage: goal > 0 ? Math.round((avgSteps / goal) * 1000) / 10 : 0,
        days_completed: metricStats.days_completed || 0,
        completion_rate: stats.check_in_stats.checked_in_days > 0 
          ? Math.round((metricStats.days_completed / stats.check_in_stats.checked_in_days) * 1000) / 10 
          : 0,
        level: level,
        status: level === 'normal' || level === 'high' ? 'good' : 'needs_attention',
        recommendation: RECOMMENDATIONS.steps[level]
      };
    
    case 'sleep':
      metricStats = stats.sleep_stats;
      goal = metricStats.goal || DEFAULT_SLEEP_GOAL;
      const avgSleep = metricStats.avg_daily || 0;
      if (avgSleep < 6) level = 'low';
      else if (avgSleep < 10) level = 'normal';
      else level = 'high';
      
      return {
        metric: 'sleep',
        display_name: '睡眠',
        average: avgSleep,
        goal: goal,
        percentage: goal > 0 ? Math.round((avgSleep / goal) * 1000) / 10 : 0,
        days_completed: metricStats.days_completed || 0,
        completion_rate: stats.check_in_stats.checked_in_days > 0 
          ? Math.round((metricStats.days_completed / stats.check_in_stats.checked_in_days) * 1000) / 10 
          : 0,
        level: level,
        status: level === 'normal' ? 'good' : 'needs_attention',
        recommendation: RECOMMENDATIONS.sleep[level]
      };
    
    case 'weight':
      const hasWeightData = stats.weight_stats && Object.keys(stats.weight_stats).length > 0;
      if (!hasWeightData) {
        return {
          metric: 'weight',
          display_name: '体重',
          has_data: false,
          status: 'no_data',
          recommendation: '建议定期记录体重以便跟踪变化趋势。'
        };
      }
      
      const weightTrend = stats.weight_stats.trend || 'stable';
      return {
        metric: 'weight',
        display_name: '体重',
        has_data: true,
        average: stats.weight_stats.avg,
        min: stats.weight_stats.min,
        max: stats.weight_stats.max,
        trend: weightTrend,
        trend_display: { stable: '稳定', gaining: '上升', losing: '下降' }[weightTrend] || '稳定',
        status: weightTrend === 'stable' ? 'good' : 'needs_attention',
        recommendation: RECOMMENDATIONS.weight[weightTrend]
      };
    
    case 'exercise':
      const hasExerciseData = stats.exercise_stats && stats.exercise_stats.total_sessions > 0;
      if (!hasExerciseData) {
        return {
          metric: 'exercise',
          display_name: '运动',
          has_data: false,
          status: 'no_data',
          recommendation: '建议每周进行至少150分钟的中等强度有氧运动。'
        };
      }
      
      const sessions = stats.exercise_stats.total_sessions;
      if (sessions < 3) level = 'low';
      else if (sessions < 5) level = 'normal';
      else level = 'high';
      
      return {
        metric: 'exercise',
        display_name: '运动',
        has_data: true,
        total_sessions: sessions,
        total_duration: stats.exercise_stats.total_duration,
        total_calories: stats.exercise_stats.total_calories,
        avg_duration_per_session: sessions > 0 ? Math.round(stats.exercise_stats.total_duration / sessions * 10) / 10 : 0,
        by_type: stats.exercise_stats.by_type,
        level: level,
        status: level === 'normal' || level === 'high' ? 'good' : 'needs_attention',
        recommendation: RECOMMENDATIONS.exercise[level]
      };
    
    case 'streak':
      const currentStreak = stats.streak_stats.current_streak || 0;
      if (currentStreak >= 30) level = 'excellent';
      else if (currentStreak >= 7) level = 'good';
      else level = 'needs_improvement';
      
      return {
        metric: 'streak',
        display_name: '打卡连续性',
        current_streak: currentStreak,
        longest_streak: stats.streak_stats.longest_streak || 0,
        total_check_ins: stats.streak_stats.total_check_ins || 0,
        weekly_completion_rate: stats.check_in_stats.completion_rate || 0,
        level: level,
        status: level === 'excellent' || level === 'good' ? 'good' : 'needs_attention',
        recommendation: RECOMMENDATIONS.streak[level]
      };
    
    default:
      return null;
  }
};

const generateReport = (stats, user, startDate, endDate) => {
  const waterAnalysis = analyzeMetric(stats, 'water');
  const stepsAnalysis = analyzeMetric(stats, 'steps');
  const sleepAnalysis = analyzeMetric(stats, 'sleep');
  const weightAnalysis = analyzeMetric(stats, 'weight');
  const exerciseAnalysis = analyzeMetric(stats, 'exercise');
  const streakAnalysis = analyzeMetric(stats, 'streak');
  
  const allAnalyses = [waterAnalysis, stepsAnalysis, sleepAnalysis, streakAnalysis];
  if (weightAnalysis.has_data) allAnalyses.push(weightAnalysis);
  if (exerciseAnalysis.has_data) allAnalyses.push(exerciseAnalysis);
  
  const goodCount = allAnalyses.filter(a => a.status === 'good').length;
  const needsAttentionCount = allAnalyses.filter(a => a.status === 'needs_attention').length;
  const overallScore = allAnalyses.length > 0 ? Math.round((goodCount / allAnalyses.length) * 1000) / 10 : 0;
  
  let overallStatus, overallMessage;
  if (overallScore >= 80) {
    overallStatus = 'excellent';
    overallMessage = '太棒了！您的健康习惯非常好，继续保持！';
  } else if (overallScore >= 60) {
    overallStatus = 'good';
    overallMessage = '做得不错！还有一些可以改进的地方。';
  } else if (overallScore >= 40) {
    overallStatus = 'fair';
    overallMessage = '您的健康习惯需要改进，请关注下面的建议。';
  } else {
    overallStatus = 'needs_improvement';
    overallMessage = '建议您开始建立健康的生活习惯，从每天打卡开始！';
  }
  
  const priorityRecommendations = allAnalyses
    .filter(a => a.status === 'needs_attention')
    .map(a => ({
      metric: a.metric,
      display_name: a.display_name,
      recommendation: a.recommendation
    }))
    .slice(0, 3);
  
  const allRecommendations = allAnalyses.map(a => ({
    metric: a.metric,
    display_name: a.display_name,
    status: a.status,
    recommendation: a.recommendation
  }));
  
  return {
    report_type: 'weekly_health_report',
    generated_at: new Date().toISOString(),
    period: stats.period,
    user: user.toJSON(),
    summary: {
      check_in_days: stats.check_in_stats.checked_in_days,
      total_days: stats.check_in_stats.total_days,
      completion_rate: stats.check_in_stats.completion_rate,
      overall_score: overallScore,
      overall_status: overallStatus,
      overall_status_display: {
        excellent: '优秀',
        good: '良好',
        fair: '一般',
        needs_improvement: '需要改进'
      }[overallStatus] || '未知',
      overall_message: overallMessage
    },
    detailed_analysis: {
      water: waterAnalysis,
      steps: stepsAnalysis,
      sleep: sleepAnalysis,
      weight: weightAnalysis,
      exercise: exerciseAnalysis,
      streak: streakAnalysis
    },
    recommendations: {
      priority: priorityRecommendations,
      all: allRecommendations
    },
    raw_statistics: {
      water: stats.water_stats,
      steps: stats.steps_stats,
      sleep: stats.sleep_stats,
      weight: stats.weight_stats,
      exercise: stats.exercise_stats,
      streak: stats.streak_stats
    }
  };
};

const getWeeklyReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const days = parseInt(req.query.days) || 7;
    
    const endDate = dateUtils.getTodayString();
    const startDate = dateUtils.subtractDays(endDate, days - 1);
    
    console.log(`[Analytics] 实时分析请求: 用户 ${userId}, 日期范围 ${startDate} ~ ${endDate}`);
    
    const result = await calculateNativeAnalytics(userId, startDate, endDate);
    
    if (!result.success) {
      return res.status(400).json(result);
    }
    
    res.json({
      success: true,
      data: result.data,
      generated_at: result.generated_at,
      is_live: true
    });
    
  } catch (error) {
    console.error('Get weekly report error:', error);
    res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: '获取周报告失败'
    });
  }
};

const getCustomReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_PARAMS',
        message: '需要提供 startDate 和 endDate 参数'
      });
    }
    
    if (!dateUtils.isDateValid(startDate) || !dateUtils.isDateValid(endDate)) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_DATE',
        message: '日期格式无效，应为 YYYY-MM-DD'
      });
    }
    
    if (dateUtils.isDateAfter(startDate, endDate)) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_DATE_RANGE',
        message: '开始日期不能晚于结束日期'
      });
    }
    
    console.log(`[Analytics] 自定义范围分析请求: 用户 ${userId}, 日期范围 ${startDate} ~ ${endDate}`);
    
    const result = await calculateNativeAnalytics(userId, startDate, endDate);
    
    if (!result.success) {
      return res.status(400).json(result);
    }
    
    res.json({
      success: true,
      data: result.data,
      generated_at: result.generated_at,
      is_live: true
    });
    
  } catch (error) {
    console.error('Get custom report error:', error);
    res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: '获取自定义报告失败'
    });
  }
};

const getReportByMonth = async (req, res) => {
  try {
    const userId = req.user.id;
    const { year, month } = req.query;
    
    if (!year || !month) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_PARAMS',
        message: '需要提供 year 和 month 参数'
      });
    }
    
    const y = parseInt(year);
    const m = parseInt(month);
    
    if (isNaN(y) || isNaN(m) || m < 1 || m > 12) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_DATE',
        message: '年份或月份无效'
      });
    }
    
    const firstDay = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDayObj = new Date(y, m, 0);
    const lastDay = `${y}-${String(m).padStart(2, '0')}-${String(lastDayObj.getDate()).padStart(2, '0')}`;
    
    console.log(`[Analytics] 月度分析请求: 用户 ${userId}, ${y}年${m}月 (${firstDay} ~ ${lastDay})`);
    
    const result = await calculateNativeAnalytics(userId, firstDay, lastDay);
    
    if (!result.success) {
      return res.status(400).json(result);
    }
    
    res.json({
      success: true,
      data: result.data,
      generated_at: result.generated_at,
      is_live: true,
      period_type: 'monthly'
    });
    
  } catch (error) {
    console.error('Get monthly report error:', error);
    res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: '获取月度报告失败'
    });
  }
};

const getRealtimeStats = async (req, res) => {
  try {
    const userId = req.user.id;
    
    console.log(`[Analytics] 实时统计请求: 用户 ${userId}`);
    
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'USER_NOT_FOUND',
        message: '用户不存在'
      });
    }
    
    const streakData = await streakCalculator.calculateCurrentStreak(userId);
    
    const today = dateUtils.getTodayString();
    const todayCheckIn = await CheckInRecord.findOne({
      where: {
        userId,
        checkInDate: today
      }
    });
    
    const weekStart = dateUtils.subtractDays(today, 6);
    const weekCheckIns = await CheckInRecord.findAll({
      where: {
        userId,
        checkInDate: {
          [sequelize.Op.between]: [weekStart, today]
        }
      }
    });
    
    const weekExercises = await ExerciseRecord.findAll({
      where: {
        userId,
        exerciseDate: {
          [sequelize.Op.between]: [weekStart, today]
        }
      }
    });
    
    res.json({
      success: true,
      data: {
        current_streak: streakData.currentStreak || user.streak || 0,
        longest_streak: streakData.longestStreak || user.longestStreak || 0,
        total_check_ins: user.totalCheckIns || 0,
        
        today_checked_in: !!todayCheckIn,
        today_check_in: todayCheckIn ? todayCheckIn.toJSON() : null,
        
        this_week: {
          check_in_days: weekCheckIns.length,
          completion_rate: Math.round((weekCheckIns.length / 7) * 1000) / 10,
          exercise_sessions: weekExercises.length
        },
        
        user_info: {
          nickname: user.nickname,
          username: user.username,
          avatar: user.avatar
        }
      },
      generated_at: new Date().toISOString(),
      is_live: true
    });
    
  } catch (error) {
    console.error('Get realtime stats error:', error);
    res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: '获取实时统计失败'
    });
  }
};

module.exports = {
  getWeeklyReport,
  getCustomReport,
  getReportByMonth,
  getRealtimeStats
};
