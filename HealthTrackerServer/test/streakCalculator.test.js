const dateUtils = require('../src/utils/dateUtils');

console.log('========================================');
console.log('  连续打卡计算逻辑测试');
console.log('========================================\n');

function calculateStreak(dates, today) {
    if (dates.length === 0) {
        return { current: 0, longest: 0 };
    }
    
    const sortedDates = [...dates].sort().reverse();
    const yesterday = dateUtils.subtractDays(today, 1);

    const todayCheckIn = sortedDates.some(d => dateUtils.isSameDay(d, today));
    const yesterdayCheckIn = sortedDates.some(d => dateUtils.isSameDay(d, yesterday));

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;

    console.log(`  参考日期: ${today}`);
    console.log(`  打卡日期: ${dates.join(', ')}`);
    console.log(`  排序后: ${sortedDates.join(', ')}`);
    console.log(`  今天打卡: ${todayCheckIn ? '✅ 是' : '❌ 否'}`);
    console.log(`  昨天打卡: ${yesterdayCheckIn ? '✅ 是' : '❌ 否'}\n`);

    let startDate = null;
    if (todayCheckIn) {
        startDate = today;
        console.log(`  📍  从今天开始计算连续打卡`);
    } else if (yesterdayCheckIn) {
        startDate = yesterday;
        console.log(`  📍  从昨天开始计算连续打卡`);
    }

    if (startDate) {
        currentStreak = 1;
        let checkDate = dateUtils.subtractDays(startDate, 1);
        
        console.log(`  🔍  倒推检查连续天数:`);
        console.log(`    ${startDate}: ✅ 有打卡 (当前连续: 1)`);
        
        while (sortedDates.some(d => dateUtils.isSameDay(d, checkDate))) {
            currentStreak++;
            console.log(`    ${checkDate}: ✅ 有打卡 (当前连续: ${currentStreak})`);
            checkDate = dateUtils.subtractDays(checkDate, 1);
        }
        
        if (currentStreak > 1) {
            console.log(`    ${checkDate}: ❌ 无打卡 (停止)`);
        }
        console.log(`\n  📊  当前连续: ${currentStreak} 天`);
    } else {
        console.log(`  ❌  今天和昨天都没有打卡，当前连续: 0 天`);
    }

    console.log(`\n  🔍  计算最长连续:\n`);
    const sortedAsc = [...dates].sort();
    let longestTemp = 1;
    
    console.log(`    升序排序: ${sortedAsc.join(', ')}`);
    console.log(`    比较相邻日期差:\n`);
    
    for (let i = 1; i < sortedAsc.length; i++) {
        const daysDiff = dateUtils.daysBetween(sortedAsc[i-1], sortedAsc[i]);
        
        if (daysDiff === 1) {
            longestTemp++;
            console.log(`    ${sortedAsc[i-1]} → ${sortedAsc[i]}: 差 ${daysDiff} 天 ✅ 连续 (当前: ${longestTemp})`);
            if (longestTemp > longestStreak) {
                longestStreak = longestTemp;
                console.log(`       🏆  最长连续更新为: ${longestStreak}`);
            }
        } else {
            longestTemp = 1;
            console.log(`    ${sortedAsc[i-1]} → ${sortedAsc[i]}: 差 ${daysDiff} 天 💔 中断 (重置为 1)`);
        }
    }
    
    if (dates.length >= 1 && longestStreak === 0) {
        longestStreak = 1;
    }

    console.log(`\n  📊  最终结果:`);
    console.log(`    当前连续: ${currentStreak} 天`);
    console.log(`    最长连续: ${longestStreak} 天`);
    
    return { current: currentStreak, longest: longestStreak };
}

function runTest(name, checkInDates, referenceDate, expected) {
    console.log(`--- ${name} ---\n`);
    
    const result = calculateStreak(checkInDates, referenceDate);
    const passed = result.current === expected.current && result.longest === expected.longest;
    
    console.log(`\n  🎯  预期: 当前=${expected.current}, 最长=${expected.longest}`);
    console.log(`  ✅  结果: ${passed ? '通过' : '失败'}\n`);
    console.log('-'.repeat(70) + '\n');
    
    return passed;
}

