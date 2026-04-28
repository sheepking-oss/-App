import sys
import json
from datetime import datetime, timedelta
from typing import Dict, Any, Optional

sys.path.insert(0, '.')

from config import config
from data_fetcher import DataFetcher
from health_analyzer import HealthAnalyzer


class RealtimeAnalyzer:
    def __init__(self):
        self.data_fetcher = DataFetcher()
        self.analyzer = HealthAnalyzer()
    
    def get_weekly_report(
        self, 
        user_id: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        days: int = 7
    ) -> Dict[str, Any]:
        try:
            user = self.data_fetcher.get_user_by_id(user_id)
            if not user:
                return {
                    'success': False,
                    'error': 'USER_NOT_FOUND',
                    'message': f'未找到用户: {user_id}'
                }
            
            if start_date and end_date:
                pass
            else:
                end_date = datetime.now()
                start_date = end_date - timedelta(days=days-1)
                start_date_str = start_date.strftime('%Y-%m-%d')
                end_date_str = end_date.strftime('%Y-%m-%d')
            
            check_ins = self.data_fetcher.get_check_in_records(
                user_id,
                start_date_str,
                end_date_str
            )
            
            exercises = self.data_fetcher.get_exercise_records(
                user_id,
                start_date_str,
                end_date_str
            )
            
            if check_ins.empty:
                return {
                    'success': True,
                    'data': {
                        'user_id': user_id,
                        'user': user,
                        'check_in_count': 0,
                        'message': '本周暂无打卡记录'
                    },
                    'generated_at': datetime.now().isoformat()
                }
            
            stats = self._build_statistics(
                check_ins, 
                exercises, 
                user, 
                start_date_str, 
                end_date_str,
                days
            )
            
            report = self.analyzer.generate_weekly_report(stats)
            
            return {
                'success': True,
                'data': report,
                'generated_at': datetime.now().isoformat(),
                'is_live': True
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': 'ANALYSIS_ERROR',
                'message': str(e)
            }
    
    def get_custom_report(
        self,
        user_id: str,
        start_date: str,
        end_date: str
    ) -> Dict[str, Any]:
        try:
            user = self.data_fetcher.get_user_by_id(user_id)
            if not user:
                return {
                    'success': False,
                    'error': 'USER_NOT_FOUND',
                    'message': f'未找到用户: {user_id}'
                }
            
            check_ins = self.data_fetcher.get_check_in_records(
                user_id,
                start_date,
                end_date
            )
            
            exercises = self.data_fetcher.get_exercise_records(
                user_id,
                start_date,
                end_date
            )
            
            if check_ins.empty:
                return {
                    'success': True,
                    'data': {
                        'user_id': user_id,
                        'user': user,
                        'check_in_count': 0,
                        'message': '该时间段暂无打卡记录'
                    },
                    'generated_at': datetime.now().isoformat()
                }
            
            start_dt = datetime.strptime(start_date, '%Y-%m-%d')
            end_dt = datetime.strptime(end_date, '%Y-%m-%d')
            days = (end_dt - start_dt).days + 1
            
            stats = self._build_statistics(
                check_ins, 
                exercises, 
                user, 
                start_date, 
                end_date,
                days
            )
            
            stats['period']['type'] = 'custom'
            
            report = self.analyzer.generate_weekly_report(stats)
            report['report_type'] = 'custom_health_report'
            
            return {
                'success': True,
                'data': report,
                'generated_at': datetime.now().isoformat(),
                'is_live': True
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': 'ANALYSIS_ERROR',
                'message': str(e)
            }
    
    def _build_statistics(
        self,
        check_ins,
        exercises,
        user,
        start_date: str,
        end_date: str,
        days: int
    ) -> Dict[str, Any]:
        stats = {
            'user_id': user.get('id'),
            'user': user,
            'period': {
                'start': start_date,
                'end': end_date,
                'days': days,
                'type': 'weekly'
            },
            'check_in_stats': {
                'total_days': days,
                'checked_in_days': len(check_ins),
                'completion_rate': round(len(check_ins) / days * 100, 1) if days > 0 else 0
            },
            'water_stats': {},
            'steps_stats': {},
            'sleep_stats': {},
            'weight_stats': {},
            'exercise_stats': {},
            'streak_stats': {}
        }
        
        if 'water' in check_ins.columns:
            water_data = check_ins['water'].dropna()
            stats['water_stats'] = {
                'avg_daily': round(water_data.mean(), 1) if len(water_data) > 0 else 0,
                'total': round(water_data.sum(), 1) if len(water_data) > 0 else 0,
                'days_completed': int(check_ins['waterCompleted'].sum()) if 'waterCompleted' in check_ins.columns else 0,
                'goal': config.DEFAULT_WATER_GOAL
            }
        
        if 'steps' in check_ins.columns:
            steps_data = check_ins['steps'].dropna()
            stats['steps_stats'] = {
                'avg_daily': round(steps_data.mean(), 1) if len(steps_data) > 0 else 0,
                'total': int(steps_data.sum()) if len(steps_data) > 0 else 0,
                'days_completed': int(check_ins['stepsCompleted'].sum()) if 'stepsCompleted' in check_ins.columns else 0,
                'goal': config.DEFAULT_STEPS_GOAL
            }
        
        if 'sleepHours' in check_ins.columns:
            sleep_data = check_ins['sleepHours'].dropna()
            stats['sleep_stats'] = {
                'avg_daily': round(sleep_data.mean(), 1) if len(sleep_data) > 0 else 0,
                'total': round(sleep_data.sum(), 1) if len(sleep_data) > 0 else 0,
                'days_completed': int(check_ins['sleepCompleted'].sum()) if 'sleepCompleted' in check_ins.columns else 0,
                'goal': config.DEFAULT_SLEEP_GOAL
            }
        
        if 'weight' in check_ins.columns:
            weight_data = check_ins['weight'].dropna()
            if len(weight_data) > 0:
                stats['weight_stats'] = {
                    'avg': round(weight_data.mean(), 1),
                    'min': round(weight_data.min(), 1),
                    'max': round(weight_data.max(), 1),
                    'trend': self._calculate_weight_trend(check_ins)
                }
        
        if not exercises.empty:
            stats['exercise_stats'] = {
                'total_sessions': len(exercises),
                'total_duration': int(exercises['duration'].sum()) if 'duration' in exercises.columns else 0,
                'total_calories': round(exercises['calories'].sum(), 1) if 'calories' in exercises.columns and exercises['calories'].notna().any() else 0,
                'total_distance': round(exercises['distance'].sum(), 1) if 'distance' in exercises.columns and exercises['distance'].notna().any() else 0,
                'by_type': self._summarize_exercises_by_type(exercises)
            }
        
        if user:
            stats['streak_stats'] = {
                'current_streak': user.get('streak', 0),
                'longest_streak': user.get('longestStreak', 0),
                'total_check_ins': user.get('totalCheckIns', 0)
            }
        
        return stats
    
    def _calculate_weight_trend(self, check_ins) -> str:
        if 'weight' not in check_ins.columns:
            return 'stable'
        
        weights = check_ins['weight'].dropna()
        if len(weights) < 2:
            return 'stable'
        
        weights = weights.sort_index()
        first_weight = weights.iloc[0]
        last_weight = weights.iloc[-1]
        diff = last_weight - first_weight
        
        if abs(diff) < 0.5:
            return 'stable'
        elif diff > 0:
            return 'gaining'
        else:
            return 'losing'
    
    def _summarize_exercises_by_type(self, exercises) -> Dict[str, Dict[str, Any]]:
        if exercises.empty:
            return {}
        
        result = {}
        for exercise_type in exercises['exerciseType'].unique():
            type_df = exercises[exercises['exerciseType'] == exercise_type]
            result[exercise_type] = {
                'count': len(type_df),
                'total_duration': int(type_df['duration'].sum()) if 'duration' in type_df.columns else 0,
                'total_calories': round(type_df['calories'].sum(), 1) if 'calories' in type_df.columns and type_df['calories'].notna().any() else 0
            }
        
        return result
    
    def close(self):
        self.data_fetcher.close()


