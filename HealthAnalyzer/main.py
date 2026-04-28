import argparse
import sys
import logging
from datetime import datetime

from config import config
from data_fetcher import DataFetcher
from health_analyzer import HealthAnalyzer
from report_generator import ReportGenerator
from scheduler import AnalysisScheduler
from realtime_analyzer import RealtimeAnalyzer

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


def run_realtime_analysis(
    user_id: str, 
    end_date: str = None,
    days: int = 7,
    output_formats: list = None
):
    logger.info(f"实时分析用户: {user_id} (最近 {days} 天)")
    
    analyzer = RealtimeAnalyzer()
    report_generator = ReportGenerator()
    
    try:
        result = analyzer.get_weekly_analysis(user_id, end_date, days)
        
        if not result['success']:
            print(f"\n✗ 分析失败: {result.get('error', '未知错误')}")
            return None
        
        report = result['data']
        
        if 'message' in report and report.get('summary', {}).get('check_in_days', 0) == 0:
            print(f"\n⚠️  {report['message']}")
            return None
        
        generated_files = report_generator.generate_report(report, user_id, output_formats or ['json', 'txt'])
        
        print("\n" + "=" * 60)
        print("        健康周报分析报告 (实时生成)")
        print("=" * 60)
        print(f"\n用户: {report.get('user', {}).get('nickname') or report.get('user', {}).get('username')}")
        print(f"分析周期: {report.get('period', {}).get('start')} 至 {report.get('period', {}).get('end')}")
        print(f"健康评分: {report.get('summary', {}).get('overall_score', 0)}分")
        print(f"总体状态: {report.get('summary', {}).get('overall_status_display', 'N/A')}")
        print(f"\n评价: {report.get('summary', {}).get('overall_message', '')}")
        
        print("\n--- 详细数据 ---")
        details = report.get('detailed_analysis', {})
        
        water = details.get('water', {})
        print(f"  饮水: {water.get('average', 0)}ml (目标: {water.get('goal', 0)}ml) - {water.get('percentage', 0)}%")
        
        steps = details.get('steps', {})
        print(f"  步数: {steps.get('average', 0)}步 (目标: {steps.get('goal', 0)}步) - {steps.get('percentage', 0)}%")
        
        sleep = details.get('sleep', {})
        print(f"  睡眠: {sleep.get('average', 0)}小时 (目标: {sleep.get('goal', 0)}小时) - {sleep.get('percentage', 0)}%")
        
        print("\n--- 生成的文件 ---")
        for fmt, filepath in generated_files.items():
            print(f"  [{fmt.upper()}] {filepath}")
        
        print("\n" + "=" * 60)
        
        return {
            'user_id': user_id,
            'report': report,
            'files': generated_files,
            'is_realtime': True
        }
        
    except Exception as e:
        logger.error(f"实时分析过程中出错: {str(e)}", exc_info=True)
        return None
    finally:
        analyzer.close()


def start_api_server(host: str = '127.0.0.1', port: int = 5001):
    logger.info("启动 HTTP API 服务")
    print(f"\n{'=' * 60}")
    print("      健康分析 API 服务已启动")
    print(f"{'=' * 60}")
    print(f"\n服务地址: http://{host}:{port}")
    print(f"数据库路径: {config.DATABASE_PATH}")
    print(f"\n可用接口:")
    print(f"  GET  /health                                      - 健康检查")
    print(f"  GET  /api/v1/analysis/weekly/<user_id>          - 周分析报告")
    print(f"  GET  /api/v1/analysis/daily/<user_id>           - 日分析报告")
    print(f"  POST /api/v1/analysis/refresh/<user_id>         - 刷新分析数据")
    print(f"\n查询参数:")
    print(f"  end_date=YYYY-MM-DD  - 指定结束日期 (默认今天)")
    print(f"  days=N                - 分析天数 (默认7天)")
    print(f"\n按 Ctrl+C 停止服务...\n")
    
    from api_server import run_server
    run_server(host=host, port=port)