function runAllTests() {
    console.log('开始运行连续打卡测试...\n');
    
    const results = [];
    
    results.push({
        name: '场景1: 连续打卡7天',
        passed: runTest(
            '场景1: 连续打卡7天',
            ['2024-04-19', '2024-04-20', '2024-04-21', '2024-04-22', '2024-04-23', '2024-04-24', '2024-04-25'],
            '2024-04-25',
            { current: 7, longest: 7 }
        )
    });
    
    results.push({
        name: '场景2: 昨天打卡，今天未打',
        passed: runTest(
            '场景2: 昨天打卡，今天未打',
            ['2024-04-20', '2024-04-21', '2024-04-22', '2024-04-23', '2024-04-24'],
            '2024-04-25',
            { current: 5, longest: 5 }
        )
    });
    
    results.push({
        name: '场景3: 中间漏签一天，连续中断',
        passed: runTest(
            '场景3: 中间漏签一天，连续中断',
            ['2024-04-19', '2024-04-20', '2024-04-21', '2024-04-23', '2024-04-24', '2024-04-25'],
            '2024-04-25',
            { current: 3, longest: 3 }
        )
    });
    
    results.push({
        name: '场景4: 今天和昨天都未打卡，连续归零',
        passed: runTest(
            '场景4: 今天和昨天都未打卡，连续归零',
            ['2024-04-19', '2024-04-20', '2024-04-21', '2024-04-22'],
            '2024-04-25',
            { current: 0, longest: 4 }
        )
    });
    
    results.push({
        name: '场景5: 补签漏签日期，恢复连续',
        passed: (() => {
            console.log('--- 场景5: 补签漏签日期，恢复连续 ---\n');
            
            console.log('  📝  补签前:');
            const beforeResult = calculateStreak(
                ['2024-04-19', '2024-04-20', '2024-04-21', '2024-04-23', '2024-04-24', '2024-04-25'],
                '2024-04-25'
            );
            console.log(`\n  补签前结果: 当前=${beforeResult.current}, 最长=${beforeResult.longest}\n`);
            
            console.log('  📝  补签后 (补签4月22日):');
            const afterResult = calculateStreak(
                ['2024-04-19', '2024-04-20', '2024-04-21', '2024-04-22', '2024-04-23', '2024-04-24', '2024-04-25'],
                '2024-04-25'
            );
            
            const expected = { current: 7, longest: 7 };
            const passed = afterResult.current === expected.current && afterResult.longest === expected.longest;
            
            console.log(`\n  💡  说明: 补签4月22日后，4月19-25连续7天`);
            console.log(`  🎯  预期: 当前=${expected.current}, 最长=${expected.longest}`);
            console.log(`  ✅  结果: ${passed ? '通过' : '失败'}\n`);
            console.log('-'.repeat(70) + '\n');
            
            return passed;
        })()
    });
    
    results.push({
        name: '场景6: 跨周漏签，最长连续保持历史记录',
        passed: runTest(
            '场景6: 跨周漏签，最长连续保持历史记录',
            ['2024-04-01', '2024-04-02', '2024-04-03', '2024-04-04', '2024-04-05',
             '2024-04-06', '2024-04-07', '2024-04-08', '2024-04-09', '2024-04-10',
             '2024-04-25'],
            '2024-04-25',
            { current: 1, longest: 10 }
        )
    });
    
    console.log('--- 测试补签资格检查 ---\n');
    
    const today = '2024-04-25';
    const maxMakeupDays = 7;
    
    const makeupTestCases = [
        { date: today, expected: false, description: '今天 - 无需补签' },
        { date: dateUtils.subtractDays(today, 1), expected: true, description: '昨天 - 可以补签' },
        { date: dateUtils.subtractDays(today, 3), expected: true, description: '3天前 - 可以补签' },
        { date: dateUtils.subtractDays(today, 7), expected: true, description: '7天前 - 可以补签（边界）' },
        { date: dateUtils.subtractDays(today, 8), expected: false, description: '8天前 - 超过7天，不能补签' },
        { date: dateUtils.addDays(today, 1), expected: false, description: '明天 - 未来日期，不能补签' },
    ];
    
    let makeupAllPassed = true;
    makeupTestCases.forEach((tc, index) => {
        const daysAgo = dateUtils.daysBetween(tc.date, today);
        const isPast = dateUtils.isDateBefore(tc.date, today);
        const isFuture = dateUtils.isDateAfter(tc.date, today);
        const isToday = dateUtils.isSameDay(tc.date, today);
        
        let canMakeup = false;
        if (!isToday && !isFuture && isPast && daysAgo <= maxMakeupDays) {
            canMakeup = true;
        }
        
        const passed = canMakeup === tc.expected;
        if (!passed) makeupAllPassed = false;
        
        console.log(`  测试 ${index + 1}: ${tc.description}`);
        console.log(`    日期: ${tc.date} (今天: ${today}, 相差: ${daysAgo}天)`);
        console.log(`    可以补签: ${canMakeup} (预期: ${tc.expected})`);
        console.log(`    结果: ${passed ? '✅ 通过' : '❌ 失败'}\n`);
    });
    
    results.push({
        name: '补签资格检查',
        passed: makeupAllPassed
    });
    
    console.log('========================================');
    console.log('  测试结果汇总');
    console.log('========================================\n');
    
    const passedCount = results.filter(r => r.passed).length;
    const totalCount = results.length;
    
    results.forEach((r, index) => {
        console.log(`  ${index + 1}. ${r.name}: ${r.passed ? '✅ 通过' : '❌ 失败'}`);
    });
    
    console.log(`\n  总计: ${passedCount}/${totalCount} 测试通过`);
    
    if (passedCount === totalCount) {
        console.log('\n  🎉 所有测试通过！');
    } else {
        console.log('\n  ⚠️  部分测试失败，请检查代码。');
    }
    
    console.log('');
}

runAllTests();
