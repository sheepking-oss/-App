import Foundation

struct User: Codable, Identifiable {
    let id: UUID
    let username: String
    let email: String
    let nickname: String?
    let avatar: String?
    let streak: Int
    let longestStreak: Int
    let totalCheckIns: Int
    let lastCheckInDate: String?
    let createdAt: Date?
    
    enum CodingKeys: String, CodingKey {
        case id, username, email, nickname, avatar
        case streak, longestStreak, totalCheckIns, lastCheckInDate, createdAt
    }
}

struct UserProfile: Codable {
    let id: UUID
    let username: String
    let email: String
    let nickname: String?
    let avatar: String?
    let streak: Int
    let longestStreak: Int
    let totalCheckIns: Int
    let lastCheckInDate: String?
}

struct LoginRequest: Codable {
    let username: String?
    let email: String?
    let password: String
}

struct RegisterRequest: Codable {
    let username: String
    let email: String
    let password: String
    let nickname: String?
}

struct AuthResponse: Codable {
    let success: Bool
    let message: String
    let data: AuthData?
}

struct AuthData: Codable {
    let token: String
    let user: UserProfile
}
