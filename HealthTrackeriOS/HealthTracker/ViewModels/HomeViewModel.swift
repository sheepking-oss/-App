import Foundation
import Combine

class HomeViewModel: ObservableObject {
    @Published var userProfile: UserProfile?
    @Published var todayCheckIn: CheckInRecord?
    @Published var todayGoals: [Goal] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    
    private let apiClient: APIClient
    private let localDataManager: LocalDataManager
    private var cancellables = Set<AnyCancellable>()
    
    init(
        apiClient: APIClient = .shared,
        localDataManager: LocalDataManager = .shared
    ) {
        self.apiClient = apiClient
        self.localDataManager = localDataManager
        
        setupBindings()
    }
    
    private func setupBindings() {
        localDataManager.$userProfile
            .sink { [weak self] profile in
                self?.userProfile = profile
            }
            .store(in: &cancellables)
        
        localDataManager.$goals
            .sink { [weak self] goals in
                self?.todayGoals = goals.filter { $0.isDaily && $0.isActive }
            }
            .store(in: &cancellables)
    }
    
    func loadData() async {
        isLoading = true
        errorMessage = nil
        
        loadLocalData()
        
        do {
            async let profileResponse: APIResponse<UserProfile> = apiClient.request(.getProfile())
            async let statsResponse: APIResponse<UserStatistics> = apiClient.request(.getStatistics())
            
            let (profileResult, statsResult) = try await (profileResponse, statsResponse)
            
            if let profile = profileResult.data {
                try? localDataManager.saveUserProfile(profile)
            }
            
            if let stats = statsResult.data {
                updateTodayCheckIn(from: stats)
            }
            
            await loadGoals()
            
        } catch {
            errorMessage = error.localizedDescription
            print("Error loading home data: \(error)")
        }
        
        isLoading = false
    }
    
    private func loadLocalData() {
        userProfile = localDataManager.userProfile
        todayGoals = localDataManager.getDailyGoals()
        
        let today = Date()
        todayCheckIn = localDataManager.getCheckInRecord(forDate: today)
    }
    
    private func updateTodayCheckIn(from stats: UserStatistics) {
        if stats.today.hasCheckIn {
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            let todayString = formatter.string(from: Date())
            
            todayCheckIn = CheckInRecord(
                id: UUID(),
                userId: UUID(),
                checkInDate: todayString,
                checkInTime: Date().formatted(date: .omitted, time: .standard),
                water: stats.today.water,
                waterCompleted: stats.today.water >= 2000,
                weight: nil,
                steps: stats.today.steps,
                stepsCompleted: stats.today.steps >= 8000,
                sleepHours: stats.today.sleepHours,
                sleepCompleted: stats.today.sleepHours >= 8,
                mood: nil,
                notes: nil,
                isSynced: true,
                clientId: nil
            )
        }
    }
    
    func loadGoals() async {
        do {
            let response: APIResponse<[Goal]> = try await apiClient.request(.getGoals())
            if let goals = response.data {
                try? localDataManager.saveGoals(goals)
            }
        } catch {
            print("Error loading goals: \(error)")
        }
    }
    
    func performCheckIn(request: CheckInRequest) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: CheckInResponse = try await apiClient.request(.createCheckIn(), body: request)
            
            if let checkIn = response.data?.checkIn {
                try? localDataManager.saveCheckInRecord(checkIn)
                todayCheckIn = checkIn
            }
            
            if let user = response.data?.checkIn {
            }
            
            isLoading = false
            return response.success
            
        } catch {
            errorMessage = error.localizedDescription
            isLoading = false
            return false
        }
    }
    
    var streakDisplay: String {
        guard let profile = userProfile else { return "0" }
        return "\(profile.streak)"
    }
    
    var longestStreakDisplay: String {
        guard let profile = userProfile else { return "0" }
        return "\(profile.longestStreak)"
    }
    
    var totalCheckInsDisplay: String {
        guard let profile = userProfile else { return "0" }
        return "\(profile.totalCheckIns)"
    }
    
    var hasCheckedInToday: Bool {
        return todayCheckIn != nil
    }
    
    var completedGoalsCount: Int {
        return todayGoals.filter { $0.isCompleted }.count
    }
    
    var totalDailyGoalsCount: Int {
        return todayGoals.count
    }
    
    var goalsProgress: Double {
        guard totalDailyGoalsCount > 0 else { return 0 }
        return Double(completedGoalsCount) / Double(totalDailyGoalsCount)
    }
}

struct UserStatistics: Decodable {
    let today: TodayStats
    let week: WeekStats
    let month: MonthStats
}

struct TodayStats: Decodable {
    let hasCheckIn: Bool
    let water: Double
    let steps: Int
    let sleepHours: Double
}

struct WeekStats: Decodable {
    let totalCheckIns: Int
    let completionRate: Int
    let avgWater: Double
    let avgSteps: Int
}

struct MonthStats: Decodable {
    let totalCheckIns: Int
    let completionRate: Int
}
