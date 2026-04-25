import Foundation

enum DateBoundaryError: Error {
    case invalidDate
    case dateIsFuture
    case dateExpiredForMakeup
}

class DateUtils {
    static let shared = DateUtils()
    
    private let dateFormatter: DateFormatter
    private let timeFormatter: DateFormatter
    private let dateTimeFormatter: DateFormatter
    private let calendar: Calendar
    
    private init() {
        dateFormatter = DateFormatter()
        dateFormatter.dateFormat = "yyyy-MM-dd"
        dateFormatter.locale = Locale.current
        dateFormatter.timeZone = TimeZone.current
        
        timeFormatter = DateFormatter()
        timeFormatter.dateFormat = "HH:mm:ss"
        timeFormatter.locale = Locale.current
        timeFormatter.timeZone = TimeZone.current
        
        dateTimeFormatter = DateFormatter()
        dateTimeFormatter.dateFormat = "yyyy-MM-dd HH:mm:ss"
        dateTimeFormatter.locale = Locale.current
        dateTimeFormatter.timeZone = TimeZone.current
        
        calendar = Calendar.current
    }
    
    var todayString: String {
        return dateFormatter.string(from: Date())
    }
    
    var yesterdayString: String {
        return dateFormatter.string(from: calendar.date(byAdding: .day, value: -1, to: Date())!)
    }
    
    var tomorrowString: String {
        return dateFormatter.string(from: calendar.date(byAdding: .day, value: 1, to: Date())!)
    }
    
    func formatDate(_ date: Date) -> String {
        return dateFormatter.string(from: date)
    }
    
    func formatTime(_ date: Date) -> String {
        return timeFormatter.string(from: date)
    }
    
    func formatDateTime(_ date: Date) -> String {
        return dateTimeFormatter.string(from: date)
    }
    
    func parseDate(_ string: String) -> Date? {
        return dateFormatter.date(from: string)
    }
    
    func parseDateTime(_ string: String) -> Date? {
        return dateTimeFormatter.date(from: string)
    }
    
    func isValidDateString(_ string: String) -> Bool {
        return parseDate(string) != nil
    }
    
    func isToday(_ dateString: String) -> Bool {
        return dateString == todayString
    }
    
    func isYesterday(_ dateString: String) -> Bool {
        return dateString == yesterdayString
    }
    
    func isDateInPast(_ dateString: String) -> Bool {
        guard let date = parseDate(dateString) else { return false }
        let today = calendar.startOfDay(for: Date())
        let checkDate = calendar.startOfDay(for: date)
        return checkDate < today
    }
    
    func isDateInFuture(_ dateString: String) -> Bool {
        guard let date = parseDate(dateString) else { return false }
        let today = calendar.startOfDay(for: Date())
        let checkDate = calendar.startOfDay(for: date)
        return checkDate > today
    }
    
    func isSameDay(_ date1: String, _ date2: String) -> Bool {
        return date1 == date2
    }
    
    func isDayBefore(_ dateString: String, before referenceDate: String) -> Bool {
        guard let date = parseDate(dateString),
              let refDate = parseDate(referenceDate) else {
            return false
        }
        let startOfDay = calendar.startOfDay(for: date)
        let startOfRefDay = calendar.startOfDay(for: refDate)
        return startOfDay < startOfRefDay
    }
    
    func daysBetween(_ dateString1: String, _ dateString2: String) -> Int {
        guard let date1 = parseDate(dateString1),
              let date2 = parseDate(dateString2) else {
            return 0
        }
        let startOfDay1 = calendar.startOfDay(for: date1)
        let startOfDay2 = calendar.startOfDay(for: date2)
        let components = calendar.dateComponents([.day], from: startOfDay1, to: startOfDay2)
        return abs(components.day ?? 0)
    }
    
    func addDays(to dateString: String, days: Int) -> String {
        guard let date = parseDate(dateString) else {
            return dateString
        }
        let newDate = calendar.date(byAdding: .day, value: days, to: date)
        return newDate.map { formatDate($0) } ?? dateString
    }
    
    func subtractDays(from dateString: String, days: Int) -> String {
        return addDays(to: dateString, days: -days)
    }
    
    func getDateRange(from startDate: String, to endDate: String) -> [String] {
        guard let start = parseDate(startDate),
              let end = parseDate(endDate) else {
            return []
        }
        
        var dates: [String] = []
        var currentDate = calendar.startOfDay(for: start)
        let endDay = calendar.startOfDay(for: end)
        
        while currentDate <= endDay {
            dates.append(formatDate(currentDate))
            currentDate = calendar.date(byAdding: .day, value: 1, to: currentDate)!
        }
        
        return dates
    }
    
