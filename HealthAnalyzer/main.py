import argparse
import sys
import logging
from datetime import datetime

from config import config
from data_fetcher import DataFetcher
from health_analyzer import HealthAnalyzer
from report_generator import ReportGenerator
from scheduler import AnalysisScheduler

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def run_single_analysis(user_id: str, output_formats: list = None):
    logger.info(f"开始执行单用户分析: {user_id}")
    
    data_fetcher = DataFetcher()
    analyzer = HealthAnalyzer()
    report_generator = ReportGenerator()
    
    try:
        user = data_fetcher.get_user_by_id(user_id)
        if not user:
            logger.error(f"未找到用户: {user_id}")
            return None
        
        stats = data_fetcher.get_weekly_statistics(user_id)
        
        if 'check_in_count' in stats and stats['check_in_count'] == 0:
            logger.warning(f"用户 {user_id} 本周无打卡记录")
            return None
        
        report = analyzer.generate_weekly_report(stats)
        
        generated_files = report_generator.generate_report(report, user_id, output_formats or ['json', 'txt'])
        
        print("\n" + "=" * 60)
        print("              健康周报分析报告")
        print("=" * 60)
        print(f"\n用户: {user.get('nickname') or user.get('username')}")
        print(f"健康评分: {report['summary']['overall_score']}分")
        print(f"总体状态: {report['summary']['overall_status_display']}")
        print(f"\n评价: {report['summary']['overall_message']}")
        
        print("\n--- 详细数据 ---")
        details = report['detailed_analysis']
        print(f"  饮水: {details['water']['average']}ml (目标: {details['water']['goal']}ml) - {details['water']['percentage']}%")
        print(f"  步数: {details['steps']['average']}步 (目标: {details['steps']['goal']}步) - {details['steps']['percentage']}%")
        print(f"  睡眠: {details['sleep']['average']}小时 (目标: {details['sleep']['goal']}小时) - {details['sleep']['percentage']}%")
        
        print("\n--- 生成的文件 ---")
        for fmt, filepath in generated_files.items():
            print(f"  [{fmt.upper()}] {filepath}")
        
        print("\n" + "=" * 60)
        
        return {
            'user_id': user_id,
            'report': report,
            'files': generated_files
        }
        
    except Exception as e:
        logger.error(f"分析过程中出错: {str(e)}", exc_info=True)
        return None
    finally:
        data_fetcher.close()


def run_batch_analysis(output_formats: list = None):
    logger.info("开始执行批量分析")
    
    data_fetcher = DataFetcher()
    analyzer = HealthAnalyzer()
    report_generator = ReportGenerator()
    
    try:
        users_df = data_fetcher.get_all_users()
        
        if users_df.empty:
            logger.warning("没有找到用户")
            return []
        
        logger.info(f"找到 {len(users_df)} 个用户")
        
        results = []
        for _, user in users_df.iterrows():
            user_id = user['id']
            username = user.get('nickname') or user.get('username')
            
            print(f"\n处理用户: {username} ({user_id})")
            
            stats = data_fetcher.get_weekly_statistics(user_id)
            
            if 'check_in_count' in stats and stats['check_in_count'] == 0:
                print(f"  跳过: 本周无打卡记录")
                continue
            
            report = analyzer.generate_weekly_report(stats)
            generated_files = report_generator.generate_report(report, user_id, output_formats or ['json', 'txt'])
            
            results.append({
                'user_id': user_id,
                'username': username,
                'report': report,
                'files': generated_files
            })
            
            print(f"  评分: {report['summary']['overall_score']}分")
            print(f"  文件: {list(generated_files.values())}")
        
        print(f"\n{'=' * 60}")
        print(f"批量分析完成，共生成 {len(results)} 份报告")
        print(f"{'=' * 60}")
        
        return results
        
    except Exception as e:
        logger.error(f"批量分析过程中出错: {str(e)}", exc_info=True)
        return []
    finally:
        data_fetcher.close()


def start_scheduler():
    logger.info("启动定时分析服务")
    print(f"\n{'=' * 60}")
    print("      健康分析定时服务已启动")
    print(f"{'=' * 60}")
    print(f"\n调度规则: {config.ANALYSIS_SCHEDULE}")
    print(f"输出目录: {config.OUTPUT_DIR}")
    print(f"\n按 Ctrl+C 停止服务...\n")
    
    scheduler = AnalysisScheduler()
    
    try:
        scheduler.start()
        
        while True:
            try:
                import time
                time.sleep(1)
            except KeyboardInterrupt:
                print("\n收到停止信号...")
                break
    
    except Exception as e:
        logger.error(f"定时服务运行时出错: {str(e)}", exc_info=True)
    finally:
        scheduler.close()
        print("定时分析服务已停止")


def main():
    parser = argparse.ArgumentParser(
        description='健康趋势分析工具',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog='''
使用示例:
  python main.py --user <user_id>        分析指定用户
  python main.py --batch                   批量分析所有用户
  python main.py --scheduler               启动定时分析服务
  python main.py --user <id> --formats json txt  指定输出格式
        '''
    )
    
    parser.add_argument(
        '--user', '-u',
        type=str,
        help='指定用户ID进行分析'
    )
    
    parser.add_argument(
        '--batch', '-b',
        action='store_true',
        help='批量分析所有用户'
    )
    
    parser.add_argument(
        '--scheduler', '-s',
        action='store_true',
        help='启动定时分析服务（每周日凌晨执行）'
    )
    
    parser.add_argument(
        '--formats', '-f',
        nargs='+',
        choices=['json', 'txt'],
        default=['json', 'txt'],
        help='输出格式（默认: json txt）'
    )
    
    args = parser.parse_args()
    
    if sum([bool(args.user), args.batch, args.scheduler]) != 1:
        parser.error('必须且只能指定一个操作: --user, --batch, 或 --scheduler')
    
    if args.user:
        result = run_single_analysis(args.user, args.formats)
        if result:
            print("\n✓ 分析完成")
            sys.exit(0)
        else:
            print("\n✗ 分析失败")
            sys.exit(1)
    
    elif args.batch:
        results = run_batch_analysis(args.formats)
        if results:
            print(f"\n✓ 批量分析完成，共 {len(results)} 份报告")
            sys.exit(0)
        else:
            print("\n✗ 没有生成任何报告")
            sys.exit(1)
    
    elif args.scheduler:
        start_scheduler()
        sys.exit(0)


if __name__ == '__main__':
    main()
