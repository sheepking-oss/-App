import Foundation
import Combine

enum StorageError: Error {
    case encodingError(Error)
    case decodingError(Error)
    case fileError(Error)
    case notFound
}

protocol LocalStorageProtocol {
    func save<T: Codable>(_ item: T, forKey key: String) throws
    func load<T: Codable>(forKey key: String) throws -> T
    func remove(forKey key: String) throws
    func exists(forKey key: String) -> Bool
}

class UserDefaultsStorage: LocalStorageProtocol {
    private let defaults: UserDefaults
    
    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }
    
    func save<T: Codable>(_ item: T, forKey key: String) throws {
        do {
            let data = try JSONEncoder().encode(item)
            defaults.set(data, forKey: key)
        } catch {
            throw StorageError.encodingError(error)
        }
    }
    
    func load<T: Codable>(forKey key: String) throws -> T {
        guard let data = defaults.data(forKey: key) else {
            throw StorageError.notFound
        }
        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw StorageError.decodingError(error)
        }
    }
    
    func remove(forKey key: String) throws {
        defaults.removeObject(forKey: key)
    }
    
    func exists(forKey key: String) -> Bool {
        return defaults.data(forKey: key) != nil
    }
}

class FileStorage: LocalStorageProtocol {
    private let fileManager: FileManager
    private let directoryURL: URL
    
    init(directoryName: String = "HealthTrackerData") {
        self.fileManager = .default
        
        let documentsDir = fileManager.urls(for: .documentDirectory, in: .userDomainMask).first!
        self.directoryURL = documentsDir.appendingPathComponent(directoryName, isDirectory: true)
        
        do {
            try fileManager.createDirectory(at: directoryURL, withIntermediateDirectories: true)
        } catch {
            print("Failed to create directory: \(error)")
        }
    }
    
    private func fileURL(forKey key: String) -> URL {
        return directoryURL.appendingPathComponent(key).appendingPathExtension("json")
    }
    
    func save<T: Codable>(_ item: T, forKey key: String) throws {
        let url = fileURL(forKey: key)
        do {
            let data = try JSONEncoder().encode(item)
            try data.write(to: url)
        } catch {
            throw StorageError.fileError(error)
        }
    }
    
    func load<T: Codable>(forKey key: String) throws -> T {
        let url = fileURL(forKey: key)
        do {
            let data = try Data(contentsOf: url)
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw StorageError.fileError(error)
        }
    }
    
    func remove(forKey key: String) throws {
        let url = fileURL(forKey: key)
        do {
            try fileManager.removeItem(at: url)
        } catch {
            throw StorageError.fileError(error)
        }
    }
    
    func exists(forKey key: String) -> Bool {
        let url = fileURL(forKey: key)
        return fileManager.fileExists(atPath: url.path)
    }
    
    func listAllKeys() -> [String] {
        do {
            let files = try fileManager.contentsOfDirectory(at: directoryURL, includingPropertiesForKeys: nil)
            return files
                .filter { $0.pathExtension == "json" }
                .map { $0.deletingPathExtension().lastPathComponent }
        } catch {
            print("Failed to list files: \(error)")
            return []
        }
    }
}

class SyncQueueStorage {
    private let fileStorage: FileStorage
    private let queueKey = "syncQueue"
    
    init(fileStorage: FileStorage = FileStorage(directoryName: "SyncQueue")) {
        self.fileStorage = fileStorage
    }
    
    func getPendingItems() -> [SyncQueueItem] {
        do {
            let items: [SyncQueueItem] = try fileStorage.load(forKey: queueKey)
            return items.filter { $0.status == .pending }
        } catch {
            return []
        }
    }
    
    func getAllItems() -> [SyncQueueItem] {
        do {
            return try fileStorage.load(forKey: queueKey)
        } catch {
            return []
        }
    }
    
    func addItem(_ item: SyncQueueItem) throws {
        var items = getAllItems()
        items.append(item)
        try fileStorage.save(items, forKey: queueKey)
    }
    
    func updateItem(_ item: SyncQueueItem) throws {
        var items = getAllItems()
        if let index = items.firstIndex(where: { $0.id == item.id }) {
            items[index] = item
            try fileStorage.save(items, forKey: queueKey)
        }
    }
    
    func removeItem(withId id: UUID) throws {
        var items = getAllItems()
        items.removeAll { $0.id == id }
        try fileStorage.save(items, forKey: queueKey)
    }
    
    func removeCompletedItems() throws {
        var items = getAllItems()
        items.removeAll { $0.status == .completed }
        try fileStorage.save(items, forKey: queueKey)
    }
    
    func clearAll() throws {
        try fileStorage.save([SyncQueueItem](), forKey: queueKey)
    }
}

class LocalDataManager: ObservableObject {
    static let shared = LocalDataManager()
    
    private let fileStorage: FileStorage
    private let userDefaultsStorage: UserDefaultsStorage
    
    @Published var checkInRecords: [CheckInRecord] = []
    @Published var exerciseRecords: [ExerciseRecord] = []
    @Published var goals: [Goal] = []
    @Published var reminders: [Reminder] = []
    @Published var userProfile: UserProfile?
    
