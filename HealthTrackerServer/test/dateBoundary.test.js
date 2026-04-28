const dateUtils = require('../src/utils/dateUtils');

console.log('========================================');
console.log('  日期边界和连续打卡逻辑测试');
console.log('========================================\n');

function testDateValidation() {
    console.log('--- 测试1: 日期格式验证 ---\n');
    
    const testCases = [
        { date: '2024-04-25', expected: true, description: '有效日期' },
        { date: '2024/04/25', expected: false, description: '无效格式 - 斜杠' },
        { date: '2024-04-32', expected: false, description: '无效日期 - 4月32日' },
        { date: '2024-13-01', expected: false, description: '无效月份 - 13月' },
        { date: 'abc', expected: false, description: '无效字符串' },
        { date: '', expected: false, description: '空字符串' },
    ];
    
    let allPassed = true;
    testCases.forEach((tc, index) => {
        const result = dateUtils.isDateValid(tc.date);
        const passed = result === tc.expected;
        if (!passed) allPassed = false;
        
        console.log(`  测试 ${index + 1}: ${tc.description}`);
        console.log(`    输入: "${tc.date}"`);
        console.log(`    预期: ${tc.expected}`);
        console.log(`    实际: ${result}`);
        console.log(`    结果: ${passed ? '✅ 通过' : '❌ 失败'}\n`);
    });
    
    return allPassed;
}

function testDateBoundary() {
    console.log('--- 测试2: 日期边界判定 ---\n');
    
    const today = dateUtils.getTodayString();
    const yesterday = dateUtils.getYesterdayString();
    const tomorrow = dateUtils.getTomorrowString();
    
    console.log(`  今天: ${today}`);
    console.log(`  昨天: ${yesterday}`);
    console.log(`  明天: ${tomorrow}\n`);
    
    const testCases = [
        { 
            date: today, 
            tests: [
                { method: 'isToday', expected: true },
                { method: 'isYesterday', expected: false },
            ]
        },
        { 
            date: yesterday, 
            tests: [
                { method: 'isToday', expected: false },
                { method: 'isYesterday', expected: true },
            ]
        },
    ];
    
    let allPassed = true;
    testCases.forEach((tc, tcIndex) => {
        console.log(`  测试日期: ${tc.date}\n`);
        tc.tests.forEach((test, tIndex) => {
            let result;
            switch(test.method) {
                case 'isToday':
                    result = dateUtils.isToday(tc.date);
                    break;
                case 'isYesterday':
                    result = dateUtils.isYesterday(tc.date);
                    break;
            }
            
            const passed = result === test.expected;
            if (!passed) allPassed = false;
            
            console.log(`    ${test.method}: ${result} (预期: ${test.expected}) ${passed ? '✅' : '❌'}`);
        });
        console.log('');
    });
    
    return allPassed;
}

function testDaysBetween() {
    console.log('--- 测试3: 日期差计算 ---\n');
    
    const testCases = [
        { date1: '2024-04-20', date2: '2024-04-25', expected: 5, description: '相隔5天' },
        { date1: '2024-04-25', date2: '2024-04-20', expected: 5, description: '顺序颠倒' },
        { date1: '2024-04-25', date2: '2024-04-25', expected: 0, description: '同一天' },
        { date1: '2024-04-01', date2: '2024-05-01', expected: 30, description: '跨月份' },
    ];
    
    let allPassed = true;
    testCases.forEach((tc, index) => {
        const result = dateUtils.daysBetween(tc.date1, tc.date2);
        const passed = result === tc.expected;
        if (!passed) allPassed = false;
        
        console.log(`  测试 ${index + 1}: ${tc.description}`);
        console.log(`    日期1: ${tc.date1}, 日期2: ${tc.date2}`);
        console.log(`    预期: ${tc.expected} 天`);
        console.log(`    实际: ${result} 天`);
        console.log(`    结果: ${passed ? '✅ 通过' : '❌ 失败'}\n`);
    });
    
    return allPassed;
}

function testDateRange() {
    console.log('--- 测试4: 日期范围生成 ---\n');
    
    const testCases = [
        { 
            start: '2024-04-20', 
            end: '2024-04-25', 
            expectedCount: 6,
            description: '6天范围'
        },
    ];
    
    let allPassed = true;
    testCases.forEach((tc, index) => {
        const result = dateUtils.getDateRange(tc.start, tc.end);
        const passed = result.length === tc.expectedCount;
        if (!passed) allPassed = false;
        
        console.log(`  测试 ${index + 1}: ${tc.description}`);
        console.log(`    范围: ${tc.start} ~ ${tc.end}`);
        console.log(`    预期数量: ${tc.expectedCount}`);
        console.log(`    实际数量: ${result.length}`);
        console.log(`    日期列表: ${result.join(', ')}`);
        console.log(`    结果: ${passed ? '✅ 通过' : '❌ 失败'}\n`);
    });
    
    return allPassed;
}

function testAddSubtractDays() {
    console.log('--- 测试5: 日期加减 ---\n');
    
    const today = '2024-04-25';
    
    const testCases = [
        { 
            operation: 'add', 
            date: today, 
            days: 1, 
            expected: '2024-04-26',
            description: '加1天'
        },
        { 
            operation: 'subtract', 
            date: today, 
            days: 1, 
            expected: '2024-04-24',
            description: '减1天'
        },
    ];
    
    let allPassed = true;
    testCases.forEach((tc, index) => {
        let result;
        if (tc.operation === 'add') {
            result = dateUtils.addDays(tc.date, tc.days);
        } else {
            result = dateUtils.subtractDays(tc.date, tc.days);
        }
        
        const passed = result === tc.expected;
        if (!passed) allPassed = false;
        
        console.log(`  测试 ${index + 1}: ${tc.description}`);
        console.log(`    操作: ${tc.date} ${tc.operation === 'add' ? '+' : '-'} ${tc.days}天`);
        console.log(`    预期: ${tc.expected}`);
        console.log(`    实际: ${result}`);
        console.log(`    结果: ${passed ? '✅ 通过' : '❌ 失败'}\n`);
    });
    
    return allPassed;
}

function runAllTests() {
    console.log('开始运行测试...\n');
    
    const results = [];
    
    results.push({ name: '日期格式验证', passed: testDateValidation() });
    results.push({ name: '日期边界判定', passed: testDateBoundary() });
    results.push({ name: '日期差计算', passed: testDaysBetween() });
    results.push({ name: '日期范围生成', passed: testDateRange() });
    results.push({ name: '日期加减', passed: testAddSubtractDays() });
    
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
