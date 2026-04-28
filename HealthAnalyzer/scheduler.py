import logging
import sys
from datetime import datetime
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
    
    def close(self):
        self.data_fetcher.close()


def check_scheduled_analysis_enabled():
    if not config.ENABLE_SCHEDULED_ANALYSIS:
        print("\n" + "=" * 60)
        print("  ⚠️  定时分析功能已被禁用")
        print("=" * 60)
        print("\n  说明:")
        print("  - 健康分析已改为实时计算模式")
        print("  - 用户查看报告时会实时从数据库获取最新数据")
        print("  - 修改记录后，分析结果会立即同步更新")
        print("\n  服务端 API 端点:")
        print("  - GET /api/v1/analytics/weekly?days=7      - 周报告")
        print("  - GET /api/v1/analytics/custom             - 自定义范围报告")
        print("  - GET /api/v1/analytics/monthly            - 月度报告")
        print("  - GET /api/v1/analytics/realtime           - 实时统计")
        print("\n  如需启用定时分析 (不推荐):")
        print("  - 设置环境变量 ENABLE_SCHEDULED_ANALYSIS=true")
        print("" + "=" * 60 + "\n")
        return False
    return True


def run_batch_analysis():
    print("\n" + "=" * 60)
    print("  📊  批量健康分析 (手动模式)")
    print("=" * 60 + "\n")
    print("  ⚠️  注意: 这将生成静态报告文件")
    print("  ⚠️  推荐使用服务端实时 API 获取最新报告\n")
    
    scheduler = AnalysisScheduler()
    try:
        results = scheduler.analyze_all_users()
        print(f"\n  完成! 共生成 {len(results)} 份报告")
        return results
    finally:
        scheduler.close()


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--batch':
        run_batch_analysis()
    else:
        check_scheduled_analysis_enabled()
