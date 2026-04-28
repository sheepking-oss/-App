import logging
from flask import Flask, jsonify, request
from flask_cors import CORS
from datetime import datetime
from typing import Optional
import os

from config import config
from realtime_analyzer import RealtimeAnalyzer

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

analyzer: Optional[RealtimeAnalyzer] = None


def get_analyzer() -> RealtimeAnalyzer:
    global analyzer
    if analyzer is None:
        analyzer = RealtimeAnalyzer(config.DATABASE_PATH)
    return analyzer


@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'ok',
        'service': 'health_analysis_api',
        'timestamp': datetime.now().isoformat()
    })


@app.route('/api/v1/analysis/weekly/<user_id>', methods=['GET'])
def get_weekly_analysis(user_id: str):
    try:
        end_date = request.args.get('end_date')
        days = request.args.get('days', default=7, type=int)
        
        analyzer_instance = get_analyzer()
        result = analyzer_instance.get_weekly_analysis(
            user_id=user_id,
            end_date=end_date,
            days=days
        )
        
        if result['success']:
            return jsonify({
                'success': True,
                'data': result['data']
            })
        else:
            return jsonify({
                'success': False,
                'error': result.get('error', '未知错误'),
                'error_code': result.get('error_code', 'UNKNOWN_ERROR')
            }), 400
            
    except Exception as e:
        logger.error(f"获取周分析时出错: {str(e)}", exc_info=True)
        return jsonify({
            'success': False,
            'error': str(e),
            'error_code': 'INTERNAL_ERROR'
        }), 500


@app.route('/api/v1/analysis/daily/<user_id>', methods=['GET'])
def get_daily_analysis(user_id: str):
    try:
        date = request.args.get('date')
        
        analyzer_instance = get_analyzer()
        result = analyzer_instance.get_daily_analysis(
            user_id=user_id,
            date=date
        )
        
        if result['success']:
            return jsonify({
                'success': True,
                'data': result['data']
            })
        else:
            return jsonify({
                'success': False,
                'error': result.get('error', '未知错误'),
                'error_code': result.get('error_code', 'UNKNOWN_ERROR')
            }), 400
            
    except Exception as e:
        logger.error(f"获取日分析时出错: {str(e)}", exc_info=True)
        return jsonify({
            'success': False,
            'error': str(e),
            'error_code': 'INTERNAL_ERROR'
        }), 500


@app.route('/api/v1/analysis/refresh/<user_id>', methods=['POST'])
def refresh_analysis(user_id: str):
    try:
        end_date = request.args.get('end_date')
        days = request.args.get('days', default=7, type=int)
        
        logger.info(f"刷新用户 {user_id} 的分析数据")
        
        analyzer_instance = get_analyzer()
        result = analyzer_instance.get_weekly_analysis(
            user_id=user_id,
            end_date=end_date,
            days=days
        )
        
        if result['success']:
            return jsonify({
                'success': True,
                'message': '分析数据已刷新',
                'refreshed_at': datetime.now().isoformat(),
                'data': result['data']
            })
        else:
            return jsonify({
                'success': False,
                'error': result.get('error', '未知错误'),
                'error_code': result.get('error_code', 'UNKNOWN_ERROR')
            }), 400
            
    except Exception as e:
        logger.error(f"刷新分析时出错: {str(e)}", exc_info=True)
        return jsonify({
            'success': False,
            'error': str(e),
            'error_code': 'INTERNAL_ERROR'
        }), 500


@app.teardown_appcontext
def close_analyzer(exception=None):
    global analyzer
    if analyzer is not None:
        analyzer.close()
        analyzer = None


def run_server(host: str = '127.0.0.1', port: int = 5001, debug: bool = False):
    logger.info(f"启动健康分析 API 服务: http://{host}:{port}")
    logger.info(f"数据库路径: {config.DATABASE_PATH}")
    logger.info(f"API 端点:")
    logger.info(f"  GET  /health - 健康检查")
    logger.info(f"  GET  /api/v1/analysis/weekly/<user_id> - 周分析")
    logger.info(f"  GET  /api/v1/analysis/daily/<user_id> - 日分析")
    logger.info(f"  POST /api/v1/analysis/refresh/<user_id> - 刷新分析")
    
    app.run(host=host, port=port, debug=debug, threaded=True)


if __name__ == '__main__':
    run_server()
