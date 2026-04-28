import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    API_BASE_URL = os.getenv('API_BASE_URL', 'http://localhost:3000/api/v1')
    
    DATABASE_PATH = os.getenv('DATABASE_PATH', '../HealthTrackerServer/data/healthtracker.db')
    
    OUTPUT_DIR = os.getenv('OUTPUT_DIR', './reports')
    
    ENABLE_SCHEDULED_ANALYSIS = os.getenv('ENABLE_SCHEDULED_ANALYSIS', 'false').lower() == 'true'
    
    ANALYSIS_SCHEDULE = os.getenv('ANALYSIS_SCHEDULE', '0 0 * * 0')
    
    NOTE = '定时分析默认已禁用，健康分析已改为实时计算模式。通过服务端 API /api/v1/analytics/* 端点可以实时获取最新报告。'
    
    DEFAULT_WATER_GOAL = float(os.getenv('DEFAULT_WATER_GOAL', 2000))
    DEFAULT_STEPS_GOAL = int(os.getenv('DEFAULT_STEPS_GOAL', 8000))
    DEFAULT_SLEEP_GOAL = float(os.getenv('DEFAULT_SLEEP_GOAL', 8))
    
    RECOMMENDATIONS = {
        'water': {
            'low': '您的饮水量偏低，建议每天至少饮用2000毫升水。可以设置定时提醒，每次喝200-300毫升。',
            'normal': '您的饮水量保持良好，继续保持！建议在运动前后适当增加饮水量。',
            'high': '您的饮水量充足，继续保持健康的饮水习惯。'
        },
        'steps': {
            'low': '您的步数偏低，建议每天至少走8000步。可以尝试在工作间隙多走动，或者选择步行代替短途乘车。',
            'normal': '您的步数保持在健康范围内，继续保持！可以尝试增加一些快步走或慢跑。',
            'high': '您的活动量非常充足！继续保持这种积极的生活方式。'
        },
        'sleep': {
            'low': '您的睡眠时间不足，建议每天保证7-9小时的睡眠。可以尝试建立规律的作息时间，睡前避免使用电子设备。',
            'normal': '您的睡眠时间合适，继续保持规律的作息习惯。',
            'high': '您的睡眠时间充足，如果感到精力充沛则很好。如果仍然感到疲劳，可能需要关注睡眠质量。'
        },
        'exercise': {
            'low': '建议每周进行至少150分钟的中等强度有氧运动。可以从每天30分钟的散步开始，逐步增加运动强度。',
            'normal': '您的运动频率适中，继续保持！可以尝试增加一些力量训练。',
            'high': '您的运动习惯非常好！注意适当休息，避免过度训练。'
        },
        'weight': {
            'stable': '您的体重保持稳定，继续保持健康的饮食和运动习惯。',
            'gaining': '您的体重有上升趋势，建议关注饮食结构，适当增加运动量。',
            'losing': '您的体重有下降趋势，如果不是刻意减重，建议咨询医生了解原因。'
        },
        'streak': {
            'excellent': '太棒了！您的连续打卡表现非常出色，继续保持这种自律！',
            'good': '您的打卡习惯很好，继续坚持！可以设置提醒帮助保持连续性。',
            'needs_improvement': '建议每天固定时间打卡，设置提醒可以帮助您养成习惯。'
        }
    }

config = Config()
