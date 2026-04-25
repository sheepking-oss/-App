import Foundation

enum GoalType: String, Codable, CaseIterable {
    case water = "water"
    case steps = "steps"
    case sleep = "sleep"
    case exercise = "exercise"
    case weight = "weight"
    
    var displayName: String {
        switch self {
        case .water: return "饮水"
        case .steps: return "步数"
        case .sleep: return "睡眠"
        case .exercise: return "运动"
        case .weight: return "体重"
        }
    }
    
    var defaultUnit: String {
        switch self {
        case .water: return "ml"
        case .steps: return "steps"
        case .sleep: return "hours"
        case .exercise: return "minutes"
        case .weight: return "kg"
        }
    }
    
    var unitDisplayName: String {
        switch self {
        case .water: return "毫升"
        case .steps: return "步"
        case .sleep: return "小时"
        case .exercise: return "分钟"
        case .weight: return "公斤"
        }
    }
    
    var defaultTarget: Double {
        switch self {
        case .water: return 2000
        case .steps: return 8000
        case .sleep: return 8
        case .exercise: return 30
        case .weight: return 70
        }
    }
    
    var icon: String {
        switch self {
        case .water: return "💧"
        case .steps: return "👣"
        case .sleep: return "💤"
        case .exercise: return "🏋️"
        case .weight: return "⚖️"
        }
    }
}

struct Goal: Codable, Identifiable {
    let id: UUID
    let userId: UUID
    let goalType: GoalType
    let targetValue: Double
    let currentValue: Double
    let unit: String
    let startDate: String
    let endDate: String?
    let isActive: Bool
    let isDaily: Bool
    let description: String?
    
    var progress: Double {
        guard targetValue > 0 else { return 0 }
        return min(currentValue / targetValue, 1.0)
    }
    
    var progressPercentage: Int {
        return Int(round(progress * 100))
    }
    
    var isCompleted: Bool {
        return currentValue >= targetValue
    }
    
    enum CodingKeys: String, CodingKey {
        case id, userId, goalType, targetValue, currentValue
        case unit, startDate, endDate, isActive, isDaily
        case description
    }
}

struct GoalRequest: Codable {
    let goalType: GoalType
    let targetValue: Double
    let unit: String
    let startDate: String?
    let endDate: String?
    let isDaily: Bool?
    let description: String?
}
