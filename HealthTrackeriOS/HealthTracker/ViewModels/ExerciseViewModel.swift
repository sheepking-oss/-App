import Foundation
import Combine

class ExerciseViewModel: ObservableObject {
    @Published var exercises: [ExerciseRecord] = []
    @Published var statistics: ExerciseStatistics?
    @Published var isLoading = false
    @Published var errorMessage: String?
    
    private let apiClient: APIClient
    private let localDataManager: LocalDataManager
    private let syncViewModel: SyncViewModel
    private var cancellables = Set<AnyCancellable>()
    
    var currentPage = 1
    var hasMoreData = true
    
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
        localDataManager.$exerciseRecords
            .sink { [weak self] records in
                self?.exercises = records
            }
            .store(in: &cancellables)
    }
    
    func loadExercises(loadMore: Bool = false) async {
        if loadMore {
            guard hasMoreData else { return }
            currentPage += 1
        } else {
            currentPage = 1
            hasMoreData = true
        }
        
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<PaginatedResponse<ExerciseRecord>> = try await apiClient.request(
                .getExercises(page: currentPage, limit: 20)
            )
            
            if let data = response.data {
                if loadMore {
                    exercises.append(contentsOf: data.items)
                } else {
                    exercises = data.items
                }
                
                hasMoreData = data.pagination.page < data.pagination.totalPages
                try? localDataManager.saveExerciseRecords(exercises)
            }
        } catch {
            errorMessage = error.localizedDescription
            print("Error loading exercises: \(error)")
        }
        
        isLoading = false
    }
    
    func loadStatistics(period: String = "week") async {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<ExerciseStatistics> = try await apiClient.request(
                .getExerciseStatistics(period: period)
            )
            statistics = response.data
        } catch {
            errorMessage = error.localizedDescription
            print("Error loading exercise statistics: \(error)")
        }
        
        isLoading = false
    }
    
    func addExercise(
        type: ExerciseType,
        duration: Int,
        calories: Double?,
        distance: Double?,
        intensity: ExerciseIntensity = .medium,
        notes: String?
    ) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        let request = ExerciseRequest(
            exerciseDate: DateFormatter.yyyyMMdd.string(from: Date()),
            exerciseType: type,
            duration: duration,
            calories: calories,
            distance: distance,
            intensity: intensity,
            notes: notes,
            clientId: UUID().uuidString
        )
        
        do {
            let response: APIResponse<ExerciseRecord> = try await apiClient.request(
                .createExercise(),
                body: request
            )
            
            if response.success, let exercise = response.data {
                exercises.insert(exercise, at: 0)
                try? localDataManager.saveExerciseRecord(exercise)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            
            let tempExercise = ExerciseRecord(
                id: UUID(),
                userId: localDataManager.userProfile?.id ?? UUID(),
                exerciseDate: DateFormatter.yyyyMMdd.string(from: Date()),
                exerciseType: type,
                duration: duration,
                calories: calories,
                distance: distance,
                intensity: intensity,
                notes: notes,
                isSynced: false,
                clientId: UUID().uuidString
            )
            
            exercises.insert(tempExercise, at: 0)
            try? localDataManager.saveExerciseRecord(tempExercise)
            syncViewModel.queueExerciseForSync(tempExercise, operation: .create)
        }
        
        isLoading = false
        return false
    }
    
    func updateExercise(
        _ exercise: ExerciseRecord,
        duration: Int?,
        calories: Double?,
        distance: Double?,
        intensity: ExerciseIntensity?,
        notes: String?
    ) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        var updateData: [String: Any] = [:]
        if let duration = duration { updateData["duration"] = duration }
        if let calories = calories { updateData["calories"] = calories }
        if let distance = distance { updateData["distance"] = distance }
        if let intensity = intensity { updateData["intensity"] = intensity.rawValue }
        if let notes = notes { updateData["notes"] = notes }
        
        do {
            let response: APIResponse<ExerciseRecord> = try await apiClient.request(
                .updateExercise(id: exercise.id.uuidString),
                body: updateData
            )
            
            if response.success, let updated = response.data {
                if let index = exercises.firstIndex(where: { $0.id == updated.id }) {
                    exercises[index] = updated
                }
                try? localDataManager.saveExerciseRecord(updated)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            
            let updated = ExerciseRecord(
                id: exercise.id,
                userId: exercise.userId,
                exerciseDate: exercise.exerciseDate,
                exerciseType: exercise.exerciseType,
                duration: duration ?? exercise.duration,
                calories: calories ?? exercise.calories,
                distance: distance ?? exercise.distance,
                intensity: intensity ?? exercise.intensity,
                notes: notes ?? exercise.notes,
                isSynced: false,
                clientId: exercise.clientId
            )
            
            if let index = exercises.firstIndex(where: { $0.id == updated.id }) {
                exercises[index] = updated
            }
            try? localDataManager.saveExerciseRecord(updated)
            syncViewModel.queueExerciseForSync(updated, operation: .update)
        }
        
        isLoading = false
        return false
    }
    
    func deleteExercise(_ exercise: ExerciseRecord) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<EmptyResponse> = try await apiClient.request(
                .deleteExercise(id: exercise.id.uuidString)
            )
            
            if response.success {
                exercises.removeAll { $0.id == exercise.id }
                try? localDataManager.deleteExerciseRecord(withId: exercise.id)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            exercises.removeAll { $0.id == exercise.id }
            try? localDataManager.deleteExerciseRecord(withId: exercise.id)
            syncViewModel.queueExerciseForSync(exercise, operation: .delete)
        }
        
        isLoading = false
        return false
    }
    
    func getExercises(forDate date: Date) -> [ExerciseRecord] {
        let dateString = DateFormatter.yyyyMMdd.string(from: date)
        return exercises.filter { $0.exerciseDate == dateString }
    }
    
    func getExercises(ofType type: ExerciseType) -> [ExerciseRecord] {
        return exercises.filter { $0.exerciseType == type }
    }
    
    var totalDurationThisWeek: Int {
        let calendar = Calendar.current
        let weekStart = calendar.date(byAdding: .day, value: -calendar.component(.weekday, from: Date()) + 1, to: Date())!
        
        let weekStartString = DateFormatter.yyyyMMdd.string(from: weekStart)
        return exercises
            .filter { $0.exerciseDate >= weekStartString }
            .reduce(0) { $0 + $1.duration }
    }
    
    var totalCaloriesThisWeek: Double {
        let calendar = Calendar.current
        let weekStart = calendar.date(byAdding: .day, value: -calendar.component(.weekday, from: Date()) + 1, to: Date())!
        
        let weekStartString = DateFormatter.yyyyMMdd.string(from: weekStart)
        return exercises
            .filter { $0.exerciseDate >= weekStartString }
            .reduce(0.0) { $0 + ($1.calories ?? 0) }
    }
}

struct PaginatedResponse<T: Codable>: Codable {
    let items: [T]
    let pagination: PaginationInfo
}

struct PaginationInfo: Codable {
    let total: Int
    let page: Int
    let limit: Int
    let totalPages: Int
}
