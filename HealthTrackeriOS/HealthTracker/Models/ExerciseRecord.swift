import Foundation

enum ExerciseType: String, Codable, CaseIterable {
    case running = "running"
    case walking = "walking"
    case cycling = "cycling"
    case swimming = "swimming"
    case yoga = "yoga"
    case strength = "strength"
    case hiit = "hiit"
    case pilates = "pilates"
    case dance = "dance"
    case other = "other"
    
    var displayName: String {
        switch self {
        case .running: return "跑步"
        case .walking: return "步行"
        case .cycling: return "骑行"
        case .swimming: return "游泳"
        case .yoga: return "瑜伽"
        case .strength: return "力量训练"
        case .hiit: return "HIIT"
        case .pilates: return "普拉提"
        case .dance: return "舞蹈"
        case .other: return "其他"
        }
    }
    
    var icon: String {
        switch self {
        case .running: return "🏃"
        case .walking: return "🚶"
        case .cycling: return "🚴"
        case .swimming: return "🏊"
        case .yoga: return "🧘"
        case .strength: return "💪"
        case .hiit: return "⚡"
        case .pilates: return "🤸"
        case .dance: return "💃"
        case .other: return "🎯"
        }
    }
}

enum ExerciseIntensity: String, Codable, CaseIterable {
    case low = "low"
    case medium = "medium"
    case high = "high"
    
    var displayName: String {
        switch self {
        case .low: return "低强度"
        case .medium: return "中等强度"
        case .high: return "高强度"
        }
    }
}

struct ExerciseRecord: Codable, Identifiable {
    let id: UUID
    let userId: UUID
    let exerciseDate: String
    let exerciseType: ExerciseType
    let duration: Int
    let calories: Double?
    let distance: Double?
    let intensity: ExerciseIntensity
    let notes: String?
    let isSynced: Bool
    let clientId: String?
    
    var date: Date {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.date(from: exerciseDate) ?? Date()
    }
    
    enum CodingKeys: String, CodingKey {
        case id, userId, exerciseDate, exerciseType, duration
        case calories, distance, intensity, notes
        case isSynced, clientId
    }
}

struct ExerciseRequest: Codable {
    let exerciseDate: String?
    let exerciseType: ExerciseType
    let duration: Int
    let calories: Double?
    let distance: Double?
    let intensity: ExerciseIntensity?
    let notes: String?
    let clientId: String?
}

struct ExerciseStatistics: Codable {
    let period: String
    let startDate: String
    let endDate: String
    let totalExercises: Int
    let totalDuration: Int
    let totalCalories: Double
    let totalDistance: Double
    let typeStats: [String: ExerciseTypeStats]
}

struct ExerciseTypeStats: Codable {
    let count: Int
    let duration: Int
    let calories: Double
}
