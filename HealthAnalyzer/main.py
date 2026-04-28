import argparse
import sys
import logging
from datetime import datetime

from config import config
from data_fetcher import DataFetcher
from health_analyzer import HealthAnalyzer
from report_generator import ReportGenerator

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def print_welcome_message():
    print("\n" + "=" * 60)
    print("      健康趋势分析工具")
    print("=" * 60)
    print(f"\n  {config.NOTE}\n")
    print("  服务端实时 API 端点:")
    print("  - GET /api/v1/analytics/weekly?days=7      - 周报告")
    print("  - GET /api/v1/analytics/custom             - 自定义范围报告")
    print("  - GET /api/v1/analytics/monthly            - 月度报告")
    print("  - GET /api/v1/analytics/realtime           - 实时统计")
    print("" + "=" * 60 + "\n")


def run_single_analysis(user_id: str, output_formats: list = None, days: int = 7):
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
    print("\n" + "=" * 60)
    print("      批量健康分析 (手动模式)")
    print("=" * 60)
    print("\n  ⚠️  注意: 这将生成静态报告文件")
    print("  ⚠️  推荐使用服务端实时 API 获取最新报告\n")
    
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


def main():
    parser = argparse.ArgumentParser(
        description='健康趋势分析工具',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog='''
使用示例:
  python main.py --user <user_id>        分析指定用户并生成静态报告
  python main.py --batch                   批量分析所有用户
  python main.py --user <id> --formats json txt  指定输出格式

重要提示:
  - 定时分析功能默认已禁用
  - 推荐使用服务端实时 API 获取最新报告
  - 服务端 API: /api/v1/analytics/* 端点

服务端实时 API 端点:
  GET /api/v1/analytics/weekly?days=7      - 周报告
  GET /api/v1/analytics/custom             - 自定义范围报告
  GET /api/v1/analytics/monthly            - 月度报告
  GET /api/v1/analytics/realtime           - 实时统计
        '''
    )
    
    parser.add_argument(
        '--user', '-u',
        type=str,
        help='指定用户ID进行分析（生成静态报告文件）'
    )
    
    parser.add_argument(
        '--batch', '-b',
        action='store_true',
        help='批量分析所有用户（生成静态报告文件）'
    )
    
    parser.add_argument(
        '--scheduler', '-s',
        action='store_true',
        help='(已弃用) 定时分析功能已禁用，请使用服务端实时 API'
    )
    
    parser.add_argument(
        '--formats', '-f',
        nargs='+',
        choices=['json', 'txt'],
        default=['json', 'txt'],
        help='输出格式（默认: json txt）'
    )
    
    parser.add_argument(
        '--days', '-d',
        type=int,
        default=7,
        help='分析天数（默认: 7天）'
    )
    
    args = parser.parse_args()
    
    if args.scheduler:
        print("\n" + "=" * 60)
        print("  ⚠️  定时分析功能已弃用")
        print("=" * 60)
        print("\n  说明:")
        print("  - 健康分析已改为实时计算模式")
        print("  - 不再支持定时生成静态报告")
        print("  - 请使用服务端实时 API 获取最新报告")
        print("\n  服务端 API 端点:")
        print("  - GET /api/v1/analytics/weekly?days=7")
        print("  - GET /api/v1/analytics/custom")
        print("  - GET /api/v1/analytics/monthly")
        print("  - GET /api/v1/analytics/realtime")
        print("" + "=" * 60 + "\n")
        sys.exit(0)
    
    if sum([bool(args.user), args.batch]) == 0:
        print_welcome_message()
        parser.print_help()
        sys.exit(0)
    
    if args.user:
        result = run_single_analysis(args.user, args.formats, args.days)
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


if __name__ == '__main__':
    main()
