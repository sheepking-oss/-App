import Foundation
import Combine
import Network

class SyncViewModel: ObservableObject {
    @Published var isSyncing = false
    @Published var lastSyncTime: Date?
    @Published var pendingItemsCount = 0
    @Published var syncProgress: Double = 0.0
    @Published var errorMessage: String?
    @Published var isOnline = true
    
    private let apiClient: APIClient
    private let localDataManager: LocalDataManager
    private let syncQueueStorage: SyncQueueStorage
    private let monitor: NWPathMonitor
    private let queue: DispatchQueue
    
    private var cancellables = Set<AnyCancellable>()
    
    init(
        apiClient: APIClient = .shared,
        localDataManager: LocalDataManager = .shared,
        syncQueueStorage: SyncQueueStorage = SyncQueueStorage()
    ) {
        self.apiClient = apiClient
        self.localDataManager = localDataManager
        self.syncQueueStorage = syncQueueStorage
        self.monitor = NWPathMonitor()
        self.queue = DispatchQueue(label: "NetworkMonitor")
        
        self.lastSyncTime = localDataManager.lastSyncTime
        self.pendingItemsCount = syncQueueStorage.getPendingItems().count
        
        setupNetworkMonitoring()
    }
    
    private func setupNetworkMonitoring() {
        monitor.pathUpdateHandler = { [weak self] path in
            DispatchQueue.main.async {
                self?.isOnline = path.status == .satisfied
                if path.status == .satisfied {
                    Task {
                        await self?.autoSyncIfNeeded()
                    }
                }
            }
        }
        monitor.start(queue: queue)
    }
    
    func autoSyncIfNeeded() async {
        guard isOnline, !isSyncing else { return }
        let pendingItems = syncQueueStorage.getPendingItems()
        if !pendingItems.isEmpty {
            await performSync()
        }
    }
    
    func performSync() async {
        guard isOnline else {
            errorMessage = "设备当前离线，请稍后重试"
            return
        }
        
        isSyncing = true
        errorMessage = nil
        syncProgress = 0.0
        
        let pendingItems = syncQueueStorage.getPendingItems()
        pendingItemsCount = pendingItems.count
        
        if pendingItems.isEmpty {
            await syncFromServer()
            isSyncing = false
            return
        }
        
        do {
            let syncRequests = try pendingItems.map { item in
                let dict = try JSONSerialization.jsonObject(with: item.data) as? [String: Any] ?? [:]
                return SyncItemRequest(
                    operation: item.operation,
                    entityType: item.entityType,
                    entityId: item.entityId,
                    clientId: item.id.uuidString,
                    data: dict.mapValues { AnyCodable($0) }
                )
            }
            
            syncProgress = 0.3
            
            let body = ["syncItems": syncRequests]
            let response: SyncProcessResponse = try await apiClient.request(.processSync(), body: body)
            
            syncProgress = 0.7
            
            if response.success {
                let successIds = response.data.results.success.map { $0.clientId }
                
                for item in pendingItems {
                    if successIds.contains(item.id.uuidString) {
                        var updatedItem = item
                        updatedItem.status = .completed
                        updatedItem.syncedAt = Date()
                        try? syncQueueStorage.updateItem(updatedItem)
                    }
                }
                
                try? syncQueueStorage.removeCompletedItems()
                
                await syncFromServer()
                
                localDataManager.lastSyncTime = Date()
                lastSyncTime = Date()
                syncProgress = 1.0
            }
            
        } catch {
            errorMessage = error.localizedDescription
            print("Sync error: \(error)")
        }
        
        pendingItemsCount = syncQueueStorage.getPendingItems().count
        isSyncing = false
    }
    
    private func syncFromServer() async {
        do {
            let lastSyncString = lastSyncTime?.ISO8601Format()
            let response: SyncStatusResponse = try await apiClient.request(
                .getSyncStatus(lastSyncTime: lastSyncString)
            )
            
            if response.success {
                let updates = response.data.serverUpdates
                
                if !updates.checkIns.isEmpty {
                    try? localDataManager.saveCheckInRecords(updates.checkIns)
                }
                
                if !updates.exercises.isEmpty {
                    try? localDataManager.saveExerciseRecords(updates.exercises)
                }
                
                if !updates.goals.isEmpty {
                    try? localDataManager.saveGoals(updates.goals)
                }
                
                if !updates.reminders.isEmpty {
                    try? localDataManager.saveReminders(updates.reminders)
                }
                
                try? localDataManager.saveUserProfile(response.data.user)
            }
        } catch {
            print("Error syncing from server: \(error)")
        }
    }
    
    func queueCheckInForSync(_ checkIn: CheckInRecord, operation: SyncOperation) {
        do {
            let data = try JSONEncoder().encode(checkIn)
            let item = SyncQueueItem(
                userId: checkIn.userId,
                operation: operation,
                entityType: .checkin,
                entityId: checkIn.id.uuidString,
                data: data
            )
            try syncQueueStorage.addItem(item)
            pendingItemsCount = syncQueueStorage.getPendingItems().count
            
            if isOnline {
                Task { await performSync() }
            }
        } catch {
            print("Error queuing check-in for sync: \(error)")
        }
    }
    
    func queueExerciseForSync(_ exercise: ExerciseRecord, operation: SyncOperation) {
        do {
            let data = try JSONEncoder().encode(exercise)
            let item = SyncQueueItem(
                userId: exercise.userId,
                operation: operation,
                entityType: .exercise,
                entityId: exercise.id.uuidString,
                data: data
            )
            try syncQueueStorage.addItem(item)
            pendingItemsCount = syncQueueStorage.getPendingItems().count
            
            if isOnline {
                Task { await performSync() }
            }
        } catch {
            print("Error queuing exercise for sync: \(error)")
        }
    }
    
    func queueGoalForSync(_ goal: Goal, operation: SyncOperation) {
        do {
            let data = try JSONEncoder().encode(goal)
            let item = SyncQueueItem(
                userId: goal.userId,
                operation: operation,
                entityType: .goal,
                entityId: goal.id.uuidString,
                data: data
            )
            try syncQueueStorage.addItem(item)
            pendingItemsCount = syncQueueStorage.getPendingItems().count
            
            if isOnline {
                Task { await performSync() }
            }
        } catch {
            print("Error queuing goal for sync: \(error)")
        }
    }
    
    func queueReminderForSync(_ reminder: Reminder, operation: SyncOperation) {
        do {
            let data = try JSONEncoder().encode(reminder)
            let item = SyncQueueItem(
                userId: reminder.userId,
                operation: operation,
                entityType: .reminder,
                entityId: reminder.id.uuidString,
                data: data
            )
            try syncQueueStorage.addItem(item)
            pendingItemsCount = syncQueueStorage.getPendingItems().count
            
            if isOnline {
                Task { await performSync() }
            }
        } catch {
            print("Error queuing reminder for sync: \(error)")
        }
    }
    
    var lastSyncTimeDisplay: String {
        guard let lastSync = lastSyncTime else {
            return "从未同步"
        }
        
        let formatter = RelativeDateTimeFormatter()
        formatter.unitsStyle = .full
        return formatter.localizedString(for: lastSync, relativeTo: Date())
    }
    
    deinit {
        monitor.cancel()
    }
}
