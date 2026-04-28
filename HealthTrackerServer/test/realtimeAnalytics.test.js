const moment = require('moment');
const { sequelize } = require('../src/models');
const User = require('../src/models/User');
const CheckInRecord = require('../src/models/CheckInRecord');
const ExerciseRecord = require('../src/models/ExerciseRecord');
const dateUtils = require('../src/utils/dateUtils');

console.log('========================================');
console.log('  实时健康分析功能测试');
console.log('========================================\n');

const dateUtilsLocal = {
    getTodayString: () => moment().format('YYYY-MM-DD'),
    getYesterdayString: () => moment().subtract(1, 'days').format('YYYY-MM-DD'),
    subtractDays: (date, days) => moment(date).subtract(days, 'days').format('YYYY-MM-DD'),
    addDays: (date, days) => moment(date).add(days, 'days').format('YYYY-MM-DD'),
    isDateValid: (date) => moment(date, 'YYYY-MM-DD', true).isValid(),
    isDateAfter: (date1, date2) => moment(date1).isAfter(moment(date2)),
    isDateBefore: (date1, date2) => moment(date1).isBefore(moment(date2)),
    isSameDay: (date1, date2) => moment(date1).isSame(moment(date2), 'day'),
    daysBetween: (date1, date2) => Math.abs(moment(date1).diff(moment(date2), 'days')),
};

