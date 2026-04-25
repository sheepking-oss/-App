import sqlite3
import pandas as pd
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
from sqlalchemy import create_engine, text

from config import config


class DataFetcher:
    def __init__(self, db_path: Optional[str] = None):
        self.db_path = db_path or config.DATABASE_PATH
        self.engine = create_engine(f'sqlite:///{self.db_path}')
    
    def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        query = """
        SELECT id, username, email, nickname, avatar, streak, 
               longestStreak, totalCheckIns, lastCheckInDate, createdAt
        FROM users
        WHERE id = :user_id
        """
        with self.engine.connect() as conn:
            result = conn.execute(text(query), {"user_id": user_id})
            row = result.fetchone()
            if row:
                return {
                    'id': row[0],
                    'username': row[1],
                    'email': row[2],
                    'nickname': row[3],
                    'avatar': row[4],
                    'streak': row[5],
                    'longestStreak': row[6],
                    'totalCheckIns': row[7],
                    'lastCheckInDate': row[8],
                    'createdAt': row[9]
                }
        return None
    
    def get_all_users(self) -> pd.DataFrame:
        query = """
        SELECT id, username, email, nickname, streak, longestStreak, totalCheckIns, lastCheckInDate
        FROM users
        """
        return pd.read_sql(query, self.engine)
    
    def get_check_in_records(
        self, 
        user_id: str, 
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        days: Optional[int] = None
    ) -> pd.DataFrame:
        query = """
        SELECT id, userId, checkInDate, checkInTime, water, waterCompleted,
               weight, steps, stepsCompleted, sleepHours, sleepCompleted,
               mood, notes, createdAt, updatedAt
        FROM check_in_records
        WHERE userId = :user_id
        """
        params = {"user_id": user_id}
        
        if days:
            end_date = datetime.now().strftime('%Y-%m-%d')
            start_date = (datetime.now() - timedelta(days=days)).strftime('%Y-%m-%d')
        
        if start_date:
            query += " AND checkInDate >= :start_date"
            params["start_date"] = start_date
        
        if end_date:
            query += " AND checkInDate <= :end_date"
            params["end_date"] = end_date
        
        query += " ORDER BY checkInDate ASC"
        
        df = pd.read_sql(text(query), self.engine, params=params)
        
        if not df.empty:
            df['checkInDate'] = pd.to_datetime(df['checkInDate'])
            df['createdAt'] = pd.to_datetime(df['createdAt'])
            df['updatedAt'] = pd.to_datetime(df['updatedAt'])
        
        return df
    
    def get_exercise_records(
        self,
        user_id: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        days: Optional[int] = None
    ) -> pd.DataFrame:
        query = """
        SELECT id, userId, exerciseDate, exerciseType, duration, calories,
               distance, intensity, notes, createdAt, updatedAt
        FROM exercise_records
        WHERE userId = :user_id
        """
        params = {"user_id": user_id}
        
        if days:
            end_date = datetime.now().strftime('%Y-%m-%d')
            start_date = (datetime.now() - timedelta(days=days)).strftime('%Y-%m-%d')
        
        if start_date:
            query += " AND exerciseDate >= :start_date"
            params["start_date"] = start_date
        
        if end_date:
            query += " AND exerciseDate <= :end_date"
            params["end_date"] = end_date
        
        query += " ORDER BY exerciseDate ASC"
        
        df = pd.read_sql(text(query), self.engine, params=params)
        
        if not df.empty:
            df['exerciseDate'] = pd.to_datetime(df['exerciseDate'])
            df['createdAt'] = pd.to_datetime(df['createdAt'])
            df['updatedAt'] = pd.to_datetime(df['updatedAt'])
        
        return df
    
    def get_goals(self, user_id: str) -> pd.DataFrame:
        query = """
        SELECT id, userId, goalType, targetValue, currentValue, unit,
               startDate, endDate, isActive, isDaily, description, createdAt, updatedAt
        FROM goals
        WHERE userId = :user_id AND isActive = 1
        """
        df = pd.read_sql(text(query), self.engine, params={"user_id": user_id})
        
        if not df.empty:
            df['startDate'] = pd.to_datetime(df['startDate'])
            if 'endDate' in df.columns:
                df['endDate'] = pd.to_datetime(df['endDate'])
        
        return df
    
    def get_reminders(self, user_id: str) -> pd.DataFrame:
        query = """
        SELECT id, userId, reminderType, title, message, time, days,
               isEnabled, sound, vibration, createdAt, updatedAt
        FROM reminders
        WHERE userId = :user_id
        """
        return pd.read_sql(text(query), self.engine, params={"user_id": user_id})
    
    def get_achievements(self, user_id: str) -> pd.DataFrame:
        query = """
        SELECT id, userId, achievementType, title, description, icon,
               points, unlockedAt, isNew, createdAt
        FROM achievements
        WHERE userId = :user_id
        ORDER BY unlockedAt DESC
        """
        df = pd.read_sql(text(query), self.engine, params={"user_id": user_id})
        
        if not df.empty:
            df['unlockedAt'] = pd.to_datetime(df['unlockedAt'])
            df['createdAt'] = pd.to_datetime(df['createdAt'])
        
        return df
    
    def get_weekly_statistics(self, user_id: str) -> Dict[str, Any]:
        end_date = datetime.now()
        start_date = end_date - timedelta(days=7)
        
        check_ins = self.get_check_in_records(
            user_id,
            start_date.strftime('%Y-%m-%d'),
            end_date.strftime('%Y-%m-%d')
        )
        
        exercises = self.get_exercise_records(
            user_id,
            start_date.strftime('%Y-%m-%d'),
            end_date.strftime('%Y-%m-%d')
        )
        
        user = self.get_user_by_id(user_id)
        
        if check_ins.empty:
            return {
                'user_id': user_id,
                'user': user,
                'check_in_count': 0,
                'message': '本周暂无打卡记录'
            }
        
        stats = {
            'user_id': user_id,
            'user': user,
            'period': {
                'start': start_date.strftime('%Y-%m-%d'),
                'end': end_date.strftime('%Y-%m-%d'),
                'days': 7
            },
            'check_in_stats': {
                'total_days': 7,
                'checked_in_days': len(check_ins),
                'completion_rate': round(len(check_ins) / 7 * 100, 1)
            },
            'water_stats': {
                'avg_daily': round(check_ins['water'].mean(), 1) if 'water' in check_ins.columns else 0,
                'total': round(check_ins['water'].sum(), 1) if 'water' in check_ins.columns else 0,
                'days_completed': int(check_ins['waterCompleted'].sum()) if 'waterCompleted' in check_ins.columns else 0,
                'goal': config.DEFAULT_WATER_GOAL
            },
            'steps_stats': {
                'avg_daily': round(check_ins['steps'].mean(), 1) if 'steps' in check_ins.columns else 0,
                'total': int(check_ins['steps'].sum()) if 'steps' in check_ins.columns else 0,
                'days_completed': int(check_ins['stepsCompleted'].sum()) if 'stepsCompleted' in check_ins.columns else 0,
                'goal': config.DEFAULT_STEPS_GOAL
            },
            'sleep_stats': {
                'avg_daily': round(check_ins['sleepHours'].mean(), 1) if 'sleepHours' in check_ins.columns else 0,
                'total': round(check_ins['sleepHours'].sum(), 1) if 'sleepHours' in check_ins.columns else 0,
                'days_completed': int(check_ins['sleepCompleted'].sum()) if 'sleepCompleted' in check_ins.columns else 0,
                'goal': config.DEFAULT_SLEEP_GOAL
            },
            'weight_stats': {},
            'exercise_stats': {},
            'streak_stats': {}
        }
        
        if 'weight' in check_ins.columns and check_ins['weight'].notna().any():
            weights = check_ins['weight'].dropna()
            if len(weights) > 0:
                stats['weight_stats'] = {
                    'avg': round(weights.mean(), 1),
                    'min': round(weights.min(), 1),
                    'max': round(weights.max(), 1),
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
    
    def _calculate_weight_trend(self, check_ins: pd.DataFrame) -> str:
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
    
    def _summarize_exercises_by_type(self, exercises: pd.DataFrame) -> Dict[str, Dict[str, Any]]:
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
        self.engine.dispose()
