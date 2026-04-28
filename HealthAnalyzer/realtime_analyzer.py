import logging
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, Any, Optional, List
from data_fetcher import DataFetcher
from health_analyzer import HealthAnalyzer
from config import config

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class RealtimeAnalyzer:
    def __init__(self, db_path: Optional[str] = None):
        self.db_path = db_path or config.DATABASE_PATH
        self.data_fetcher = DataFetcher(self.db_path)
        self.analyzer = HealthAnalyzer()
        
    def _calculate_streak_from_records(self, check_in_dates: List[str], reference_date: str) -> Dict[str, int]:
        if not check_in_dates:
            return {'current_streak': 0, 'longest_streak': 0}
        
        sorted_dates = sorted(check_in_dates, reverse=True)
        today = reference_date
        yesterday = self._subtract_days(today, 1)
        
        has_today = today in check_in_dates
        has_yesterday = yesterday in check_in_dates
        
        current_streak = 0
        longest_streak = 0
        
        start_date = None
        if has_today:
            start_date = today
        elif has_yesterday:
            start_date = yesterday
        
        if start_date:
            current_streak = 1
            check_date = self._subtract_days(start_date, 1)
            while check_date in check_in_dates:
                current_streak += 1
                check_date = self._subtract_days(check_date, 1)
        
        sorted_asc = sorted(check_in_dates)
        if sorted_asc:
            temp_streak = 1
            longest_streak = 1
            for i in range(1, len(sorted_asc)):
                days_diff = self._days_between(sorted_asc[i-1], sorted_asc[i])
                if days_diff == 1:
                    temp_streak += 1
                    if temp_streak > longest_streak:
                        longest_streak = temp_streak
                else:
                    temp_streak = 1
        
        return {
            'current_streak': current_streak,
            'longest_streak': longest_streak
        }
    
    def _format_date(self, date: datetime) -> str:
        return date.strftime('%Y-%m-%d')
    
    def _parse_date(self, date_str: str) -> datetime:
        return datetime.strptime(date_str, '%Y-%m-%d')
    
    def _subtract_days(self, date_str: str, days: int) -> str:
        date = self._parse_date(date_str)
        return self._format_date(date - timedelta(days=days))
    
    def _add_days(self, date_str: str, days: int) -> str:
        date = self._parse_date(date_str)
        return self._format_date(date + timedelta(days=days))
    
    def _days_between(self, date1: str, date2: str) -> int:
        d1 = self._parse_date(date1)
        d2 = self._parse_date(date2)
        return abs((d2 - d1).days)
    
    def get_weekly_analysis(
        self, 
        user_id: str, 
        end_date: Optional[str] = None,
        days: int = 7
    ) -> Dict[str, Any]:
        logger.info(f"实时分析用户 {user_id} 的健康数据 (最近 {days} 天)")
        
        if end_date is None:
            end_date = self._format_date(datetime.now())
        
        start_date = self._subtract_days(end_date, days)
        
        try:
            user = self.data_fetcher.get_user_by_id(user_id)
            if not user:
                return {
                    'success': False,
                    'error': f'未找到用户: {user_id}',
                    'error_code': 'USER_NOT_FOUND'
                }
            
            check_ins = self.data_fetcher.get_check_in_records(
                user_id, 
                start_date=start_date, 
                end_date=end_date
            )
            
            exercises = self.data_fetcher.get_exercise_records(
                user_id,
                start_date=start_date,
                end_date=end_date
            )
            
            if check_ins.empty:
                return {
                    'success': True,
                    'data': {
                        'report_type': 'weekly_health_report',
                        'generated_at': datetime.now().isoformat(),
                        'period': {
                            'start': start_date,
                            'end': end_date,
                            'days': days
                        },
                        'user': user,
                        'summary': {
                            'check_in_days': 0,
                            'total_days': days,
                            'completion_rate': 0.0,
                            'overall_score': 0.0,
                            'overall_status': 'no_data',
                            'overall_status_display': '暂无数据',
                            'overall_message': '本周暂无打卡记录，请坚持每天打卡。'
                        },
                        'message': '本周暂无打卡记录'
                    }
                }
            
            check_in_dates = check_ins['checkInDate'].dt.strftime('%Y-%m-%d').tolist()
            streak_info = self._calculate_streak_from_records(check_in_dates, end_date)
            
            stats = self._build_statistics(
                check_ins, 
                exercises, 
                user, 
                start_date, 
                end_date, 
                days,
                streak_info
            )
            
            report = self.analyzer.generate_weekly_report(stats)
            
            return {
                'success': True,
                'data': report
            }
            
        except Exception as e:
            logger.error(f"实时分析时出错: {str(e)}", exc_info=True)
            return {
                'success': False,
                'error': str(e),
                'error_code': 'ANALYSIS_ERROR'
            }
    
    def _build_statistics(
        self, 
        check_ins, 
        exercises, 
        user, 
        start_date, 
        end_date, 
        days,
        streak_info
    ) -> Dict[str, Any]:
        stats = {
            'user_id': user.get('id') if user else None,
            'user': user,
            'period': {
                'start': start_date,
                'end': end_date,
                'days': days
            },
            'check_in_stats': {
                'total_days': days,
                'checked_in_days': len(check_ins),
                'completion_rate': round(len(check_ins) / days * 100, 1) if days > 0 else 0
            }
        }
        
        stats['water_stats'] = self._calculate_water_stats(check_ins)
        stats['steps_stats'] = self._calculate_steps_stats(check_ins)
        stats['sleep_stats'] = self._calculate_sleep_stats(check_ins)
        stats['weight_stats'] = self._calculate_weight_stats(check_ins)
        stats['exercise_stats'] = self._calculate_exercise_stats(exercises)
        stats['streak_stats'] = {
            'current_streak': streak_info.get('current_streak', 0),
            'longest_streak': streak_info.get('longest_streak', 0),
            'total_check_ins': user.get('totalCheckIns', len(check_ins)) if user else len(check_ins)
        }
        
        return stats
    
    def _calculate_water_stats(self, check_ins) -> Dict[str, Any]:
        if 'water' not in check_ins.columns:
            return {'avg_daily': 0, 'total': 0, 'days_completed': 0, 'goal': config.DEFAULT_WATER_GOAL}
        
        avg_daily = round(check_ins['water'].mean(), 1) if check_ins['water'].notna().any() else 0
        total = round(check_ins['water'].sum(), 1) if check_ins['water'].notna().any() else 0
        days_completed = int(check_ins['waterCompleted'].sum()) if 'waterCompleted' in check_ins.columns and check_ins['waterCompleted'].notna().any() else 0
        
        return {
            'avg_daily': avg_daily,
            'total': total,
            'days_completed': days_completed,
            'goal': config.DEFAULT_WATER_GOAL
        }
    
    def _calculate_steps_stats(self, check_ins) -> Dict[str, Any]:
        if 'steps' not in check_ins.columns:
            return {'avg_daily': 0, 'total': 0, 'days_completed': 0, 'goal': config.DEFAULT_STEPS_GOAL}
        
        avg_daily = round(check_ins['steps'].mean(), 1) if check_ins['steps'].notna().any() else 0
        total = int(check_ins['steps'].sum()) if check_ins['steps'].notna().any() else 0
        days_completed = int(check_ins['stepsCompleted'].sum()) if 'stepsCompleted' in check_ins.columns and check_ins['stepsCompleted'].notna().any() else 0
        
        return {
            'avg_daily': avg_daily,
            'total': total,
            'days_completed': days_completed,
            'goal': config.DEFAULT_STEPS_GOAL
        }
    
    def _calculate_sleep_stats(self, check_ins) -> Dict[str, Any]:
        if 'sleepHours' not in check_ins.columns:
            return {'avg_daily': 0, 'total': 0, 'days_completed': 0, 'goal': config.DEFAULT_SLEEP_GOAL}
        
        avg_daily = round(check_ins['sleepHours'].mean(), 1) if check_ins['sleepHours'].notna().any() else 0
        total = round(check_ins['sleepHours'].sum(), 1) if check_ins['sleepHours'].notna().any() else 0
        days_completed = int(check_ins['sleepCompleted'].sum()) if 'sleepCompleted' in check_ins.columns and check_ins['sleepCompleted'].notna().any() else 0
        
        return {
            'avg_daily': avg_daily,
            'total': total,
            'days_completed': days_completed,
            'goal': config.DEFAULT_SLEEP_GOAL
        }
    
    def _calculate_weight_stats(self, check_ins) -> Dict[str, Any]:
        if 'weight' not in check_ins.columns:
            return {}
        
        weights = check_ins['weight'].dropna()
        if len(weights) < 1:
            return {}
        
        avg = round(weights.mean(), 1)
        min_val = round(weights.min(), 1)
        max_val = round(weights.max(), 1)
        
        trend = 'stable'
        if len(weights) >= 2:
            first = weights.iloc[0]
            last = weights.iloc[-1]
            diff = last - first
            if abs(diff) >= 0.5:
                trend = 'gaining' if diff > 0 else 'losing'
        
        return {
            'avg': avg,
            'min': min_val,
            'max': max_val,
            'trend': trend
        }
    
    def _calculate_exercise_stats(self, exercises) -> Dict[str, Any]:
        if exercises.empty:
            return {}
        
        total_sessions = len(exercises)
        total_duration = int(exercises['duration'].sum()) if 'duration' in exercises.columns else 0
        total_calories = round(exercises['calories'].sum(), 1) if 'calories' in exercises.columns and exercises['calories'].notna().any() else 0
        total_distance = round(exercises['distance'].sum(), 1) if 'distance' in exercises.columns and exercises['distance'].notna().any() else 0
        
        by_type = {}
        if 'exerciseType' in exercises.columns:
            for ex_type in exercises['exerciseType'].unique():
                type_df = exercises[exercises['exerciseType'] == ex_type]
                by_type[ex_type] = {
                    'count': len(type_df),
                    'total_duration': int(type_df['duration'].sum()) if 'duration' in type_df.columns else 0,
                    'total_calories': round(type_df['calories'].sum(), 1) if 'calories' in type_df.columns and type_df['calories'].notna().any() else 0
                }
        
        return {
            'total_sessions': total_sessions,
            'total_duration': total_duration,
            'total_calories': total_calories,
            'total_distance': total_distance,
            'by_type': by_type
        }
    
    def get_daily_analysis(
        self, 
        user_id: str, 
        date: Optional[str] = None
    ) -> Dict[str, Any]:
        if date is None:
            date = self._format_date(datetime.now())
        
        logger.info(f"实时分析用户 {user_id} 的 {date} 数据")
        
        try:
            user = self.data_fetcher.get_user_by_id(user_id)
            if not user:
                return {
                    'success': False,
                    'error': f'未找到用户: {user_id}',
                    'error_code': 'USER_NOT_FOUND'
                }
            
            check_ins = self.data_fetcher.get_check_in_records(
                user_id,
                start_date=date,
                end_date=date
            )
            
            exercises = self.data_fetcher.get_exercise_records(
                user_id,
                start_date=date,
                end_date=date
            )
            
            check_in_dates = []
            if not check_ins.empty:
                check_in_dates = check_ins['checkInDate'].dt.strftime('%Y-%m-%d').tolist()
            
            streak_info = self._calculate_streak_from_records(check_in_dates, date)
            
            daily_data = {
                'date': date,
                'has_check_in': not check_ins.empty,
                'check_in': None,
                'exercises': [],
                'streak': streak_info
            }
            
            if not check_ins.empty:
                check_in = check_ins.iloc[0]
                daily_data['check_in'] = {
                    'check_in_time': str(check_in.get('checkInTime', '')),
                    'water': float(check_in.get('water', 0)) if pd.notna(check_in.get('water')) else 0,
                    'water_completed': bool(check_in.get('waterCompleted', False)),
                    'weight': float(check_in.get('weight', 0)) if pd.notna(check_in.get('weight')) else None,
                    'steps': int(check_in.get('steps', 0)) if pd.notna(check_in.get('steps')) else 0,
                    'steps_completed': bool(check_in.get('stepsCompleted', False)),
                    'sleep_hours': float(check_in.get('sleepHours', 0)) if pd.notna(check_in.get('sleepHours')) else 0,
                    'sleep_completed': bool(check_in.get('sleepCompleted', False)),
                    'mood': str(check_in.get('mood', '')) if pd.notna(check_in.get('mood')) else None,
                    'notes': str(check_in.get('notes', '')) if pd.notna(check_in.get('notes')) else None
                }
            
            if not exercises.empty:
                for _, ex in exercises.iterrows():
                    daily_data['exercises'].append({
                        'exercise_type': str(ex.get('exerciseType', '')),
                        'duration': int(ex.get('duration', 0)) if pd.notna(ex.get('duration')) else 0,
                        'calories': float(ex.get('calories', 0)) if pd.notna(ex.get('calories')) else 0,
                        'distance': float(ex.get('distance', 0)) if pd.notna(ex.get('distance')) else 0,
                        'intensity': str(ex.get('intensity', '')) if pd.notna(ex.get('intensity')) else None,
                        'notes': str(ex.get('notes', '')) if pd.notna(ex.get('notes')) else None
                    })
            
            return {
                'success': True,
                'data': {
                    'report_type': 'daily_health_report',
                    'generated_at': datetime.now().isoformat(),
                    'user': user,
                    'daily_data': daily_data
                }
            }
            
        except Exception as e:
            logger.error(f"获取每日数据时出错: {str(e)}", exc_info=True)
            return {
                'success': False,
                'error': str(e),
                'error_code': 'ANALYSIS_ERROR'
            }
    
    def close(self):
        self.data_fetcher.close()