async function runTests() {
    let testUser = null;
    let testResults = [];
    
    try {
        console.log('--- 准备测试环境 ---\n');
        
        testUser = await User.create({
            username: `test_user_${Date.now()}`,
            email: `test_${Date.now()}@test.com`,
            nickname: '测试用户',
            password: 'test123456'
        });
        
        console.log(`  ✅ 创建测试用户: ${testUser.username} (ID: ${testUser.id})\n`);
        
        const today = dateUtilsLocal.getTodayString();
        const yesterday = dateUtilsLocal.getYesterdayString();
        const twoDaysAgo = dateUtilsLocal.subtractDays(today, 2);
        const threeDaysAgo = dateUtilsLocal.subtractDays(today, 3);
        const fourDaysAgo = dateUtilsLocal.subtractDays(today, 4);
        const fiveDaysAgo = dateUtilsLocal.subtractDays(today, 5);
        const sixDaysAgo = dateUtilsLocal.subtractDays(today, 6);
        
        console.log('--- 测试1: 无打卡数据时的分析 ---\n');
        
        {
            const { calculateNativeAnalytics } = require('../src/controllers/analyticsController');
            const result = await calculateNativeAnalytics(
                testUser.id,
                sixDaysAgo,
                today
            );
            
            console.log(`  分析日期范围: ${sixDaysAgo} ~ ${today}`);
            console.log(`  结果: ${JSON.stringify(result, null, 2)}`);
            
            if (result.success && result.data.check_in_count === 0) {
                console.log('  ✅ 无打卡数据时正确返回空数据\n');
                testResults.push({ name: '无数据处理', passed: true });
            } else {
                console.log('  ❌ 无数据处理失败\n');
                testResults.push({ name: '无数据处理', passed: false });
            }
        }
        
        console.log('--- 测试2: 添加打卡数据并验证实时性 ---\n');
        
        console.log('  添加打卡数据...\n');
        
        await CheckInRecord.create({
            userId: testUser.id,
            checkInDate: threeDaysAgo,
            checkInTime: '08:00:00',
            water: 1500,
            waterCompleted: false,
            weight: 70.5,
            steps: 6000,
            stepsCompleted: false,
            sleepHours: 7,
            sleepCompleted: true,
            mood: 'good'
        });
        
        await CheckInRecord.create({
            userId: testUser.id,
            checkInDate: twoDaysAgo,
            checkInTime: '07:30:00',
            water: 2200,
            waterCompleted: true,
            weight: 70.3,
            steps: 9500,
            stepsCompleted: true,
            sleepHours: 8.5,
            sleepCompleted: true,
            mood: 'excellent'
        });
        
        await CheckInRecord.create({
            userId: testUser.id,
            checkInDate: yesterday,
            checkInTime: '08:15:00',
            water: 1800,
            waterCompleted: false,
            weight: 70.0,
            steps: 7500,
            stepsCompleted: false,
            sleepHours: 6.5,
            sleepCompleted: false,
            mood: 'fair'
        });
        
        await CheckInRecord.create({
            userId: testUser.id,
            checkInDate: today,
            checkInTime: '09:00:00',
            water: 1000,
            waterCompleted: false,
            weight: 69.8,
            steps: 4000,
            stepsCompleted: false,
            sleepHours: 7.5,
            sleepCompleted: true,
            mood: 'good'
        });
        
        console.log('  ✅ 已添加4天打卡数据\n');
        
        await ExerciseRecord.create({
            userId: testUser.id,
            exerciseDate: twoDaysAgo,
            exerciseType: 'running',
            duration: 45,
            calories: 350,
            distance: 5.2,
            intensity: 'moderate'
        });
        
        await ExerciseRecord.create({
            userId: testUser.id,
            exerciseDate: yesterday,
            exerciseType: 'walking',
            duration: 60,
            calories: 200,
            distance: 4.5,
            intensity: 'low'
        });
        
        console.log('  ✅ 已添加2天运动数据\n');
        
        {
            const { calculateNativeAnalytics } = require('../src/controllers/analyticsController');
            const result = await calculateNativeAnalytics(
                testUser.id,
                threeDaysAgo,
                today
            );
            
            console.log(`  分析日期范围: ${threeDaysAgo} ~ ${today}`);
            console.log(`  分析结果成功: ${result.success}`);
            
            if (result.success && result.data) {
                const report = result.data;
                const summary = report.summary;
                const stats = report.raw_statistics || {};
                
                console.log(`  打卡天数: ${summary?.check_in_days} 天`);
                console.log(`  完成率: ${summary?.completion_rate}%`);
                console.log(`  健康评分: ${summary?.overall_score} 分`);
                console.log(`  总体状态: ${summary?.overall_status_display}`);
                
                if (stats.water) {
                    console.log(`  平均饮水: ${stats.water.avg_daily} ml`);
                }
                if (stats.steps) {
                    console.log(`  平均步数: ${stats.steps.avg_daily} 步`);
                }
                if (stats.exercise && stats.exercise.total_sessions) {
                    console.log(`  运动次数: ${stats.exercise.total_sessions} 次`);
                }
                
                const checkIns = await CheckInRecord.findAll({
                    where: { userId: testUser.id },
                    order: [['checkInDate', 'ASC']]
                });
                
                console.log(`\n  数据库中实际打卡天数: ${checkIns.length} 天`);
                
                if (summary?.check_in_days === checkIns.length) {
                    console.log('  ✅ 实时分析正确获取最新数据\n');
                    testResults.push({ name: '实时数据获取', passed: true });
                } else {
                    console.log('  ❌ 实时数据获取失败\n');
                    testResults.push({ name: '实时数据获取', passed: false });
                }
            } else {
                console.log('  ❌ 分析失败\n');
                testResults.push({ name: '实时数据获取', passed: false });
            }
        }
        
        console.log('--- 测试3: 修改数据后验证实时更新 ---\n');
        
        console.log('  修改今天的打卡数据...\n');
        
        const todayCheckIn = await CheckInRecord.findOne({
            where: {
                userId: testUser.id,
                checkInDate: today
            }
        });
        
        await todayCheckIn.update({
            water: 2500,
            waterCompleted: true,
            steps: 12000,
            stepsCompleted: true
        });
        
        console.log('  ✅ 已更新今天打卡数据: 饮水 2500ml, 步数 12000步\n');
        
        console.log('  重新进行分析...\n');
        
        {
            const { calculateNativeAnalytics } = require('../src/controllers/analyticsController');
            const result = await calculateNativeAnalytics(
                testUser.id,
                threeDaysAgo,
                today
            );
            
            if (result.success && result.data) {
                const stats = result.data.raw_statistics || {};
                const details = result.data.detailed_analysis || {};
                
                console.log(`  平均饮水: ${stats.water?.avg_daily} ml`);
                console.log(`  饮水状态: ${details.water?.status}`);
                console.log(`  平均步数: ${stats.steps?.avg_daily} 步`);
                console.log(`  步数状态: ${details.steps?.status}`);
                
                if (stats.water?.avg_daily > 1800 && stats.steps?.avg_daily > 8000) {
                    console.log('  ✅ 数据修改后实时反映在分析结果中\n');
                    testResults.push({ name: '修改后实时更新', passed: true });
                } else {
                    console.log('  ❌ 数据修改后未实时更新\n');
                    testResults.push({ name: '修改后实时更新', passed: false });
                }
            }
        }
        
        console.log('--- 测试4: 验证详细分析逻辑 ---\n');
        
        {
            const { calculateNativeAnalytics } = require('../src/controllers/analyticsController');
            const result = await calculateNativeAnalytics(
                testUser.id,
                threeDaysAgo,
                today
            );
            
            if (result.success && result.data) {
                const details = result.data.detailed_analysis;
                const recommendations = result.data.recommendations;
                
                console.log('  详细分析项:');
                console.log(`    - 饮水: ${details.water?.level} (状态: ${details.water?.status})`);
                console.log(`    - 步数: ${details.steps?.level} (状态: ${details.steps?.status})`);
                console.log(`    - 睡眠: ${details.sleep?.level} (状态: ${details.sleep?.status})`);
                console.log(`    - 体重: 趋势 ${details.weight?.trend_display || '无数据'}`);
                console.log(`    - 运动: ${details.exercise?.has_data ? '有数据' : '无数据'}`);
                console.log(`    - 打卡连续性: ${details.streak?.level}`);
                
                console.log('\n  重点建议:');
                recommendations.priority?.forEach((rec, idx) => {
                    console.log(`    ${idx + 1}. ${rec.display_name}: ${rec.recommendation.substring(0, 30)}...`);
                });
                
                if (details.water && details.steps && details.sleep) {
                    console.log('\n  ✅ 详细分析逻辑正确\n');
                    testResults.push({ name: '详细分析逻辑', passed: true });
                } else {
                    console.log('\n  ❌ 详细分析逻辑失败\n');
                    testResults.push({ name: '详细分析逻辑', passed: false });
                }
            }
        }
        
        console.log('--- 测试5: 验证实时统计接口 ---\n');
        
        {
            const UserModel = require('../src/models/User');
            const CheckInModel = require('../src/models/CheckInRecord');
            const streakCalc = require('../src/utils/streakCalculator');
            
            const user = await UserModel.findByPk(testUser.id);
            const streakData = await streakCalc.calculateCurrentStreak(testUser.id);
            const todayCheckIn = await CheckInModel.findOne({
                where: { userId: testUser.id, checkInDate: today }
            });
            
            const weekStart = dateUtilsLocal.subtractDays(today, 6);
            const weekCheckIns = await CheckInModel.findAll({
                where: {
                    userId: testUser.id,
                    checkInDate: { [sequelize.Op.between]: [weekStart, today] }
                }
            });
            
            console.log(`  当前用户: ${user.nickname}`);
            console.log(`  当前连续打卡: ${streakData.currentStreak} 天`);
            console.log(`  最长连续打卡: ${streakData.longestStreak} 天`);
            console.log(`  今天打卡: ${todayCheckIn ? '✅ 是' : '❌ 否'}`);
            console.log(`  本周打卡天数: ${weekCheckIns.length} 天`);
            
            if (weekCheckIns.length >= 4) {
                console.log('  ✅ 实时统计正确\n');
                testResults.push({ name: '实时统计', passed: true });
            } else {
                console.log('  ❌ 实时统计失败\n');
                testResults.push({ name: '实时统计', passed: false });
            }
        }
        
        console.log('--- 清理测试数据 ---\n');
        
        await ExerciseRecord.destroy({ where: { userId: testUser.id } });
        await CheckInRecord.destroy({ where: { userId: testUser.id } });
        await User.destroy({ where: { id: testUser.id } });
        
        console.log('  ✅ 测试数据已清理\n');
        
        console.log('========================================');
        console.log('  测试结果汇总');
        console.log('========================================\n');
        
        const passedCount = testResults.filter(r => r.passed).length;
        const totalCount = testResults.length;
        
        testResults.forEach((r, index) => {
            console.log(`  ${index + 1}. ${r.name}: ${r.passed ? '✅ 通过' : '❌ 失败'}`);
        });
        
        console.log(`\n  总计: ${passedCount}/${totalCount} 测试通过`);
        
        if (passedCount === totalCount) {
            console.log('\n  🎉 所有测试通过！实时分析功能正常工作。');
            console.log('  💡 用户修改数据后，分析结果会立即更新。\n');
        } else {
            console.log('\n  ⚠️  部分测试失败，请检查代码。\n');
        }
        
    } catch (error) {
        console.error('测试出错:', error);
        
        if (testUser) {
            try {
                await ExerciseRecord.destroy({ where: { userId: testUser.id } });
                await CheckInRecord.destroy({ where: { userId: testUser.id } });
                await User.destroy({ where: { id: testUser.id } });
            } catch (e) {
                console.log('清理测试数据失败:', e.message);
            }
        }
    }
}

runTests().then(() => {
    process.exit(0);
}).catch(error => {
    console.error('测试失败:', error);
    process.exit(1);
});