    private init() {
        self.fileStorage = FileStorage()
        self.userDefaultsStorage = UserDefaultsStorage()
        loadAllData()
    }
    
    private func loadAllData() {
        checkInRecords = (try? fileStorage.load(forKey: "checkInRecords")) ?? []
        exerciseRecords = (try? fileStorage.load(forKey: "exerciseRecords")) ?? []
        goals = (try? fileStorage.load(forKey: "goals")) ?? []
        reminders = (try? fileStorage.load(forKey: "reminders")) ?? []
        userProfile = try? fileStorage.load(forKey: "userProfile")
    }
    
    func saveCheckInRecord(_ record: CheckInRecord) throws {
        if let index = checkInRecords.firstIndex(where: { $0.id == record.id }) {
            checkInRecords[index] = record
        } else {
            checkInRecords.append(record)
        }
        try fileStorage.save(checkInRecords, forKey: "checkInRecords")
    }
    
    func saveCheckInRecords(_ records: [CheckInRecord]) throws {
        checkInRecords = records
        try fileStorage.save(checkInRecords, forKey: "checkInRecords")
    }
    
    func deleteCheckInRecord(withId id: UUID) throws {
        checkInRecords.removeAll { $0.id == id }
        try fileStorage.save(checkInRecords, forKey: "checkInRecords")
    }
    
    func getCheckInRecord(forDate date: Date) -> CheckInRecord? {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        let dateString = formatter.string(from: date)
        return checkInRecords.first { $0.checkInDate == dateString }
    }
    
    func getCheckInRecords(inRange startDate: Date, endDate: Date) -> [CheckInRecord] {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        let startString = formatter.string(from: startDate)
        let endString = formatter.string(from: endDate)
        return checkInRecords.filter {
            $0.checkInDate >= startString && $0.checkInDate <= endString
        }
    }
    
    func saveExerciseRecord(_ record: ExerciseRecord) throws {
        if let index = exerciseRecords.firstIndex(where: { $0.id == record.id }) {
            exerciseRecords[index] = record
        } else {
            exerciseRecords.append(record)
        }
        try fileStorage.save(exerciseRecords, forKey: "exerciseRecords")
    }
    
    func saveExerciseRecords(_ records: [ExerciseRecord]) throws {
        exerciseRecords = records
        try fileStorage.save(exerciseRecords, forKey: "exerciseRecords")
    }
    
    func deleteExerciseRecord(withId id: UUID) throws {
        exerciseRecords.removeAll { $0.id == id }
        try fileStorage.save(exerciseRecords, forKey: "exerciseRecords")
    }
    
    func saveGoal(_ goal: Goal) throws {
        if let index = goals.firstIndex(where: { $0.id == goal.id }) {
            goals[index] = goal
        } else {
            goals.append(goal)
        }
        try fileStorage.save(goals, forKey: "goals")
    }
    
    func saveGoals(_ goalsList: [Goal]) throws {
        goals = goalsList
        try fileStorage.save(goals, forKey: "goals")
    }
    
    func deleteGoal(withId id: UUID) throws {
        goals.removeAll { $0.id == id }
        try fileStorage.save(goals, forKey: "goals")
    }
    
    func getDailyGoals() -> [Goal] {
        return goals.filter { $0.isDaily && $0.isActive }
    }
    
    func saveReminder(_ reminder: Reminder) throws {
        if let index = reminders.firstIndex(where: { $0.id == reminder.id }) {
            reminders[index] = reminder
        } else {
            reminders.append(reminder)
        }
        try fileStorage.save(reminders, forKey: "reminders")
    }
    
    func saveReminders(_ remindersList: [Reminder]) throws {
        reminders = remindersList
        try fileStorage.save(reminders, forKey: "reminders")
    }
    
    func deleteReminder(withId id: UUID) throws {
        reminders.removeAll { $0.id == id }
        try fileStorage.save(reminders, forKey: "reminders")
    }
    
    func saveUserProfile(_ profile: UserProfile) throws {
        userProfile = profile
        try fileStorage.save(profile, forKey: "userProfile")
    }
    
    func clearAllData() throws {
        checkInRecords = []
        exerciseRecords = []
        goals = []
        reminders = []
        userProfile = nil
        
        try fileStorage.save(checkInRecords, forKey: "checkInRecords")
        try fileStorage.save(exerciseRecords, forKey: "exerciseRecords")
        try fileStorage.save(goals, forKey: "goals")
        try fileStorage.save(reminders, forKey: "reminders")
        try? fileStorage.remove(forKey: "userProfile")
    }
    
    var lastSyncTime: Date? {
        get {
            return userDefaultsStorage.exists(forKey: "lastSyncTime")
                ? try? userDefaultsStorage.load(forKey: "lastSyncTime")
                : nil
        }
        set {
            if let newValue = newValue {
                try? userDefaultsStorage.save(newValue, forKey: "lastSyncTime")
            } else {
                try? userDefaultsStorage.remove(forKey: "lastSyncTime")
            }
        }
    }
}
