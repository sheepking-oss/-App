import Foundation

enum APIError: Error {
    case invalidURL
    case invalidResponse
    case requestFailed(statusCode: Int, message: String?)
    case decodingError(Error)
    case encodingError(Error)
    case unauthorized
    case noData
    
    var localizedDescription: String {
        switch self {
        case .invalidURL:
            return "无效的URL"
        case .invalidResponse:
            return "无效的响应"
        case .requestFailed(let statusCode, let message):
            return "请求失败，状态码: \(statusCode). \(message ?? "")"
        case .decodingError(let error):
            return "数据解析失败: \(error.localizedDescription)"
        case .encodingError(let error):
            return "数据编码失败: \(error.localizedDescription)"
        case .unauthorized:
            return "未授权访问，请重新登录"
        case .noData:
            return "无数据返回"
        }
    }
}

struct APIResponse<T: Decodable>: Decodable {
    let success: Bool
    let message: String
    let data: T?
}

protocol APIClientProtocol {
    func request<T: Decodable>(_ endpoint: APIEndpoint) async throws -> T
    func request<T: Decodable, U: Encodable>(_ endpoint: APIEndpoint, body: U) async throws -> T
}

class APIClient: APIClientProtocol {
    static let shared = APIClient()
    
    private let baseURL: String
    private let session: URLSession
    private let jsonEncoder: JSONEncoder
    private let jsonDecoder: JSONDecoder
    
    private var authToken: String? {
        get {
            return UserDefaults.standard.string(forKey: "authToken")
        }
        set {
            UserDefaults.standard.set(newValue, forKey: "authToken")
        }
    }
    
    private init() {
        self.baseURL = "http://localhost:3000/api/v1"
        self.session = URLSession.shared
        
        self.jsonEncoder = JSONEncoder()
        self.jsonEncoder.keyEncodingStrategy = .convertToSnakeCase
        self.jsonEncoder.dateEncodingStrategy = .iso8601
        
        self.jsonDecoder = JSONDecoder()
        self.jsonDecoder.keyDecodingStrategy = .convertFromSnakeCase
        self.jsonDecoder.dateDecodingStrategy = .iso8601
    }
    
    func setAuthToken(_ token: String) {
        authToken = token
    }
    
    func clearAuthToken() {
        authToken = nil
    }
    
    func request<T: Decodable>(_ endpoint: APIEndpoint) async throws -> T {
        return try await performRequest(endpoint, body: nil as Data?)
    }
    
    func request<T: Decodable, U: Encodable>(_ endpoint: APIEndpoint, body: U) async throws -> T {
        let bodyData = try jsonEncoder.encode(body)
        return try await performRequest(endpoint, body: bodyData)
    }
    
    private func performRequest<T: Decodable>(_ endpoint: APIEndpoint, body: Data?) async throws -> T {
        guard let url = URL(string: baseURL + endpoint.path) else {
            throw APIError.invalidURL
        }
        
        var request = URLRequest(url: url)
        request.httpMethod = endpoint.method.rawValue
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        
        if let token = authToken {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        
        if let parameters = endpoint.parameters {
            var components = URLComponents(url: url, resolvingAgainstBaseURL: true)
            components?.queryItems = parameters.map { key, value in
                URLQueryItem(name: key, value: "\(value)")
            }
            request.url = components?.url
        }
        
        if let body = body {
            request.httpBody = body
        }
        
        let (data, response) = try await session.data(for: request)
        
        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }
        
        switch httpResponse.statusCode {
        case 200...299:
            do {
                return try jsonDecoder.decode(T.self, from: data)
            } catch {
                throw APIError.decodingError(error)
            }
        case 401:
            throw APIError.unauthorized
        default:
            let errorMessage = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            let message = errorMessage?["message"] as? String
            throw APIError.requestFailed(statusCode: httpResponse.statusCode, message: message)
        }
    }
}

enum HTTPMethod: String {
    case get = "GET"
    case post = "POST"
    case put = "PUT"
    case delete = "DELETE"
    case patch = "PATCH"
}

struct APIEndpoint {
    let path: String
    let method: HTTPMethod
    let parameters: [String: Any]?
    
    init(path: String, method: HTTPMethod, parameters: [String: Any]? = nil) {
        self.path = path
        self.method = method
        self.parameters = parameters
    }
    
    static func login() -> APIEndpoint {
        return APIEndpoint(path: "/users/login", method: .post)
    }
    
    static func register() -> APIEndpoint {
        return APIEndpoint(path: "/users/register", method: .post)
    }
    
