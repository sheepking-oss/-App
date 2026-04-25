import Foundation
import Combine

class GoalViewModel: ObservableObject {
    @Published var goals: [Goal] = []
    @Published var dailyGoals: [Goal] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    
    private let apiClient: APIClient
    private let localDataManager: LocalDataManager
    private let syncViewModel: SyncViewModel
    private var cancellables = Set<AnyCancellable>()
    
    init(
        apiClient: APIClient = .shared,
        localDataManager: LocalDataManager = .shared,
        syncViewModel: SyncViewModel = SyncViewModel()
    ) {
        self.apiClient = apiClient
        self.localDataManager = localDataManager
        self.syncViewModel = syncViewModel
        
        setupBindings()
    }
    
    private func setupBindings() {
        localDataManager.$goals
            .sink { [weak self] goals in
                self?.goals = goals
                self?.dailyGoals = goals.filter { $0.isDaily && $0.isActive }
            }
            .store(in: &cancellables)
    }
    
    func loadGoals() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<[Goal]> = try await apiClient.request(.getGoals())
            
            if let goals = response.data {
                try? localDataManager.saveGoals(goals)
            }
        } catch {
            errorMessage = error.localizedDescription
            print("Error loading goals: \(error)")
        }
        
        isLoading = false
    }
    
    func createGoal(type: GoalType, targetValue: Double, unit: String, isDaily: Bool = true, description: String?) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        let request = GoalRequest(
            goalType: type,
            targetValue: targetValue,
            unit: unit,
            startDate: DateFormatter.yyyyMMdd.string(from: Date()),
            endDate: nil,
            isDaily: isDaily,
            description: description
        )
        
        do {
            let response: APIResponse<Goal> = try await apiClient.request(.createGoal(), body: request)
            
            if response.success, let goal = response.data {
                try? localDataManager.saveGoal(goal)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            
            let tempGoal = Goal(
                id: UUID(),
                userId: localDataManager.userProfile?.id ?? UUID(),
                goalType: type,
                targetValue: targetValue,
                currentValue: 0,
                unit: unit,
                startDate: DateFormatter.yyyyMMdd.string(from: Date()),
                endDate: nil,
                isActive: true,
                isDaily: isDaily,
                description: description
            )
            
            try? localDataManager.saveGoal(tempGoal)
            syncViewModel.queueGoalForSync(tempGoal, operation: .create)
        }
        
        isLoading = false
        return false
    }
    
    func updateGoal(_ goal: Goal, targetValue: Double?, isActive: Bool?) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        var updateData: [String: Any] = [:]
        if let targetValue = targetValue { updateData["targetValue"] = targetValue }
        if let isActive = isActive { updateData["isActive"] = isActive }
        
        do {
            let response: APIResponse<Goal> = try await apiClient.request(
                .updateGoal(id: goal.id.uuidString),
                body: updateData
            )
            
            if response.success, let updatedGoal = response.data {
                try? localDataManager.saveGoal(updatedGoal)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            
            var updatedGoal = goal
            if let targetValue = targetValue {
                updatedGoal = Goal(
                    id: goal.id,
                    userId: goal.userId,
                    goalType: goal.goalType,
                    targetValue: targetValue,
                    currentValue: goal.currentValue,
                    unit: goal.unit,
                    startDate: goal.startDate,
                    endDate: goal.endDate,
                    isActive: isActive ?? goal.isActive,
                    isDaily: goal.isDaily,
                    description: goal.description
                )
            }
            
            try? localDataManager.saveGoal(updatedGoal)
            syncViewModel.queueGoalForSync(updatedGoal, operation: .update)
        }
        
        isLoading = false
        return false
    }
    
    func deleteGoal(_ goal: Goal) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<EmptyResponse> = try await apiClient.request(.deleteGoal(id: goal.id.uuidString))
            
            if response.success {
                try? localDataManager.deleteGoal(withId: goal.id)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            try? localDataManager.deleteGoal(withId: goal.id)
            syncViewModel.queueGoalForSync(goal, operation: .delete)
        }
        
        isLoading = false
        return false
    }
    
    func updateGoalProgress(goalId: UUID, currentValue: Double) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<Goal> = try await apiClient.request(
                .updateGoal(id: goalId.uuidString),
                body: ["currentValue": currentValue]
            )
            
            if response.success, let updatedGoal = response.data {
                try? localDataManager.saveGoal(updatedGoal)
                isLoading = false
                return true
            }
        } catch {
            errorMessage = error.localizedDescription
        }
        
        isLoading = false
        return false
    }
    
    func getGoals(ofType type: GoalType) -> [Goal] {
        return goals.filter { $0.goalType == type && $0.isActive }
    }
    
    var completionRate: Double {
        guard !dailyGoals.isEmpty ? Double(dailyGoals.filter { $0.isCompleted }.count) / Double(dailyGoals.count) : 0
    }
    
    var completedDailyGoalsCount: Int {
        dailyGoals.filter { $0.isCompleted }.count
    }
}

struct EmptyResponse: Codable {}

extension DateFormatter {
    static let yyyyMMdd: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()
}
