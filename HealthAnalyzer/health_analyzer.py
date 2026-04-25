import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from config import config


class HealthAnalyzer:
    def __init__(self):
        self.recommendations = config.RECOMMENDATIONS
    
    def analyze_water_intake(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        water_stats = stats.get('water_stats', {})
        avg_water = water_stats.get('avg_daily', 0)
        goal = water_stats.get('goal', config.DEFAULT_WATER_GOAL)
        days_completed = water_stats.get('days_completed', 0)
        total_days = stats.get('check_in_stats', {}).get('checked_in_days', 0)
        
        percentage = (avg_water / goal * 100) if goal > 0 else 0
        completion_rate = (days_completed / total_days * 100) if total_days > 0 else 0
        
        if avg_water < goal * 0.5:
            level = 'low'
        elif avg_water < goal * 0.8:
            level = 'low'
        elif avg_water < goal * 1.2:
            level = 'normal'
        else:
            level = 'high'
        
        return {
            'metric': 'water_intake',
            'display_name': '饮水',
            'average': avg_water,
            'goal': goal,
            'percentage': round(percentage, 1),
            'days_completed': days_completed,
            'completion_rate': round(completion_rate, 1),
            'level': level,
            'status': 'good' if level == 'normal' or level == 'high' else 'needs_attention',
            'recommendation': self.recommendations['water'][level]
        }
    
    def analyze_steps(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        steps_stats = stats.get('steps_stats', {})
        avg_steps = steps_stats.get('avg_daily', 0)
        goal = steps_stats.get('goal', config.DEFAULT_STEPS_GOAL)
        days_completed = steps_stats.get('days_completed', 0)
        total_days = stats.get('check_in_stats', {}).get('checked_in_days', 0)
        
        percentage = (avg_steps / goal * 100) if goal > 0 else 0
        completion_rate = (days_completed / total_days * 100) if total_days > 0 else 0
        
        if avg_steps < goal * 0.5:
            level = 'low'
        elif avg_steps < goal * 0.8:
            level = 'low'
        elif avg_steps < goal * 1.5:
            level = 'normal'
        else:
            level = 'high'
        
        return {
            'metric': 'steps',
            'display_name': '步数',
            'average': avg_steps,
            'goal': goal,
            'percentage': round(percentage, 1),
            'days_completed': days_completed,
            'completion_rate': round(completion_rate, 1),
            'level': level,
            'status': 'good' if level == 'normal' or level == 'high' else 'needs_attention',
            'recommendation': self.recommendations['steps'][level]
        }
    
    def analyze_sleep(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        sleep_stats = stats.get('sleep_stats', {})
        avg_sleep = sleep_stats.get('avg_daily', 0)
        goal = sleep_stats.get('goal', config.DEFAULT_SLEEP_GOAL)
        days_completed = sleep_stats.get('days_completed', 0)
        total_days = stats.get('check_in_stats', {}).get('checked_in_days', 0)
        
        percentage = (avg_sleep / goal * 100) if goal > 0 else 0
        completion_rate = (days_completed / total_days * 100) if total_days > 0 else 0
        
        if avg_sleep < 6:
            level = 'low'
        elif avg_sleep < 10:
            level = 'normal'
        else:
            level = 'high'
        
        return {
            'metric': 'sleep',
            'display_name': '睡眠',
            'average': avg_sleep,
            'goal': goal,
            'percentage': round(percentage, 1),
            'days_completed': days_completed,
            'completion_rate': round(completion_rate, 1),
            'level': level,
            'status': 'good' if level == 'normal' else 'needs_attention',
            'recommendation': self.recommendations['sleep'][level]
        }
    
    def analyze_weight(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        weight_stats = stats.get('weight_stats', {})
        
        if not weight_stats:
            return {
                'metric': 'weight',
                'display_name': '体重',
                'has_data': False,
                'status': 'no_data',
                'recommendation': '建议定期记录体重以便跟踪变化趋势。'
            }
        
        avg_weight = weight_stats.get('avg')
        min_weight = weight_stats.get('min')
        max_weight = weight_stats.get('max')
        trend = weight_stats.get('trend', 'stable')
        
        return {
            'metric': 'weight',
            'display_name': '体重',
            'has_data': True,
            'average': avg_weight,
            'min': min_weight,
            'max': max_weight,
            'trend': trend,
            'trend_display': {
                'stable': '稳定',
                'gaining': '上升',
                'losing': '下降'
            }.get(trend, '稳定'),
            'status': 'good' if trend == 'stable' else 'needs_attention',
            'recommendation': self.recommendations['weight'][trend]
        }
    
    def analyze_exercise(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        exercise_stats = stats.get('exercise_stats', {})
        
        if not exercise_stats:
            return {
                'metric': 'exercise',
                'display_name': '运动',
                'has_data': False,
                'status': 'no_data',
                'recommendation': '建议每周进行至少150分钟的中等强度有氧运动。'
            }
        
        total_sessions = exercise_stats.get('total_sessions', 0)
        total_duration = exercise_stats.get('total_duration', 0)
        total_calories = exercise_stats.get('total_calories', 0)
        by_type = exercise_stats.get('by_type', {})
        
        avg_duration_per_session = total_duration / total_sessions if total_sessions > 0 else 0
        
        if total_sessions == 0:
            level = 'low'
        elif total_sessions < 3:
            level = 'low'
        elif total_sessions < 5:
            level = 'normal'
        else:
            level = 'high'
        
        return {
            'metric': 'exercise',
            'display_name': '运动',
            'has_data': True,
            'total_sessions': total_sessions,
            'total_duration': total_duration,
            'total_calories': total_calories,
            'avg_duration_per_session': round(avg_duration_per_session, 1),
            'by_type': by_type,
            'level': level,
            'status': 'good' if level in ['normal', 'high'] else 'needs_attention',
            'recommendation': self.recommendations['exercise'][level]
        }
    
    def analyze_streak(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        streak_stats = stats.get('streak_stats', {})
        check_in_stats = stats.get('check_in_stats', {})
        
        current_streak = streak_stats.get('current_streak', 0)
        longest_streak = streak_stats.get('longest_streak', 0)
        total_check_ins = streak_stats.get('total_check_ins', 0)
        weekly_completion = check_in_stats.get('completion_rate', 0)
        
        if current_streak >= 30:
            level = 'excellent'
        elif current_streak >= 7:
            level = 'good'
        else:
            level = 'needs_improvement'
        
        return {
            'metric': 'streak',
            'display_name': '打卡连续性',
            'current_streak': current_streak,
            'longest_streak': longest_streak,
            'total_check_ins': total_check_ins,
            'weekly_completion_rate': weekly_completion,
            'level': level,
            'status': 'good' if level in ['excellent', 'good'] else 'needs_attention',
            'recommendation': self.recommendations['streak'][level]
        }
    
    def analyze_overall(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        water_analysis = self.analyze_water_intake(stats)
        steps_analysis = self.analyze_steps(stats)
        sleep_analysis = self.analyze_sleep(stats)
        weight_analysis = self.analyze_weight(stats)
        exercise_analysis = self.analyze_exercise(stats)
        streak_analysis = self.analyze_streak(stats)
        
        all_analyses = [
            water_analysis,
            steps_analysis,
            sleep_analysis,
            streak_analysis
        ]
        
        if weight_analysis.get('has_data', False):
            all_analyses.append(weight_analysis)
        if exercise_analysis.get('has_data', False):
            all_analyses.append(exercise_analysis)
        
        good_count = sum(1 for a in all_analyses if a.get('status') == 'good')
        needs_attention_count = sum(1 for a in all_analyses if a.get('status') == 'needs_attention')
        
        overall_score = round(good_count / len(all_analyses) * 100, 1) if all_analyses else 0
        
        if overall_score >= 80:
            overall_status = 'excellent'
            overall_message = '太棒了！您的健康习惯非常好，继续保持！'
        elif overall_score >= 60:
            overall_status = 'good'
            overall_message = '做得不错！还有一些可以改进的地方。'
        elif overall_score >= 40:
            overall_status = 'fair'
            overall_message = '您的健康习惯需要改进，请关注下面的建议。'
        else:
            overall_status = 'needs_improvement'
            overall_message = '建议您开始建立健康的生活习惯，从每天打卡开始！'
        
        return {
            'overall': {
                'score': overall_score,
                'status': overall_status,
                'status_display': {
                    'excellent': '优秀',
                    'good': '良好',
                    'fair': '一般',
                    'needs_improvement': '需要改进'
                }.get(overall_status, '未知'),
                'message': overall_message,
                'good_count': good_count,
                'needs_attention_count': needs_attention_count
            },
            'details': {
                'water': water_analysis,
                'steps': steps_analysis,
                'sleep': sleep_analysis,
                'weight': weight_analysis,
                'exercise': exercise_analysis,
                'streak': streak_analysis
            },
            'recommendations': {
                'priority': self._get_priority_recommendations([
                    water_analysis,
                    steps_analysis,
                    sleep_analysis,
                    weight_analysis,
                    exercise_analysis,
                    streak_analysis
                ]),
                'all': self._get_all_recommendations([
                    water_analysis,
                    steps_analysis,
                    sleep_analysis,
                    weight_analysis,
                    exercise_analysis,
                    streak_analysis
                ])
            }
        }
    
    def _get_priority_recommendations(self, analyses: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        priority = []
        for analysis in analyses:
            if analysis.get('status') == 'needs_attention':
                priority.append({
                    'metric': analysis.get('metric'),
                    'display_name': analysis.get('display_name'),
                    'recommendation': analysis.get('recommendation')
                })
        return priority[:3]
    
    def _get_all_recommendations(self, analyses: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return [
            {
                'metric': a.get('metric'),
                'display_name': a.get('display_name'),
                'status': a.get('status'),
                'recommendation': a.get('recommendation')
            }
            for a in analyses
        ]
    
    def generate_weekly_report(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        overall_analysis = self.analyze_overall(stats)
        
        report = {
            'report_type': 'weekly_health_report',
            'generated_at': datetime.now().isoformat(),
            'period': stats.get('period'),
            'user': stats.get('user'),
            'summary': {
                'check_in_days': stats.get('check_in_stats', {}).get('checked_in_days', 0),
                'total_days': stats.get('check_in_stats', {}).get('total_days', 7),
                'completion_rate': stats.get('check_in_stats', {}).get('completion_rate', 0),
                'overall_score': overall_analysis['overall']['score'],
                'overall_status': overall_analysis['overall']['status'],
                'overall_status_display': overall_analysis['overall']['status_display'],
                'overall_message': overall_analysis['overall']['message']
            },
            'detailed_analysis': overall_analysis['details'],
            'recommendations': overall_analysis['recommendations'],
            'raw_statistics': {
                'water': stats.get('water_stats', {}),
                'steps': stats.get('steps_stats', {}),
                'sleep': stats.get('sleep_stats', {}),
                'weight': stats.get('weight_stats', {}),
                'exercise': stats.get('exercise_stats', {}),
                'streak': stats.get('streak_stats', {})
            }
        }
        
        return report
