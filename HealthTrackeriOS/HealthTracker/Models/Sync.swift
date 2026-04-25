import Foundation

enum SyncOperation: String, Codable {
    case create = "create"
    case update = "update"
    case delete = "delete"
}

enum SyncEntityType: String, Codable {
    case checkin = "checkin"
    case exercise = "exercise"
    case goal = "goal"
    case reminder = "reminder"
}

enum SyncStatus: String, Codable {
    case pending = "pending"
    case processing = "processing"
    case completed = "completed"
    case failed = "failed"
}

struct SyncQueueItem: Codable, Identifiable {
    let id: UUID
    let userId: UUID
    let operation: SyncOperation
    let entityType: SyncEntityType
    let entityId: String
    let data: Data
    let status: SyncStatus
    let retryCount: Int
    let errorMessage: String?
    let createdAt: Date
    let syncedAt: Date?
    
    init(
        id: UUID = UUID(),
        userId: UUID,
        operation: SyncOperation,
        entityType: SyncEntityType,
        entityId: String,
        data: Data,
        status: SyncStatus = .pending,
        retryCount: Int = 0,
        errorMessage: String? = nil,
        createdAt: Date = Date(),
        syncedAt: Date? = nil
    ) {
        self.id = id
        self.userId = userId
        self.operation = operation
        self.entityType = entityType
        self.entityId = entityId
        self.data = data
        self.status = status
        self.retryCount = retryCount
        self.errorMessage = errorMessage
        self.createdAt = createdAt
        self.syncedAt = syncedAt
    }
}

struct SyncItemRequest: Codable {
    let operation: SyncOperation
    let entityType: SyncEntityType
    let entityId: String
    let clientId: String
    let data: [String: AnyCodable]
    
    enum CodingKeys: String, CodingKey {
        case operation, entityType, entityId, clientId, data
    }
}

struct SyncResult: Codable {
    let clientId: String
    let serverId: String?
    let operation: SyncOperation
}

struct SyncProcessResponse: Codable {
    let success: Bool
    let message: String
    let data: SyncProcessData
}

struct SyncProcessData: Codable {
    let results: SyncResults
    let serverTime: String
}

struct SyncResults: Codable {
    let success: [SyncResult]
    let failed: [SyncFailedItem]
}

struct SyncFailedItem: Codable {
    let clientId: String
    let error: String
}

struct SyncStatusResponse: Codable {
    let success: Bool
    let data: SyncStatusData
}

struct SyncStatusData: Codable {
    let currentServerTime: String
    let user: UserProfile
    let pendingSyncs: [SyncQueueItem]?
    let serverUpdates: ServerUpdates
}

struct ServerUpdates: Codable {
    let checkIns: [CheckInRecord]
    let exercises: [ExerciseRecord]
    let goals: [Goal]
    let reminders: [Reminder]
    
    enum CodingKeys: String, CodingKey {
        case checkIns = "checkins"
        case exercises, goals, reminders
    }
}

struct BulkSyncRequest: Codable {
    let lastSyncTime: String?
    let clientCheckIns: [CheckInRecord]?
    let clientExercises: [ExerciseRecord]?
    let clientGoals: [Goal]?
    let clientReminders: [Reminder]?
}

struct BulkSyncResponse: Codable {
    let success: Bool
    let message: String
    let data: BulkSyncData
}

struct BulkSyncData: Codable {
    let results: BulkSyncResults
    let user: UserProfile
    let serverTime: String
}

struct BulkSyncResults: Codable {
    let checkIns: EntitySyncResult
    let exercises: EntitySyncResult
    let goals: EntitySyncResult
    let reminders: EntitySyncResult
    let serverData: ServerUpdates
    
    enum CodingKeys: String, CodingKey {
        case checkIns = "checkIns"
        case exercises, goals, reminders, serverData
    }
}

struct EntitySyncResult: Codable {
    let created: Int
    let updated: Int
    let failed: [String]
}

struct AnyCodable: Codable {
    let value: Any
    
    init(_ value: Any) {
        self.value = value
    }
    
    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let int = try? container.decode(Int.self) {
            value = int
        } else if let double = try? container.decode(Double.self) {
            value = double
        } else if let bool = try? container.decode(Bool.self) {
            value = bool
        } else if let string = try? container.decode(String.self) {
            value = string
        } else if let array = try? container.decode([AnyCodable].self) {
            value = array.map { $0.value }
        } else if let dictionary = try? container.decode([String: AnyCodable].self) {
            value = dictionary.mapValues { $0.value }
        } else if container.decodeNil() {
            value = NSNull()
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Cannot decode value")
        }
    }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch value {
        case let int as Int:
            try container.encode(int)
        case let double as Double:
            try container.encode(double)
        case let bool as Bool:
            try container.encode(bool)
        case let string as String:
            try container.encode(string)
        case let array as [Any]:
            try container.encode(array.map { AnyCodable($0) })
        case let dictionary as [String: Any]:
            try container.encode(dictionary.mapValues { AnyCodable($0) })
        case is NSNull:
            try container.encodeNil()
        default:
            throw EncodingError.invalidValue(value, EncodingError.Context(codingPath: [], debugDescription: "Cannot encode value"))
        }
    }
}