def start_scheduler():
    logger.info("启动定时分析服务")
    print(f"\n{'=' * 60}")
    print("      健康分析定时服务已启动")
    print(f"{'=' * 60}")
    print(f"\n调度规则: {config.ANALYSIS_SCHEDULE}")
    print(f"输出目录: {config.OUTPUT_DIR}")
    print(f"\n注意: 此模式用于批量离线生成报告归档。")
    print(f"      如需实时分析，请使用 --realtime 或 --server 模式。")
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
  [推荐 - 实时模式]
    python main.py --realtime <user_id>          实时分析指定用户
    python main.py --realtime <user_id> --days 14  分析最近14天
    python main.py --server                        启动HTTP API服务
  
  [传统模式 - 离线生成]
    python main.py --user <user_id>               分析指定用户（使用缓存数据）
    python main.py --batch                         批量分析所有用户
    python main.py --scheduler                     启动定时分析服务
    python main.py --user <id> --formats json txt 指定输出格式
        '''
    )
    
    parser.add_argument(
        '--realtime', '-r',
        type=str,
        help='[推荐] 实时分析指定用户ID（每次从数据库拉取最新数据）'
    )
    
    parser.add_argument(
        '--server',
        action='store_true',
        help='[推荐] 启动 HTTP API 服务，供客户端实时调用'
    )
    
    parser.add_argument(
        '--host',
        type=str,
        default='127.0.0.1',
        help='API 服务监听地址（默认: 127.0.0.1）'
    )
    
    parser.add_argument(
        '--port', '-p',
        type=int,
        default=5001,
        help='API 服务端口（默认: 5001）'
    )
    
    parser.add_argument(
        '--end-date',
        type=str,
        help='分析结束日期（格式: YYYY-MM-DD，默认今天）'
    )
    
    parser.add_argument(
        '--days',
        type=int,
        default=7,
        help='分析天数（默认: 7天）'
    )
    
    parser.add_argument(
        '--user', '-u',
        type=str,
        help='[传统模式] 指定用户ID进行分析'
    )
    
    parser.add_argument(
        '--batch', '-b',
        action='store_true',
        help='[传统模式] 批量分析所有用户'
    )
    
    parser.add_argument(
        '--scheduler', '-s',
        action='store_true',
        help='[传统模式] 启动定时分析服务（每周日凌晨执行）'
    )
    
    parser.add_argument(
        '--formats', '-f',
        nargs='+',
        choices=['json', 'txt'],
        default=['json', 'txt'],
        help='输出格式（默认: json txt）'
    )
    
    args = parser.parse_args()
    
    mode_count = sum([
        bool(args.realtime), 
        args.server, 
        bool(args.user), 
        args.batch, 
        args.scheduler
    ])
    
    if mode_count != 1:
        parser.error('必须且只能指定一个操作模式: --realtime, --server, --user, --batch, 或 --scheduler')
    
    if args.realtime:
        result = run_realtime_analysis(
            args.realtime, 
            args.end_date, 
            args.days, 
            args.formats
        )
        if result:
            print("\n✓ 实时分析完成")
            sys.exit(0)
        else:
            print("\n✗ 分析失败或无数据")
            sys.exit(1)
    
    elif args.server:
        start_api_server(args.host, args.port)
        sys.exit(0)
    
    elif args.user:
        print("\n⚠️  警告: 使用 --user 模式，数据可能不是最新的。")
        print("    建议使用 --realtime 模式以获取实时分析结果。\n")
        result = run_single_analysis(args.user, args.formats)
        if result:
            print("\n✓ 分析完成")
            sys.exit(0)
        else:
            print("\n✗ 分析失败")
            sys.exit(1)
    
    elif args.batch:
        print("\n⚠️  警告: 使用 --batch 模式，数据可能不是最新的。")
        print("    建议使用 --realtime 模式以获取实时分析结果。\n")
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
