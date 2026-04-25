import Foundation

enum Mood: String, Codable, CaseIterable {
    case great = "great"
    case good = "good"
    case normal = "normal"
    case bad = "bad"
    case terrible = "terrible"
    
    var displayName: String {
        switch self {
        case .great: return "很棒"
        case .good: return "良好"
        case .normal: return "一般"
        case .bad: return "较差"
        case .terrible: return "很差"
        }
    }
    
    var emoji: String {
        switch self {
        case .great: return "😊"
        case .good: return "🙂"
        case .normal: return "😐"
        case .bad: return "😔"
        case .terrible: return "😢"
        }
    }
}

struct CheckInRecord: Codable, Identifiable {
    let id: UUID
    let userId: UUID
    let checkInDate: String
    let checkInTime: String
    let water: Double
    let waterCompleted: Bool
    let weight: Double?
    let steps: Int
    let stepsCompleted: Bool
    let sleepHours: Double
    let sleepCompleted: Bool
    let mood: Mood?
    let notes: String?
    let isSynced: Bool
    let clientId: String?
    let isMakeup: Bool
    let makeupAt: Date?
    
    var date: Date {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.date(from: checkInDate) ?? Date()
    }
    
    var completedGoalsCount: Int {
        var count = 0
        if waterCompleted { count += 1 }
        if stepsCompleted { count += 1 }
        if sleepCompleted { count += 1 }
        return count
    }
    
    enum CodingKeys: String, CodingKey {
        case id, userId, checkInDate, checkInTime
        case water, waterCompleted, weight, steps, stepsCompleted
        case sleepHours, sleepCompleted, mood, notes
        case isSynced, clientId, isMakeup, makeupAt
    }
}

struct CheckInRequest: Codable {
    let checkInDate: String?
    let checkInTime: String?
    let water: Double?
    let weight: Double?
    let steps: Int?
    let sleepHours: Double?
    let mood: Mood?
    let notes: String?
    let clientId: String?
}

struct CheckInResponse: Codable {
    let success: Bool
    let message: String
    let data: CheckInData?
}

struct CheckInData: Codable {
    let checkIn: CheckInRecord
    let newAchievements: [Achievement]?
}

struct CalendarDayStatus: Codable {
    let hasCheckIn: Bool
    let status: String
    let completedGoals: Int
    let totalGoals: Int
}

struct CalendarData: Codable {
    let year: Int
    let month: Int
    let startDate: String
    let endDate: String
    let records: [String: CalendarDayStatus]
}
