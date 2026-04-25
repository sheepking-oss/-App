import Foundation
import Combine
import UserNotifications

class ReminderViewModel: ObservableObject {
    @Published var reminders: [Reminder] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var notificationPermissionGranted = false
    
    private let apiClient: APIClient
    private let localDataManager: LocalDataManager
    private let syncViewModel: SyncViewModel
    private let notificationCenter = UNUserNotificationCenter.current()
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
        checkNotificationPermission()
    }
    
    private func setupBindings() {
        localDataManager.$reminders
            .sink { [weak self] reminders in
                self?.reminders = reminders
            }
            .store(in: &cancellables)
    }
    
    func checkNotificationPermission() {
        notificationCenter.getNotificationSettings { [weak self] settings in
            DispatchQueue.main.async {
                self?.notificationPermissionGranted = settings.authorizationStatus == .authorized
            }
        }
    }
    
    func requestNotificationPermission() async {
        do {
            let granted = try await notificationCenter.requestAuthorization(options: [.alert, .badge, .sound])
            DispatchQueue.main.async {
                self.notificationPermissionGranted = granted
            }
        } catch {
            print("Error requesting notification permission: \(error)")
        }
    }
    
    func loadReminders() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<[Reminder]> = try await apiClient.request(.getReminders())
            
            if let reminders = response.data {
                try? localDataManager.saveReminders(reminders)
                scheduleNotifications(for: reminders)
            }
        } catch {
            errorMessage = error.localizedDescription
            print("Error loading reminders: \(error)")
        }
        
        isLoading = false
    }
    
    func createReminder(
        type: ReminderType,
        title: String,
        message: String?,
        time: String,
        days: [Int] = [1, 2, 3, 4, 5, 6, 7],
        sound: String? = nil,
        vibration: Bool = true
    ) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        let request = ReminderRequest(
            reminderType: type,
            title: title,
            message: message,
            time: time,
            days: days,
            sound: sound,
            vibration: vibration
        )
        
        do {
            let response: APIResponse<Reminder> = try await apiClient.request(
                .createReminder(),
                body: request
            )
            
            if response.success, let reminder = response.data {
                reminders.append(reminder)
                try? localDataManager.saveReminder(reminder)
                scheduleNotification(for: reminder)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            
            let tempReminder = Reminder(
                id: UUID(),
                userId: localDataManager.userProfile?.id ?? UUID(),
                reminderType: type,
                title: title,
                message: message,
                time: time,
                days: days,
                isEnabled: true,
                sound: sound,
                vibration: vibration
            )
            
            reminders.append(tempReminder)
            try? localDataManager.saveReminder(tempReminder)
            syncViewModel.queueReminderForSync(tempReminder, operation: .create)
            scheduleNotification(for: tempReminder)
        }
        
        isLoading = false
        return false
    }
    
    func updateReminder(
        _ reminder: Reminder,
        time: String? = nil,
        days: [Int]? = nil,
        isEnabled: Bool? = nil,
        title: String? = nil,
        message: String? = nil
    ) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        var updateData: [String: Any] = [:]
        if let time = time { updateData["time"] = time }
        if let days = days { updateData["days"] = days }
        if let isEnabled = isEnabled { updateData["isEnabled"] = isEnabled }
        if let title = title { updateData["title"] = title }
        if let message = message { updateData["message"] = message }
        
        do {
            let response: APIResponse<Reminder> = try await apiClient.request(
                .updateReminder(id: reminder.id.uuidString),
                body: updateData
            )
            
            if response.success, let updated = response.data {
                if let index = reminders.firstIndex(where: { $0.id == updated.id }) {
                    reminders[index] = updated
                }
                try? localDataManager.saveReminder(updated)
                rescheduleNotification(for: updated)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            
            let updated = Reminder(
                id: reminder.id,
                userId: reminder.userId,
                reminderType: reminder.reminderType,
                title: title ?? reminder.title,
                message: message ?? reminder.message,
                time: time ?? reminder.time,
                days: days ?? reminder.days,
                isEnabled: isEnabled ?? reminder.isEnabled,
                sound: reminder.sound,
                vibration: reminder.vibration
            )
            
            if let index = reminders.firstIndex(where: { $0.id == updated.id }) {
                reminders[index] = updated
            }
            try? localDataManager.saveReminder(updated)
            syncViewModel.queueReminderForSync(updated, operation: .update)
            rescheduleNotification(for: updated)
        }
        
        isLoading = false
        return false
    }
    
    func deleteReminder(_ reminder: Reminder) async -> Bool {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<EmptyResponse> = try await apiClient.request(
                .deleteReminder(id: reminder.id.uuidString)
            )
            
            if response.success {
                reminders.removeAll { $0.id == reminder.id }
                try? localDataManager.deleteReminder(withId: reminder.id)
                cancelNotification(for: reminder)
                isLoading = false
                return true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
            reminders.removeAll { $0.id == reminder.id }
            try? localDataManager.deleteReminder(withId: reminder.id)
            syncViewModel.queueReminderForSync(reminder, operation: .delete)
            cancelNotification(for: reminder)
        }
        
        isLoading = false
        return false
    }
    
    func toggleReminder(_ reminder: Reminder) async {
        _ = await updateReminder(reminder, isEnabled: !reminder.isEnabled)
    }
    
    private func scheduleNotifications(for reminders: [Reminder]) {
        for reminder in reminders where reminder.isEnabled {
            scheduleNotification(for: reminder)
        }
    }
    
    private func scheduleNotification(for reminder: Reminder) {
        guard reminder.isEnabled, notificationPermissionGranted else { return }
        
        cancelNotification(for: reminder)
        
        let content = UNMutableNotificationContent()
        content.title = reminder.title
        content.body = reminder.message ?? "记得完成你的健康目标！"
        content.sound = reminder.sound != nil ? UNNotificationSound(named: UNNotificationSoundName(reminder.sound!)) : .default
        
        let timeComponents = reminder.timeComponents
        for day in reminder.days {
            var dateComponents = DateComponents()
            dateComponents.hour = timeComponents.hour
            dateComponents.minute = timeComponents.minute
            dateComponents.weekday = day
            
            let trigger = UNCalendarNotificationTrigger(dateMatching: dateComponents, repeats: true)
            let request = UNNotificationRequest(
                identifier: "\(reminder.id.uuidString)_\(day)",
                content: content,
                trigger: trigger
            )
            
            notificationCenter.add(request) { error in
                if let error = error {
                    print("Error scheduling notification: \(error)")
                }
            }
        }
    }
    
    private func rescheduleNotification(for reminder: Reminder) {
        cancelNotification(for: reminder)
        if reminder.isEnabled {
            scheduleNotification(for: reminder)
        }
    }
    
    private func cancelNotification(for reminder: Reminder) {
        let identifiers = reminder.days.map { "\(reminder.id.uuidString)_\($0)" }
        notificationCenter.removePendingNotificationRequests(withIdentifiers: identifiers)
    }
    
    func createDefaultReminders() async {
        let defaultReminders: [(type: ReminderType, title: String, time: String)] = [
            (.water, "记得喝水！", "09:00"),
            (.water, "补充水分", "12:00"),
            (.water, "下午补水", "15:00"),
            (.water, "晚上喝水", "18:00"),
            (.checkin, "别忘了今天打卡", "20:00"),
            (.sleep, "该准备睡觉了", "22:00"),
        ]
        
        for reminder in defaultReminders {
            _ = await createReminder(
                type: reminder.type,
                title: reminder.title,
                message: nil,
                time: reminder.time
            )
        }
    }
    
    var enabledReminders: [Reminder] {
        reminders.filter { $0.isEnabled }
    }
    
    var remindersByType: [ReminderType: [Reminder]] {
        Dictionary(grouping: reminders, by: { $0.reminderType })
    }
}
