import Foundation

enum AchievementType: String, Codable, CaseIterable {
    case streak7 = "streak_7"
    case streak14 = "streak_14"
    case streak30 = "streak_30"
    case streak90 = "streak_90"
    case streak365 = "streak_365"
    case total100 = "total_100"
    case total500 = "total_500"
    case total1000 = "total_1000"
    case exercise10 = "exercise_10"
    case exercise50 = "exercise_50"
    case exercise100 = "exercise_100"
    case perfectWeek = "perfect_week"
    case perfectMonth = "perfect_month"
    case firstCheckin = "first_checkin"
    case custom = "custom"
    
    var displayName: String {
        switch self {
        case .streak7: return "周打卡达人"
        case .streak14: return "双周达人"
        case .streak30: return "月度达人"
        case .streak90: return "季度达人"
        case .streak365: return "年度达人"
        case .total100: return "百次打卡"
        case .total500: return "五百次达人"
        case .total1000: return "千次达人"
        case .exercise10: return "运动新手"
        case .exercise50: return "运动爱好者"
        case .exercise100: return "运动达人"
        case .perfectWeek: return "完美一周"
        case .perfectMonth: return "完美一月"
        case .firstCheckin: return "首次打卡"
        case .custom: return "自定义成就"
        }
    }
    
    var description: String {
        switch self {
        case .streak7: return "连续打卡7天"
        case .streak14: return "连续打卡14天"
        case .streak30: return "连续打卡30天"
        case .streak90: return "连续打卡90天"
        case .streak365: return "连续打卡365天"
        case .total100: return "累计打卡100次"
        case .total500: return "累计打卡500次"
        case .total1000: return "累计打卡1000次"
        case .exercise10: return "完成10次运动记录"
        case .exercise50: return "完成50次运动记录"
        case .exercise100: return "完成100次运动记录"
        case .perfectWeek: return "一周内全部目标完成"
        case .perfectMonth: return "一个月内全部目标完成"
        case .firstCheckin: return "完成首次打卡"
        case .custom: return "自定义成就"
        }
    }
    
    var icon: String {
        switch self {
        case .streak7, .streak14: return "🔥"
        case .streak30, .streak90, .streak365: return "⭐"
        case .total100, .total500, .total1000: return "🏆"
        case .exercise10, .exercise50, .exercise100: return "💪"
        case .perfectWeek, .perfectMonth: return "🌟"
        case .firstCheckin: return "🎉"
        case .custom: return "🎖️"
        }
    }
    
    var points: Int {
        switch self {
        case .firstCheckin: return 10
        case .streak7: return 70
        case .streak14: return 140
        case .streak30: return 300
        case .streak90: return 900
        case .streak365: return 3650
        case .total100: return 1000
        case .total500: return 5000
        case .total1000: return 10000
        case .exercise10: return 50
        case .exercise50: return 250
        case .exercise100: return 500
        case .perfectWeek: return 200
        case .perfectMonth: return 800
        case .custom: return 0
        }
    }
}

struct Achievement: Codable, Identifiable {
    let id: UUID
    let userId: UUID
    let achievementType: AchievementType
    let title: String
    let description: String?
    let icon: String?
    let points: Int
    let unlockedAt: Date
    let isNew: Bool
    
    enum CodingKeys: String, CodingKey {
        case id, userId, achievementType, title, description
        case icon, points, unlockedAt, isNew
    }
}

struct AchievementsResponse: Codable {
    let success: Bool
    let data: AchievementsData
}

struct AchievementsData: Codable {
    let achievements: [Achievement]
    let stats: AchievementsStats
}

struct AchievementsStats: Codable {
    let total: Int
    let totalPoints: Int
}
