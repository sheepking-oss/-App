import Foundation

enum ReminderType: String, Codable, CaseIterable {
    case water = "water"
    case exercise = "exercise"
    case sleep = "sleep"
    case weight = "weight"
    case checkin = "checkin"
    case custom = "custom"
    
    var displayName: String {
        switch self {
        case .water: return "喝水提醒"
        case .exercise: return "运动提醒"
        case .sleep: return "睡眠提醒"
        case .weight: return "称重提醒"
        case .checkin: return "打卡提醒"
        case .custom: return "自定义提醒"
        }
    }
    
    var defaultTitle: String {
        switch self {
        case .water: return "该喝水啦！"
        case .exercise: return "运动时间到！"
        case .sleep: return "该睡觉了"
        case .weight: return "记得称重"
        case .checkin: return "别忘了打卡"
        case .custom: return "提醒"
        }
    }
    
    var icon: String {
        switch self {
        case .water: return "💧"
        case .exercise: return "🏃"
        case .sleep: return "🌙"
        case .weight: return "⚖️"
        case .checkin: return "📝"
        case .custom: return "⏰"
        }
    }
}

struct Reminder: Codable, Identifiable {
    let id: UUID
    let userId: UUID
    let reminderType: ReminderType
    let title: String
    let message: String?
    let time: String
    let days: [Int]
    let isEnabled: Bool
    let sound: String?
    let vibration: Bool
    
    var timeComponents: (hour: Int, minute: Int) {
        let components = time.split(separator: ":").map { Int($0) ?? 0 }
        return (components.first ?? 0, components.dropFirst().first ?? 0)
    }
    
    var daysDisplay: String {
        if days.count == 7 {
            return "每天"
        }
        let dayNames = ["一", "二", "三", "四", "五", "六", "日"]
        let sortedDays = days.sorted()
        return sortedDays.map { "周\(dayNames[$0 - 1])" }.joined(separator: "、")
    }
    
    enum CodingKeys: String, CodingKey {
        case id, userId, reminderType, title, message
        case time, days, isEnabled, sound, vibration
    }
}

struct ReminderRequest: Codable {
    let reminderType: ReminderType
    let title: String
    let message: String?
    let time: String
    let days: [Int]?
    let sound: String?
    let vibration: Bool?
}