    static func getProfile() -> APIEndpoint {
        return APIEndpoint(path: "/users/profile", method: .get)
    }
    
    static func updateProfile() -> APIEndpoint {
        return APIEndpoint(path: "/users/profile", method: .put)
    }
    
    static func getStatistics() -> APIEndpoint {
        return APIEndpoint(path: "/users/statistics", method: .get)
    }
    
    static func createCheckIn() -> APIEndpoint {
        return APIEndpoint(path: "/checkins", method: .post)
    }
    
    static func updateCheckIn(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/checkins/\(id)", method: .put)
    }
    
    static func getCheckInByDate(date: String) -> APIEndpoint {
        return APIEndpoint(path: "/checkins/date/\(date)", method: .get)
    }
    
    static func getCheckInsByRange(startDate: String, endDate: String) -> APIEndpoint {
        return APIEndpoint(
            path: "/checkins/range",
            method: .get,
            parameters: ["startDate": startDate, "endDate": endDate]
        )
    }
    
    static func getCalendarData(year: Int, month: Int) -> APIEndpoint {
        return APIEndpoint(
            path: "/checkins/calendar",
            method: .get,
            parameters: ["year": year, "month": month]
        )
    }
    
    static func makeupCheckIn() -> APIEndpoint {
        return APIEndpoint(path: "/checkins/makeup", method: .post)
    }
    
    static func checkMakeupEligibility(date: String) -> APIEndpoint {
        return APIEndpoint(path: "/checkins/makeup-eligibility/\(date)", method: .get)
    }
    
    static func getCurrentStreak() -> APIEndpoint {
        return APIEndpoint(path: "/checkins/streak", method: .get)
    }
    
    static func getExercises(page: Int = 1, limit: Int = 20) -> APIEndpoint {
        return APIEndpoint(
            path: "/exercises",
            method: .get,
            parameters: ["page": page, "limit": limit]
        )
    }
    
    static func createExercise() -> APIEndpoint {
        return APIEndpoint(path: "/exercises", method: .post)
    }
    
    static func updateExercise(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/exercises/\(id)", method: .put)
    }
    
    static func deleteExercise(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/exercises/\(id)", method: .delete)
    }
    
    static func getExerciseStatistics(period: String) -> APIEndpoint {
        return APIEndpoint(
            path: "/exercises/statistics",
            method: .get,
            parameters: ["period": period]
        )
    }
    
    static func getGoals() -> APIEndpoint {
        return APIEndpoint(path: "/goals", method: .get)
    }
    
    static func createGoal() -> APIEndpoint {
        return APIEndpoint(path: "/goals", method: .post)
    }
    
    static func updateGoal(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/goals/\(id)", method: .put)
    }
    
    static func deleteGoal(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/goals/\(id)", method: .delete)
    }
    
    static func getReminders() -> APIEndpoint {
        return APIEndpoint(path: "/reminders", method: .get)
    }
    
    static func createReminder() -> APIEndpoint {
        return APIEndpoint(path: "/reminders", method: .post)
    }
    
    static func updateReminder(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/reminders/\(id)", method: .put)
    }
    
    static func deleteReminder(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/reminders/\(id)", method: .delete)
    }
    
    static func toggleReminder(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/reminders/\(id)/toggle", method: .patch)
    }
    
    static func getAchievements() -> APIEndpoint {
        return APIEndpoint(path: "/achievements", method: .get)
    }
    
    static func getNewAchievements() -> APIEndpoint {
        return APIEndpoint(path: "/achievements/new", method: .get)
    }
    
    static func markAchievementRead(id: String) -> APIEndpoint {
        return APIEndpoint(path: "/achievements/\(id)/read", method: .patch)
    }
    
    static func markAllAchievementsRead() -> APIEndpoint {
        return APIEndpoint(path: "/achievements/mark-all-read", method: .patch)
    }
    
    static func getSyncStatus(lastSyncTime: String? = nil) -> APIEndpoint {
        var parameters: [String: Any] = [:]
        if let lastSyncTime = lastSyncTime {
            parameters["lastSyncTime"] = lastSyncTime
        }
        return APIEndpoint(path: "/sync/status", method: .get, parameters: parameters.isEmpty ? nil : parameters)
    }
    
    static func processSync() -> APIEndpoint {
        return APIEndpoint(path: "/sync/process", method: .post)
    }
    
    static func bulkSync() -> APIEndpoint {
        return APIEndpoint(path: "/sync/bulk", method: .post)
    }
}
