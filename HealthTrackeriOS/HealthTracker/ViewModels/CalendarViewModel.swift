import Foundation
import Combine

class CalendarViewModel: ObservableObject {
    @Published var currentDate: Date
    @Published var calendarData: CalendarData?
    @Published var selectedDate: Date
    @Published var selectedDateCheckIn: CheckInRecord?
    @Published var isLoading = false
    @Published var errorMessage: String?
    
    private let apiClient: APIClient
    private let localDataManager: LocalDataManager
    private let calendar: Calendar
    
    init(
        apiClient: APIClient = .shared,
        localDataManager: LocalDataManager = .shared,
        calendar: Calendar = .current
    ) {
        self.apiClient = apiClient
        self.localDataManager = localDataManager
        self.calendar = calendar
        self.currentDate = Date()
        self.selectedDate = Date()
    }
    
    var currentMonth: Int {
        calendar.component(.month, from: currentDate)
    }
    
    var currentYear: Int {
        calendar.component(.year, from: currentDate)
    }
    
    var currentMonthString: String {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy年MM月"
        return formatter.string(from: currentDate)
    }
    
    var daysInMonth: Int {
        let range = calendar.range(of: .day, in: .month, for: currentDate)
        return range?.count ?? 30
    }
    
    var firstWeekdayOfMonth: Int {
        var components = calendar.dateComponents([.year, .month], from: currentDate)
        components.day = 1
        let firstDay = calendar.date(from: components)!
        let weekday = calendar.component(.weekday, from: firstDay)
        return (weekday - calendar.firstWeekday + 7) % 7
    }
    
    func moveToPreviousMonth() {
        currentDate = calendar.date(byAdding: .month, value: -1, to: currentDate) ?? currentDate
        Task { await loadCalendarData() }
    }
    
    func moveToNextMonth() {
        currentDate = calendar.date(byAdding: .month, value: 1, to: currentDate) ?? currentDate
        Task { await loadCalendarData() }
    }
    
    func goToToday() {
        currentDate = Date()
        selectedDate = Date()
        Task {
            await loadCalendarData()
            await loadCheckInForSelectedDate()
        }
    }
    
    func selectDate(day: Int) {
        var components = calendar.dateComponents([.year, .month], from: currentDate)
        components.day = day
        if let date = calendar.date(from: components) {
            selectedDate = date
            Task { await loadCheckInForSelectedDate() }
        }
    }
    
    func getStatus(forDay day: Int) -> CalendarDayStatus? {
        guard let records = calendarData?.records else { return nil }
        
        var components = calendar.dateComponents([.year, .month], from: currentDate)
        components.day = day
        guard let date = calendar.date(from: components) else { return nil }
        
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        let dateString = formatter.string(from: date)
        
        return records[dateString]
    }
    
    func getStatusEmoji(forDay day: Int) -> String {
        guard let status = getStatus(forDay: day) else { return "" }
        
        if !status.hasCheckIn {
            return ""
        }
        
        switch status.status {
        case "complete":
            return "✅"
        case "partial":
            return "🟡"
        case "incomplete":
            return "⭕"
        default:
            return "📅"
        }
    }
    
    func loadCalendarData() async {
        isLoading = true
        errorMessage = nil
        
        do {
            let response: APIResponse<CalendarData> = try await apiClient.request(
                .getCalendarData(year: currentYear, month: currentMonth)
            )
            calendarData = response.data
        } catch {
            errorMessage = error.localizedDescription
            print("Error loading calendar data: \(error)")
        }
        
        isLoading = false
    }
    
    func loadCheckInForSelectedDate() async {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        let dateString = formatter.string(from: selectedDate)
        
        if let localRecord = localDataManager.getCheckInRecord(forDate: selectedDate) {
            selectedDateCheckIn = localRecord
            return
        }
        
        do {
            let response: APIResponse<CheckInRecord?> = try await apiClient.request(
                .getCheckInByDate(date: dateString)
            )
            selectedDateCheckIn = response.data
        } catch {
            print("Error loading check-in for date: \(error)")
            selectedDateCheckIn = nil
        }
    }
    
    func isToday(day: Int) -> Bool {
        let today = Date()
        let todayDay = calendar.component(.day, from: today)
        let todayMonth = calendar.component(.month, from: today)
        let todayYear = calendar.component(.year, from: today)
        
        return currentMonth == todayMonth && currentYear == todayYear && day == todayDay
    }
    
    func isSelected(day: Int) -> Bool {
        let selectedDay = calendar.component(.day, from: selectedDate)
        let selectedMonth = calendar.component(.month, from: selectedDate)
        let selectedYear = calendar.component(.year, from: selectedDate)
        
        return currentMonth == selectedMonth && currentYear == selectedYear && day == selectedDay
    }
}
