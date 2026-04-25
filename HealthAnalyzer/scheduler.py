import logging
from datetime import datetime
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from typing import Optional

from config import config
from data_fetcher import DataFetcher
from health_analyzer import HealthAnalyzer
from report_generator import ReportGenerator

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class AnalysisScheduler:
    def __init__(self):
        self.scheduler = BackgroundScheduler()
        self.data_fetcher = DataFetcher()
        self.analyzer = HealthAnalyzer()
        self.report_generator = ReportGenerator()
    
    def analyze_user(self, user_id: str) -> Optional[dict]:
        try:
            logger.info(f"开始分析用户: {user_id}")
            
            stats = self.data_fetcher.get_weekly_statistics(user_id)
            
            if 'check_in_count' in stats and stats['check_in_count'] == 0:
                logger.warning(f"用户 {user_id} 本周无打卡记录，跳过分析")
                return None
            
            report = self.analyzer.generate_weekly_report(stats)
            
            generated_files = self.report_generator.generate_report(report, user_id, ['json', 'txt'])
            
            logger.info(f"用户 {user_id} 分析完成")
            logger.info(f"生成的文件: {generated_files}")
            
            return {
                'user_id': user_id,
                'report': report,
                'files': generated_files,
                'generated_at': datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"分析用户 {user_id} 时出错: {str(e)}", exc_info=True)
            return None
    
    def analyze_all_users(self) -> list:
        logger.info("开始批量分析所有用户")
        
        try:
            users_df = self.data_fetcher.get_all_users()
            
            if users_df.empty:
                logger.warning("没有找到用户")
                return []
            
            results = []
            for _, user in users_df.iterrows():
                user_id = user['id']
                result = self.analyze_user(user_id)
                if result:
                    results.append(result)
            
            logger.info(f"批量分析完成，共处理 {len(results)} 个用户")
            return results
            
        except Exception as e:
            logger.error(f"批量分析时出错: {str(e)}", exc_info=True)
            return []
    
    def scheduled_analysis(self):
        logger.info("执行定时分析任务")
        results = self.analyze_all_users()
        logger.info(f"定时任务完成，共生成 {len(results)} 份报告")
    
    def start(self):
        schedule = config.ANALYSIS_SCHEDULE
        logger.info(f"启动定时分析任务，调度规则: {schedule}")
        
        try:
            minute, hour, day, month, day_of_week = schedule.split()
            
            trigger = CronTrigger(
                minute=minute,
                hour=hour,
                day=day,
                month=month,
                day_of_week=day_of_week
            )
            
            self.scheduler.add_job(
                self.scheduled_analysis,
                trigger=trigger,
                id='weekly_health_analysis',
                name='每周健康分析',
                replace_existing=True
            )
            
            self.scheduler.start()
            logger.info("定时分析任务已启动")
            
        except Exception as e:
            logger.error(f"启动定时任务时出错: {str(e)}", exc_info=True)
    
    def stop(self):
        logger.info("停止定时分析任务")
        if self.scheduler.running:
            self.scheduler.shutdown()
    
    def close(self):
        self.stop()
        self.data_fetcher.close()
