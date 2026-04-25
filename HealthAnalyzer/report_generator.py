import json
import os
from datetime import datetime
from typing import Dict, Any, Optional
from config import config


class ReportGenerator:
    def __init__(self, output_dir: Optional[str] = None):
        self.output_dir = output_dir or config.OUTPUT_DIR
        self._ensure_output_dir()
    
    def _ensure_output_dir(self):
        if not os.path.exists(self.output_dir):
            os.makedirs(self.output_dir, exist_ok=True)
    
    def generate_json_report(self, report: Dict[str, Any], user_id: str) -> str:
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f'weekly_report_{user_id[:8]}_{timestamp}.json'
        filepath = os.path.join(self.output_dir, filename)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(report, f, ensure_ascii=False, indent=2, default=str)
        
        return filepath
    
    def generate_text_report(self, report: Dict[str, Any], user_id: str) -> str:
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f'weekly_report_{user_id[:8]}_{timestamp}.txt'
        filepath = os.path.join(self.output_dir, filename)
        
        content = self._format_text_report(report)
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        
        return filepath
    
    def _format_text_report(self, report: Dict[str, Any]) -> str:
        lines = []
        
        lines.append("=" * 60)
        lines.append("           健康周报分析报告")
        lines.append("=" * 60)
        lines.append("")
        
        lines.append(f"报告生成时间: {report.get('generated_at', 'N/A')}")
        
        period = report.get('period', {})
        if period:
            lines.append(f"分析周期: {period.get('start', 'N/A')} 至 {period.get('end', 'N/A')}")
        
        user = report.get('user', {})
        if user:
            lines.append(f"用户: {user.get('nickname') or user.get('username', 'N/A')}")
        
        lines.append("")
        lines.append("-" * 60)
        lines.append("一、总体评估")
        lines.append("-" * 60)
        lines.append("")
        
        summary = report.get('summary', {})
        lines.append(f"  本周打卡天数: {summary.get('check_in_days', 0)}/{summary.get('total_days', 7)}")
        lines.append(f"  打卡完成率: {summary.get('completion_rate', 0)}%")
        lines.append(f"  健康评分: {summary.get('overall_score', 0)}分")
        lines.append(f"  总体状态: {summary.get('overall_status_display', 'N/A')}")
        lines.append("")
        lines.append(f"  评价: {summary.get('overall_message', '')}")
        
        lines.append("")
        lines.append("-" * 60)
        lines.append("二、详细分析")
        lines.append("-" * 60)
        lines.append("")
        
        details = report.get('detailed_analysis', {})
        
        water = details.get('water', {})
        lines.append(f"【饮水】")
        lines.append(f"  平均每日饮水: {water.get('average', 0)}ml (目标: {water.get('goal', 0)}ml)")
        lines.append(f"  完成率: {water.get('percentage', 0)}%")
        lines.append(f"  状态: {'良好' if water.get('status') == 'good' else '需要关注'}")
        lines.append("")
        
        steps = details.get('steps', {})
        lines.append(f"【步数】")
        lines.append(f"  平均每日步数: {steps.get('average', 0)}步 (目标: {steps.get('goal', 0)}步)")
        lines.append(f"  完成率: {steps.get('percentage', 0)}%")
        lines.append(f"  状态: {'良好' if steps.get('status') == 'good' else '需要关注'}")
        lines.append("")
        
        sleep = details.get('sleep', {})
        lines.append(f"【睡眠】")
        lines.append(f"  平均每日睡眠: {sleep.get('average', 0)}小时 (目标: {sleep.get('goal', 0)}小时)")
        lines.append(f"  完成率: {sleep.get('percentage', 0)}%")
        lines.append(f"  状态: {'良好' if sleep.get('status') == 'good' else '需要关注'}")
        lines.append("")
        
        weight = details.get('weight', {})
        if weight.get('has_data', False):
            lines.append(f"【体重】")
            lines.append(f"  平均体重: {weight.get('average', 0)}kg")
            lines.append(f"  范围: {weight.get('min', 0)}kg - {weight.get('max', 0)}kg")
            lines.append(f"  趋势: {weight.get('trend_display', '稳定')}")
            lines.append(f"  状态: {'良好' if weight.get('status') == 'good' else '需要关注'}")
            lines.append("")
        
        exercise = details.get('exercise', {})
        if exercise.get('has_data', False):
            lines.append(f"【运动】")
            lines.append(f"  运动次数: {exercise.get('total_sessions', 0)}次")
            lines.append(f"  总时长: {exercise.get('total_duration', 0)}分钟")
            lines.append(f"  消耗热量: {exercise.get('total_calories', 0)}千卡")
            lines.append(f"  状态: {'良好' if exercise.get('status') == 'good' else '需要关注'}")
            
            by_type = exercise.get('by_type', {})
            if by_type:
                lines.append(f"  运动类型分布:")
                for ex_type, data in by_type.items():
                    lines.append(f"    - {ex_type}: {data.get('count', 0)}次, {data.get('total_duration', 0)}分钟")
            lines.append("")
        
        streak = details.get('streak', {})
        lines.append(f"【打卡连续性】")
        lines.append(f"  当前连续打卡: {streak.get('current_streak', 0)}天")
        lines.append(f"  最长连续打卡: {streak.get('longest_streak', 0)}天")
        lines.append(f"  累计打卡: {streak.get('total_check_ins', 0)}次")
        lines.append(f"  本周完成率: {streak.get('weekly_completion_rate', 0)}%")
        lines.append("")
        
        lines.append("-" * 60)
        lines.append("三、健康建议")
        lines.append("-" * 60)
        lines.append("")
        
        recommendations = report.get('recommendations', {})
        
        priority = recommendations.get('priority', [])
        if priority:
            lines.append("【重点关注】")
            for i, rec in enumerate(priority, 1):
                lines.append(f"  {i}. {rec.get('display_name', '')}:")
                lines.append(f"     {rec.get('recommendation', '')}")
            lines.append("")
        
        all_recs = recommendations.get('all', [])
        if all_recs:
            lines.append("【全部建议】")
            for rec in all_recs:
                status_icon = "✓" if rec.get('status') == 'good' else "!"
                lines.append(f"  {status_icon} {rec.get('display_name', '')}: {rec.get('recommendation', '')}")
        
        lines.append("")
        lines.append("=" * 60)
        lines.append("报告结束")
        lines.append("=" * 60)
        
        return "\n".join(lines)
    
    def generate_report(
        self, 
        report: Dict[str, Any], 
        user_id: str,
        formats: list = None
    ) -> Dict[str, str]:
        if formats is None:
            formats = ['json', 'txt']
        
        generated_files = {}
        
        if 'json' in formats:
            filepath = self.generate_json_report(report, user_id)
            generated_files['json'] = filepath
        
        if 'txt' in formats:
            filepath = self.generate_text_report(report, user_id)
            generated_files['txt'] = filepath
        
        return generated_files