def analyze_weekly(user_id: str, days: int = 7) -> str:
    analyzer = RealtimeAnalyzer()
    try:
        result = analyzer.get_weekly_report(user_id, days=days)
        return json.dumps(result, ensure_ascii=False, default=str)
    finally:
        analyzer.close()


def analyze_custom(user_id: str, start_date: str, end_date: str) -> str:
    analyzer = RealtimeAnalyzer()
    try:
        result = analyzer.get_custom_report(user_id, start_date, end_date)
        return json.dumps(result, ensure_ascii=False, default=str)
    finally:
        analyzer.close()


if __name__ == '__main__':
    import argparse
    
    parser = argparse.ArgumentParser(description='实时健康分析')
    parser.add_argument('--user-id', required=True, help='用户ID')
    parser.add_argument('--type', choices=['weekly', 'custom'], default='weekly', help='报告类型')
    parser.add_argument('--days', type=int, default=7, help='周报告天数')
    parser.add_argument('--start-date', help='自定义开始日期 (YYYY-MM-DD)')
    parser.add_argument('--end-date', help='自定义结束日期 (YYYY-MM-DD)')
    
    args = parser.parse_args()
    
    if args.type == 'weekly':
        output = analyze_weekly(args.user_id, args.days)
    else:
        if not args.start_date or not args.end_date:
            print(json.dumps({
                'success': False,
                'error': 'MISSING_PARAMS',
                'message': '自定义报告需要 start-date 和 end-date 参数'
            }, ensure_ascii=False))
            sys.exit(1)
        output = analyze_custom(args.user_id, args.start_date, args.end_date)
    
    print(output)