    func getMonthDates(year: Int, month: Int) -> [String] {
        var components = DateComponents()
        components.year = year
        components.month = month
        components.day = 1
        
        guard let startOfMonth = calendar.date(from: components),
              let range = calendar.range(of: .day, in: .month, for: startOfMonth) else {
            return []
        }
        
        var dates: [String] = []
        for day in 1...range.count {
            components.day = day
            if let date = calendar.date(from: components) {
                dates.append(formatDate(date))
            }
        }
        
        return dates
    }
    
    func canMakeupCheckIn(dateString: String, maxDays: Int = 7) -> Result<Bool, DateBoundaryError> {
        if !isValidDateString(dateString) {
            return .failure(.invalidDate)
        }
        
        if isDateInFuture(dateString) {
            return .failure(.dateIsFuture)
        }
        
        if isToday(dateString) {
            return .success(false)
        }
        
        let daysAgo = daysBetween(dateString, todayString)
        if daysAgo > maxDays {
            return .failure(.dateExpiredForMakeup)
        }
        
        return .success(true)
    }
    
    func validateCheckInDate(dateString: String?) -> (date: String, isToday: Bool, isPast: Bool, error: String?) {
        if let dateString = dateString {
            if !isValidDateString(dateString) {
                return ("", false, false, "日期格式无效，应为 yyyy-MM-dd")
            }
            
            if isDateInFuture(dateString) {
                return ("", false, false, "不能打卡未来日期")
            }
            
            return (dateString, isToday(dateString), isDateInPast(dateString), nil)
        }
        
        return (todayString, true, false, nil)
    }
    
    func getCheckInDateFromTime(localTime: Date) -> String {
        return formatDate(localTime)
    }
    
    func isSameDay(_ date1: Date, _ date2: Date) -> Bool {
        return calendar.isDate(date1, inSameDayAs: date2)
    }
    
    func startOfDay(for date: Date) -> Date {
        return calendar.startOfDay(for: date)
    }
    
    func endOfDay(for date: Date) -> Date {
        var components = DateComponents()
        components.day = 1
        components.second = -1
        return calendar.date(byAdding: components, to: startOfDay(for: date))!
    }
    
    func isDateBetween(_ date: Date, start: Date, end: Date) -> Bool {
        let startOfDay1 = calendar.startOfDay(for: date)
        let startOfDay2 = calendar.startOfDay(for: start)
        let endOfDay3 = endOfDay(for: end)
        
        return startOfDay1 >= startOfDay2 && startOfDay1 <= endOfDay3
    }
}

extension DateUtils {
    struct DateBoundary {
        let dateString: String
        let startOfDay: Date
        let endOfDay: Date
    }
    
    func getDateBoundary(for dateString: String) -> DateBoundary? {
        guard let date = parseDate(dateString) else {
            return nil
        }
        
        return DateBoundary(
            dateString: dateString,
            startOfDay: startOfDay(for: date),
            endOfDay: endOfDay(for: date)
        )
    }
    
    func getCurrentStreakDates(checkInDates: [String], referenceDate: String? = nil) -> (current: Int, longest: Int, brokenAt: String?) {
        if checkInDates.isEmpty {
            return (0, 0, nil)
        }
        
        let refDate = referenceDate ?? todayString
        let sortedDates = checkInDates.sorted().reversed()
        
        var currentStreak = 0
        var longestStreak = 0
        var tempStreak = 0
        var brokenAt: String? = nil
        
        var expectedDate = refDate
        var foundTodayOrYesterday = false
        
        for checkInDate in sortedDates {
            if checkInDate == expectedDate {
                tempStreak += 1
                if !foundTodayOrYesterday {
                    currentStreak = tempStreak
                }
                if tempStreak > longestStreak {
                    longestStreak = tempStreak
                }
                expectedDate = subtractDays(from: expectedDate, days: 1)
                foundTodayOrYesterday = true
            } else if isDayBefore(checkInDate, before: expectedDate) {
                let daysDiff = daysBetween(checkInDate, expectedDate)
                if daysDiff > 1 {
                    if brokenAt == nil && foundTodayOrYesterday {
                        brokenAt = addDays(to: checkInDate, days: 1)
                    }
                    tempStreak = 1
                } else {
                    tempStreak += 1
                }
                if tempStreak > longestStreak {
                    longestStreak = tempStreak
                }
                expectedDate = subtractDays(from: checkInDate, days: 1)
            }
        }
        
        if !sortedDates.contains(refDate) && !sortedDates.contains(yesterdayString) {
            currentStreak = 0
        }
        
        return (currentStreak, longestStreak, brokenAt)
    }
}
