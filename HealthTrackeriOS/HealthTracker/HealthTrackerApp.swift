import SwiftUI

@main
struct HealthTrackerApp: App {
    @StateObject private var authViewModel = AuthViewModel()
    @StateObject private var homeViewModel = HomeViewModel()
    @StateObject private var calendarViewModel = CalendarViewModel()
    @StateObject private var syncViewModel = SyncViewModel()
    @StateObject private var goalViewModel = GoalViewModel()
    @StateObject private var exerciseViewModel = ExerciseViewModel()
    @StateObject private var reminderViewModel = ReminderViewModel()
    
    var body: some Scene {
        WindowGroup {
            if authViewModel.isLoggedIn {
                MainTabView()
                    .environmentObject(authViewModel)
                    .environmentObject(homeViewModel)
                    .environmentObject(calendarViewModel)
                    .environmentObject(syncViewModel)
                    .environmentObject(goalViewModel)
                    .environmentObject(exerciseViewModel)
                    .environmentObject(reminderViewModel)
            } else {
                AuthView()
                    .environmentObject(authViewModel)
            }
        }
    }
}

struct MainTabView: View {
    @EnvironmentObject var authViewModel: AuthViewModel
    @EnvironmentObject var syncViewModel: SyncViewModel
    
    var body: some View {
        TabView {
            HomeView()
                .tabItem {
                    Image(systemName: "house.fill")
                    Text("首页")
                }
            
            CalendarView()
                .tabItem {
                    Image(systemName: "calendar")
                    Text("日历")
                }
            
            ExerciseView()
                .tabItem {
                    Image(systemName: "figure.run")
                    Text("运动")
                }
            
            StatisticsView()
                .tabItem {
                    Image(systemName: "chart.xyaxis.line")
                    Text("统计")
                }
            
            ProfileView()
                .tabItem {
                    Image(systemName: "person.fill")
                    Text("我的")
                }
        }
        .onAppear {
            Task {
                await syncViewModel.performSync()
            }
        }
    }
}

struct AuthView: View {
    @EnvironmentObject var viewModel: AuthViewModel
    @State private var isLoginMode = true
    @State private var username = ""
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var nickname = ""
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 24) {
                    VStack(spacing: 8) {
                        Image(systemName: "heart.fill")
                            .font(.system(size: 60))
                            .foregroundColor(.red)
                        
                        Text("健康打卡")
                            .font(.largeTitle)
                            .fontWeight(.bold)
                        
                        Text("记录每一天的健康生活")
                            .font(.subheadline)
                            .foregroundColor(.secondary)
                    }
                    .padding(.top, 40)
                    
                    Picker("", selection: $isLoginMode) {
                        Text("登录").tag(true)
                        Text("注册").tag(false)
                    }
                    .pickerStyle(.segmented)
                    .padding(.horizontal)
                    
                    VStack(spacing: 16) {
                        if !isLoginMode {
                            TextField("用户名", text: $username)
                                .textFieldStyle(RoundedBorderTextFieldStyle())
                                .autocapitalization(.none)
                        }
                        
                        TextField("邮箱", text: $email)
                            .textFieldStyle(RoundedBorderTextFieldStyle())
                            .keyboardType(.emailAddress)
                            .autocapitalization(.none)
                        
                        SecureField("密码", text: $password)
                            .textFieldStyle(RoundedBorderTextFieldStyle())
                        
                        if !isLoginMode {
                            SecureField("确认密码", text: $confirmPassword)
                                .textFieldStyle(RoundedBorderTextFieldStyle())
                            
                            TextField("昵称（可选）", text: $nickname)
                                .textFieldStyle(RoundedBorderTextFieldStyle())
                        }
                    }
                    .padding(.horizontal)
                    
                    if let error = viewModel.errorMessage {
                        Text(error)
                            .foregroundColor(.red)
                            .font(.callout)
                            .multilineTextAlignment(.center)
                            .padding(.horizontal)
                    }
                    
                    Button(action: {
                        Task {
                            if isLoginMode {
                                await viewModel.login(
                                    username: username.isEmpty ? nil : username,
                                    email: email.isEmpty ? nil : email,
                                    password: password
                                )
                            } else {
                                await viewModel.register(
                                    username: username,
                                    email: email,
                                    password: password,
                                    nickname: nickname.isEmpty ? nil : nickname
                                )
                            }
                        }
                    }) {
                        ZStack {
                            RoundedRectangle(cornerRadius: 12)
                                .fill(Color.blue)
                                .frame(height: 50)
                            
                            if viewModel.isLoading {
                                ProgressView()
                                    .tint(.white)
                            } else {
                                Text(isLoginMode ? "登录" : "注册")
                                    .font(.headline)
                                    .foregroundColor(.white)
                            }
                        }
                    }
                    .padding(.horizontal)
                    .disabled(viewModel.isLoading)
                }
            }
            .navigationBarHidden(true)
        }
    }
}

struct HomeView: View {
    @EnvironmentObject var viewModel: HomeViewModel
    @EnvironmentObject var syncViewModel: SyncViewModel
    @State private var showCheckInSheet = false
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    if let profile = viewModel.userProfile {
                        HStack {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("你好，\(profile.nickname ?? profile.username)")
                                    .font(.title2)
                                    .fontWeight(.semibold)
                                
                                Text(Date(), style: .date)
                                    .font(.subheadline)
                                    .foregroundColor(.secondary)
                            }
                            
                            Spacer()
                            
                            if !syncViewModel.isOnline {
                                Image(systemName: "wifi.slash")
                                    .foregroundColor(.orange)
                            }
                        }
                        .padding(.horizontal)
                    }
                    
                    VStack(spacing: 16) {
                        HStack(spacing: 16) {
                            StatCard(
                                title: "连续打卡",
                                value: viewModel.streakDisplay,
                                unit: "天",
                                icon: "🔥",
                                color: .orange
                            )
                            
                            StatCard(
                                title: "最长连续",
                                value: viewModel.longestStreakDisplay,
                                unit: "天",
                                icon: "⭐",
                                color: .yellow
                            )
                        }
                        
                        HStack(spacing: 16) {
                            StatCard(
                                title: "累计打卡",
                                value: viewModel.totalCheckInsDisplay,
                                unit: "次",
                                icon: "📊",
                                color: .blue
                            )
                            
                            StatCard(
                                title: "今日目标",
                                value: "\(viewModel.completedGoalsCount)/\(viewModel.totalDailyGoalsCount)",
                                unit: "",
                                icon: "🎯",
                                color: .green
                            )
                        }
                    }
                    .padding(.horizontal)
                    
                    if viewModel.hasCheckedInToday {
                        VStack(alignment: .leading, spacing: 12) {
                            Text("今日打卡")
                                .font(.headline)
                            
                            if let checkIn = viewModel.todayCheckIn {
                                VStack(spacing: 12) {
                                    HStack {
                                        GoalProgressItem(
                                            icon: "💧",
                                            title: "饮水",
                                            current: checkIn.water,
                                            target: 2000,
                                            unit: "ml",
                                            completed: checkIn.waterCompleted
                                        )
                                        
                                        Spacer()
                                        
                                        GoalProgressItem(
                                            icon: "👣",
                                            title: "步数",
                                            current: Double(checkIn.steps),
                                            target: 8000,
                                            unit: "步",
                                            completed: checkIn.stepsCompleted
                                        )
                                    }
                                    
                                    HStack {
                                        GoalProgressItem(
                                            icon: "💤",
                                            title: "睡眠",
                                            current: checkIn.sleepHours,
                                            target: 8,
                                            unit: "小时",
                                            completed: checkIn.sleepCompleted
                                        )
                                        
                                        if let weight = checkIn.weight {
                                            Spacer()
                                            
                                            GoalProgressItem(
                                                icon: "⚖️",
                                                title: "体重",
                                                current: weight,
                                                target: 70,
                                                unit: "kg",
                                                completed: false
                                            )
                                        }
                                    }
                                }
                                .padding()
                                .background(Color(.systemGray6))
                                .cornerRadius(12)
                            }
                        }
                        .padding(.horizontal)
                    } else {
                        Button(action: {
                            showCheckInSheet = true
                        }) {
                            VStack(spacing: 12) {
                                Image(systemName: "plus.circle.fill")
                                    .font(.system(size: 50))
                                    .foregroundColor(.blue)
                                
                                Text("立即打卡")
                                    .font(.headline)
                                
                                Text("记录今天的健康数据")
                                    .font(.subheadline)
                                    .foregroundColor(.secondary)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 40)
                            .background(Color(.systemGray6))
                            .cornerRadius(16)
                        }
                        .padding(.horizontal)
                        .sheet(isPresented: $showCheckInSheet) {
                            CheckInView()
                        }
                    }
                    
                    if !viewModel.todayGoals.isEmpty {
                        VStack(alignment: .leading, spacing: 12) {
                            Text("今日目标")
                                .font(.headline)
                            
                            VStack(spacing: 12) {
                                ForEach(viewModel.todayGoals, id: \.id) { goal in
                                    GoalRow(goal: goal)
                                }
                            }
                        }
                        .padding(.horizontal)
                    }
                }
                .padding(.vertical)
            }
            .navigationTitle("首页")
            .onAppear {
                Task {
                    await viewModel.loadData()
                }
            }
            .refreshable {
                Task {
                    await viewModel.loadData()
                }
            }
        }
    }
}

struct StatCard: View {
    let title: String
    let value: String
    let unit: String
    let icon: String
    let color: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(icon)
                    .font(.title)
                
                Spacer()
            }
            
            HStack(alignment: .firstTextBaseline, spacing: 2) {
                Text(value)
                    .font(.title)
                    .fontWeight(.bold)
                
                Text(unit)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
            
            Text(title)
                .font(.subheadline)
                .foregroundColor(.secondary)
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(color.opacity(0.1))
        .cornerRadius(12)
    }
}

struct GoalProgressItem: View {
    let icon: String
    let title: String
    let current: Double
    let target: Double
    let unit: String
    let completed: Bool
    
    var progress: Double {
        guard target > 0 else { return 0 }
        return min(current / target, 1.0)
    }
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(icon)
                Text(title)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
            
            Text("\(Int(current))/\(Int(target)) \(unit)")
                .font(.caption)
                .foregroundColor(completed ? .green : .primary)
            
            ProgressView(value: progress)
                .progressViewStyle(LinearProgressViewStyle(tint: completed ? .green : .blue))
        }
    }
}

struct GoalRow: View {
    let goal: Goal
    
    var body: some View {
        HStack(spacing: 16) {
            Text(goal.goalType.icon)
                .font(.title)
            
            VStack(alignment: .leading, spacing: 4) {
                Text(goal.goalType.displayName)
                    .font(.headline)
                
                ProgressView(value: goal.progress)
                    .progressViewStyle(LinearProgressViewStyle(tint: goal.isCompleted ? .green : .blue))
                
                Text("\(Int(goal.currentValue))/\(Int(goal.targetValue)) \(goal.goalType.unitDisplayName)")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
            
            Text("\(goal.progressPercentage)%")
                .font(.headline)
                .foregroundColor(goal.isCompleted ? .green : .primary)
        }
        .padding()
        .background(Color(.systemGray6))
        .cornerRadius(12)
    }
}

struct CheckInView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject var homeViewModel: HomeViewModel
    @EnvironmentObject var syncViewModel: SyncViewModel
    
    @State private var water: Double = 0
    @State private var steps: Int = 0
    @State private var sleepHours: Double = 0
    @State private var weight: Double = 0
    @State private var mood: Mood = .normal
    @State private var notes: String = ""
    
    var body: some View {
        NavigationStack {
            Form {
                Section("饮水 (毫升)") {
                    HStack {
                        Slider(value: $water, in: 0...4000, step: 100)
                        Text("\(Int(water))ml")
                            .frame(width: 60)
                    }
                    
                    HStack {
                        QuickAmountButton(title: "500ml", amount: 500, value: $water)
                        QuickAmountButton(title: "1000ml", amount: 1000, value: $water)
                        QuickAmountButton(title: "1500ml", amount: 1500, value: $water)
                        QuickAmountButton(title: "2000ml", amount: 2000, value: $water)
                    }
                }
                
                Section("步数") {
                    HStack {
                        Slider(value: Binding(
                            get: { Double(steps) },
                            set: { steps = Int($0) }
                        ), in: 0...20000, step: 100)
                        Text("\(steps)步")
                            .frame(width: 80)
                    }
                    
                    HStack {
                        QuickStepsButton(title: "3000", steps: 3000, value: $steps)
                        QuickStepsButton(title: "5000", steps: 5000, value: $steps)
                        QuickStepsButton(title: "8000", steps: 8000, value: $steps)
                        QuickStepsButton(title: "10000", steps: 10000, value: $steps)
                    }
                }
                
                Section("睡眠 (小时)") {
                    HStack {
                        Slider(value: $sleepHours, in: 0...12, step: 0.5)
                        Text(String(format: "%.1f小时", sleepHours))
                            .frame(width: 80)
                    }
                }
                
                Section("体重 (公斤)") {
                    HStack {
                        Slider(value: $weight, in: 30...200, step: 0.5)
                        Text(String(format: "%.1fkg", weight))
                            .frame(width: 80)
                    }
                }
                
                Section("心情") {
                    Picker("心情", selection: $mood) {
                        ForEach(Mood.allCases, id: \.self) { mood in
                            HStack {
                                Text(mood.emoji)
                                Text(mood.displayName)
                            }.tag(mood)
                        }
                    }
                    .pickerStyle(.menu)
                }
                
                Section("备注") {
                    TextEditor(text: $notes)
                        .frame(height: 100)
                }
            }
            .navigationTitle("今日打卡")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") {
                        dismiss()
                    }
                }
                
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        Task {
                            let request = CheckInRequest(
                                checkInDate: nil,
                                checkInTime: nil,
                                water: water > 0 ? water : nil,
                                weight: weight > 0 ? weight : nil,
                                steps: steps > 0 ? steps : nil,
                                sleepHours: sleepHours > 0 ? sleepHours : nil,
                                mood: mood,
                                notes: notes.isEmpty ? nil : notes,
                                clientId: UUID().uuidString
                            )
                            
                            let success = await homeViewModel.performCheckIn(request: request)
                            if success {
                                dismiss()
                            }
                        }
                    }
                }
            }
        }
    }
}

struct QuickAmountButton: View {
    let title: String
    let amount: Double
    @Binding var value: Double
    
    var body: some View {
        Button(title) {
            value = amount
        }
        .buttonStyle(.bordered)
        .frame(maxWidth: .infinity)
    }
}

struct QuickStepsButton: View {
    let title: String
    let steps: Int
    @Binding var value: Int
    
    var body: some View {
        Button(title) {
            value = steps
        }
        .buttonStyle(.bordered)
        .frame(maxWidth: .infinity)
    }
}

struct CalendarView: View {
    @EnvironmentObject var viewModel: CalendarViewModel
    
    let columns = Array(repeating: GridItem(.flexible()), count: 7)
    let weekdaySymbols = ["日", "一", "二", "三", "四", "五", "六"]
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    HStack {
                        Button(action: viewModel.moveToPreviousMonth) {
                            Image(systemName: "chevron.left")
                                .font(.title2)
                        }
                        
                        Spacer()
                        
                        Text(viewModel.currentMonthString)
                            .font(.title2)
                            .fontWeight(.semibold)
                        
                        Spacer()
                        
                        Button(action: viewModel.moveToNextMonth) {
                            Image(systemName: "chevron.right")
                                .font(.title2)
                        }
                    }
                    .padding(.horizontal)
                    
                    HStack {
                        ForEach(weekdaySymbols, id: \.self) { symbol in
                            Text(symbol)
                                .font(.caption)
                                .foregroundColor(.secondary)
                                .frame(maxWidth: .infinity)
                        }
                    }
                    .padding(.horizontal)
                    
                    LazyVGrid(columns: columns, spacing: 8) {
                        ForEach(0..<viewModel.firstWeekdayOfMonth, id: \.self) { _ in
                            Color.clear
                                .frame(height: 50)
                        }
                        
                        ForEach(1...viewModel.daysInMonth, id: \.self) { day in
                            CalendarDayView(
                                day: day,
                                status: viewModel.getStatus(forDay: day),
                                isToday: viewModel.isToday(day: day),
                                isSelected: viewModel.isSelected(day: day)
                            )
                            .onTapGesture {
                                viewModel.selectDate(day: day)
                            }
                        }
                    }
                    .padding(.horizontal)
                    
                    if let checkIn = viewModel.selectedDateCheckIn {
                        VStack(alignment: .leading, spacing: 16) {
                            Text("\(viewModel.selectedDate.formatted(date: .long, time: .omitted))")
                                .font(.headline)
                            
                            VStack(spacing: 12) {
                                HStack {
                                    DetailItem(icon: "💧", title: "饮水", value: "\(Int(checkIn.water))ml", completed: checkIn.waterCompleted)
                                    Spacer()
                                    DetailItem(icon: "👣", title: "步数", value: "\(checkIn.steps)步", completed: checkIn.stepsCompleted)
                                }
                                
                                HStack {
                                    DetailItem(icon: "💤", title: "睡眠", value: String(format: "%.1f小时", checkIn.sleepHours), completed: checkIn.sleepCompleted)
                                    
                                    if let weight = checkIn.weight {
                                        Spacer()
                                        DetailItem(icon: "⚖️", title: "体重", value: String(format: "%.1fkg", weight), completed: false)
                                    }
                                }
                                
                                if let mood = checkIn.mood {
                                    HStack {
                                        Text("心情: \(mood.emoji) \(mood.displayName)")
                                            .font(.subheadline)
                                            .foregroundColor(.secondary)
                                    }
                                }
                                
                                if let notes = checkIn.notes, !notes.isEmpty {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text("备注")
                                            .font(.subheadline)
                                            .foregroundColor(.secondary)
                                        Text(notes)
                                            .font(.body)
                                    }
                                }
                            }
                            .padding()
                            .background(Color(.systemGray6))
                            .cornerRadius(12)
                        }
                        .padding(.horizontal)
                    } else {
                        Text("该日期暂无打卡记录")
                            .font(.subheadline)
                            .foregroundColor(.secondary)
                            .padding()
                    }
                    
                    Button("回到今天") {
                        viewModel.goToToday()
                    }
                    .buttonStyle(.bordered)
                }
                .padding(.vertical)
            }
            .navigationTitle("日历")
            .onAppear {
                Task {
                    await viewModel.loadCalendarData()
                    await viewModel.loadCheckInForSelectedDate()
                }
            }
        }
    }
}

struct CalendarDayView: View {
    let day: Int
    let status: CalendarDayStatus?
    let isToday: Bool
    let isSelected: Bool
    
    var body: some View {
        ZStack {
            if isSelected {
                Circle()
                    .fill(Color.blue)
                    .frame(width: 40, height: 40)
            } else if isToday {
                Circle()
                    .strokeBorder(Color.blue, lineWidth: 2)
                    .frame(width: 40, height: 40)
            }
            
            VStack(spacing: 2) {
                Text("\(day)")
                    .font(.callout)
                    .foregroundColor(isSelected ? .white : .primary)
                
                if let status = status, status.hasCheckIn {
                    Circle()
                        .fill(statusColor)
                        .frame(width: 6, height: 6)
                }
            }
        }
        .frame(height: 50)
    }
    
    var statusColor: Color {
        guard let status = status else { return .clear }
        
        switch status.status {
        case "complete":
            return .green
        case "partial":
            return .yellow
        case "incomplete":
            return .red
        default:
            return .gray
        }
    }
}

struct DetailItem: View {
    let icon: String
    let title: String
    let value: String
    let completed: Bool
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
                Text(icon)
                Text(title)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
            
            Text(value)
                .font(.headline)
                .foregroundColor(completed ? .green : .primary)
        }
    }
}

struct ExerciseView: View {
    @EnvironmentObject var viewModel: ExerciseViewModel
    @State private var showAddExercise = false
    
    var body: some View {
        NavigationStack {
            List {
                Section("本周统计") {
                    HStack {
                        StatMiniCard(
                            icon: "⏱️",
                            title: "总时长",
                            value: "\(viewModel.totalDurationThisWeek)分钟"
                        )
                        
                        Spacer()
                        
                        StatMiniCard(
                            icon: "🔥",
                            title: "消耗热量",
                            value: String(format: "%.0f千卡", viewModel.totalCaloriesThisWeek)
                        )
                    }
                }
                
                Section("运动记录") {
                    if viewModel.exercises.isEmpty {
                        Text("暂无运动记录")
                            .foregroundColor(.secondary)
                            .frame(maxWidth: .infinity, alignment: .center)
                    } else {
                        ForEach(viewModel.exercises, id: \.id) { exercise in
                            ExerciseRow(exercise: exercise)
                        }
                    }
                }
            }
            .navigationTitle("运动")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: { showAddExercise = true }) {
                        Image(systemName: "plus")
                    }
                }
            }
            .sheet(isPresented: $showAddExercise) {
                AddExerciseView()
            }
            .onAppear {
                Task {
                    await viewModel.loadExercises()
                    await viewModel.loadStatistics()
                }
            }
            .refreshable {
                Task {
                    await viewModel.loadExercises()
                    await viewModel.loadStatistics()
                }
            }
        }
    }
}

struct StatMiniCard: View {
    let icon: String
    let title: String
    let value: String
    
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
                Text(icon)
                Text(title)
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
            
            Text(value)
                .font(.headline)
        }
    }
}

struct ExerciseRow: View {
    let exercise: ExerciseRecord
    
    var body: some View {
        HStack(spacing: 16) {
            Text(exercise.exerciseType.icon)
                .font(.title)
            
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(exercise.exerciseType.displayName)
                        .font(.headline)
                    
                    Spacer()
                    
                    Text(exercise.exerciseDate)
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
                
                HStack(spacing: 12) {
                    Text("\(exercise.duration)分钟")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                    
                    if let calories = exercise.calories {
                        Text(String(format: "%.0f千卡", calories))
                            .font(.subheadline)
                            .foregroundColor(.secondary)
                    }
                    
                    if let distance = exercise.distance {
                        Text(String(format: "%.1f公里", distance))
                            .font(.subheadline)
                            .foregroundColor(.secondary)
                    }
                }
            }
            
            if !exercise.isSynced {
                Image(systemName: "icloud.and.arrow.up")
                    .foregroundColor(.orange)
            }
        }
    }
}

struct AddExerciseView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject var viewModel: ExerciseViewModel
    
    @State private var exerciseType: ExerciseType = .running
    @State private var duration: Int = 30
    @State private var calories: String = ""
    @State private var distance: String = ""
    @State private var intensity: ExerciseIntensity = .medium
    @State private var notes: String = ""
    
    var body: some View {
        NavigationStack {
            Form {
                Section("运动类型") {
                    Picker("类型", selection: $exerciseType) {
                        ForEach(ExerciseType.allCases, id: \.self) { type in
                            HStack {
                                Text(type.icon)
                                Text(type.displayName)
                            }.tag(type)
                        }
                    }
                    .pickerStyle(.menu)
                }
                
                Section("运动时长 (分钟)") {
                    HStack {
                        Slider(value: Binding(
                            get: { Double(duration) },
                            set: { duration = Int($0) }
                        ), in: 5...180, step: 5)
                        Text("\(duration)分钟")
                            .frame(width: 80)
                    }
                }
                
                Section("消耗热量 (千卡)") {
                    TextField("可选", text: $calories)
                        .keyboardType(.decimalPad)
                }
                
                Section("距离 (公里)") {
                    TextField("可选", text: $distance)
                        .keyboardType(.decimalPad)
                }
                
                Section("运动强度") {
                    Picker("强度", selection: $intensity) {
                        ForEach(ExerciseIntensity.allCases, id: \.self) { intensity in
                            Text(intensity.displayName).tag(intensity)
                        }
                    }
                    .pickerStyle(.segmented)
                }
                
                Section("备注") {
                    TextEditor(text: $notes)
                        .frame(height: 80)
                }
            }
            .navigationTitle("添加运动")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") {
                        dismiss()
                    }
                }
                
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        Task {
                            let success = await viewModel.addExercise(
                                type: exerciseType,
                                duration: duration,
                                calories: Double(calories),
                                distance: Double(distance),
                                intensity: intensity,
                                notes: notes.isEmpty ? nil : notes
                            )
                            if success {
                                dismiss()
                            }
                        }
                    }
                }
            }
        }
    }
}

struct StatisticsView: View {
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    Text("统计数据")
                        .font(.title)
                        .fontWeight(.bold)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal)
                    
                    Text("这里将展示您的健康数据趋势图表，包括：")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                        .padding(.horizontal)
                    
                    VStack(alignment: .leading, spacing: 12) {
                        FeatureRow(icon: "📈", title: "周/月趋势图表", description: "查看体重、步数、饮水量的变化趋势")
                        FeatureRow(icon: "🏆", title: "成就展示", description: "查看已解锁的成就和积分")
                        FeatureRow(icon: "📊", title: "数据对比", description: "不同时间段的数据对比分析")
                        FeatureRow(icon: "💡", title: "健康建议", description: "基于数据分析的个性化建议")
                    }
                    .padding()
                    .background(Color(.systemGray6))
                    .cornerRadius(12)
                    .padding(.horizontal)
                }
                .padding(.vertical)
            }
            .navigationTitle("统计")
        }
    }
}

struct FeatureRow: View {
    let icon: String
    let title: String
    let description: String
    
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Text(icon)
                .font(.title)
            
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.headline)
                
                Text(description)
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
        }
    }
}

struct ProfileView: View {
    @EnvironmentObject var authViewModel: AuthViewModel
    @EnvironmentObject var syncViewModel: SyncViewModel
    @EnvironmentObject var reminderViewModel: ReminderViewModel
    
    var body: some View {
        NavigationStack {
            List {
                if let profile = authViewModel.currentUser {
                    Section {
                        HStack(spacing: 16) {
                            Circle()
                                .fill(Color.blue.opacity(0.2))
                                .frame(width: 60, height: 60)
                                .overlay(
                                    Text(String(profile.nickname?.prefix(1) ?? profile.username.prefix(1)))
                                        .font(.title)
                                        .fontWeight(.bold)
                                        .foregroundColor(.blue)
                                )
                            
                            VStack(alignment: .leading, spacing: 4) {
                                Text(profile.nickname ?? profile.username)
                                    .font(.headline)
                                
                                Text(profile.email)
                                    .font(.subheadline)
                                    .foregroundColor(.secondary)
                            }
                        }
                    }
                    
                    Section("同步状态") {
                        HStack {
                            Image(systemName: syncViewModel.isOnline ? "wifi" : "wifi.slash")
                                .foregroundColor(syncViewModel.isOnline ? .green : .orange)
                            Text("网络状态")
                            Spacer()
                            Text(syncViewModel.isOnline ? "已连接" : "离线")
                                .foregroundColor(.secondary)
                        }
                        
                        HStack {
                            Image(systemName: "icloud")
                            Text("待同步项目")
                            Spacer()
                            Text("\(syncViewModel.pendingItemsCount)")
                                .foregroundColor(.secondary)
                        }
                        
                        HStack {
                            Image(systemName: "clock")
                            Text("上次同步")
                            Spacer()
                            Text(syncViewModel.lastSyncTimeDisplay)
                                .font(.caption)
                                .foregroundColor(.secondary)
                        }
                        
                        if syncViewModel.pendingItemsCount > 0 {
                            Button("立即同步") {
                                Task {
                                    await syncViewModel.performSync()
                                }
                            }
                        }
                    }
                    
                    Section("设置") {
                        NavigationLink(destination: RemindersSettingsView()) {
                            HStack {
                                Image(systemName: "bell.fill")
                                    .foregroundColor(.orange)
                                Text("提醒设置")
                            }
                        }
                        
                        NavigationLink(destination: GoalsSettingsView()) {
                            HStack {
                                Image(systemName: "target")
                                    .foregroundColor(.blue)
                                Text("目标设置")
                            }
                        }
                        
                        NavigationLink(destination: DataExportView()) {
                            HStack {
                                Image(systemName: "square.and.arrow.up")
                                    .foregroundColor(.green)
                                Text("数据导出")
                            }
                        }
                    }
                    
                    Section {
                        Button("退出登录", role: .destructive) {
                            authViewModel.logout()
                        }
                    }
                }
            }
            .navigationTitle("我的")
            .onAppear {
                Task {
                    await reminderViewModel.loadReminders()
                }
            }
        }
    }
}

struct RemindersSettingsView: View {
    @EnvironmentObject var viewModel: ReminderViewModel
    @State private var showAddReminder = false
    
    var body: some View {
        List {
            Section("通知权限") {
                HStack {
                    Text("通知权限")
                    Spacer()
                    if viewModel.notificationPermissionGranted {
                        Text("已开启")
                            .foregroundColor(.green)
                    } else {
                        Button("去开启") {
                            Task {
                                await viewModel.requestNotificationPermission()
                            }
                        }
                    }
                }
            }
            
            Section("我的提醒") {
                if viewModel.reminders.isEmpty {
                    Text("暂无提醒")
                        .foregroundColor(.secondary)
                        .frame(maxWidth: .infinity, alignment: .center)
                } else {
                    ForEach(viewModel.reminders, id: \.id) { reminder in
                        ReminderRow(reminder: reminder)
                    }
                }
            }
        }
        .navigationTitle("提醒设置")
        .toolbar {
            ToolbarItem(placement: .navigationBarTrailing) {
                Button(action: { showAddReminder = true }) {
                    Image(systemName: "plus")
                }
            }
        }
        .sheet(isPresented: $showAddReminder) {
            AddReminderView()
        }
    }
}

struct ReminderRow: View {
    @EnvironmentObject var viewModel: ReminderViewModel
    let reminder: Reminder
    
    var body: some View {
        HStack {
            Text(reminder.reminderType.icon)
                .font(.title)
            
            VStack(alignment: .leading, spacing: 4) {
                Text(reminder.title)
                    .font(.headline)
                
                HStack(spacing: 8) {
                    Text(reminder.time)
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                    
                    Text(reminder.daysDisplay)
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            }
            
            Spacer()
            
            Toggle("", isOn: Binding(
                get: { reminder.isEnabled },
                set: { _ in
                    Task {
                        await viewModel.toggleReminder(reminder)
                    }
                }
            ))
        }
    }
}

struct AddReminderView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject var viewModel: ReminderViewModel
    
    @State private var reminderType: ReminderType = .checkin
    @State private var title = ""
    @State private var message = ""
    @State private var selectedTime = Date()
    @State private var selectedDays: Set<Int> = [1, 2, 3, 4, 5, 6, 7]
    
    private let dayOptions = ["一", "二", "三", "四", "五", "六", "日"]
    
    var body: some View {
        NavigationStack {
            Form {
                Section("提醒类型") {
                    Picker("类型", selection: $reminderType) {
                        ForEach(ReminderType.allCases, id: \.self) { type in
                            HStack {
                                Text(type.icon)
                                Text(type.displayName)
                            }.tag(type)
                        }
                    }
                    .pickerStyle(.menu)
                    .onChange(of: reminderType) { newValue in
                        title = newValue.defaultTitle
                    }
                }
                
                Section("提醒内容") {
                    TextField("标题", text: $title)
                    TextField("消息（可选）", text: $message)
                }
                
                Section("提醒时间") {
                    DatePicker("时间", selection: $selectedTime, displayedComponents: .hourAndMinute)
                }
                
                Section("重复") {
                    HStack {
                        ForEach(1...7, id: \.self) { day in
                            Button(action: {
                                if selectedDays.contains(day) {
                                    selectedDays.remove(day)
                                } else {
                                    selectedDays.insert(day)
                                }
                            }) {
                                Text(dayOptions[day - 1])
                                    .frame(width: 32, height: 32)
                                    .foregroundColor(selectedDays.contains(day) ? .white : .primary)
                                    .background(
                                        Circle()
                                            .fill(selectedDays.contains(day) ? Color.blue : Color.clear)
                                    )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .frame(maxWidth: .infinity)
                }
            }
            .navigationTitle("添加提醒")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                title = reminderType.defaultTitle
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") {
                        dismiss()
                    }
                }
                
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        Task {
                            let formatter = DateFormatter()
                            formatter.dateFormat = "HH:mm"
                            let timeString = formatter.string(from: selectedTime)
                            
                            let success = await viewModel.createReminder(
                                type: reminderType,
                                title: title,
                                message: message.isEmpty ? nil : message,
                                time: timeString,
                                days: selectedDays.sorted()
                            )
                            if success {
                                dismiss()
                            }
                        }
                    }
                }
            }
        }
    }
}

struct GoalsSettingsView: View {
    @EnvironmentObject var viewModel: GoalViewModel
    
    var body: some View {
        List {
            Section("每日目标") {
                if viewModel.dailyGoals.isEmpty {
                    Text("暂无目标设置")
                        .foregroundColor(.secondary)
                        .frame(maxWidth: .infinity, alignment: .center)
                } else {
                    ForEach(viewModel.dailyGoals, id: \.id) { goal in
                        GoalSettingRow(goal: goal)
                    }
                }
            }
        }
        .navigationTitle("目标设置")
        .onAppear {
            Task {
                await viewModel.loadGoals()
            }
        }
    }
}

struct GoalSettingRow: View {
    @EnvironmentObject var viewModel: GoalViewModel
    let goal: Goal
    @State private var showEditSheet = false
    
    var body: some View {
        HStack {
            Text(goal.goalType.icon)
                .font(.title)
            
            VStack(alignment: .leading, spacing: 4) {
                Text(goal.goalType.displayName)
                    .font(.headline)
                
                Text("目标: \(Int(goal.targetValue)) \(goal.goalType.unitDisplayName)")
                    .font(.subheadline)
                    .foregroundColor(.secondary)
            }
            
            Spacer()
            
            Toggle("", isOn: Binding(
                get: { goal.isActive },
                set: { newValue in
                    Task {
                        _ = await viewModel.updateGoal(goal, targetValue: nil, isActive: newValue)
                    }
                }
            ))
        }
        .contentShape(Rectangle())
        .onTapGesture {
            showEditSheet = true
        }
        .sheet(isPresented: $showEditSheet) {
            EditGoalView(goal: goal)
        }
    }
}

struct EditGoalView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject var viewModel: GoalViewModel
    
    let goal: Goal
    @State private var targetValue: Double
    
    init(goal: Goal) {
        self.goal = goal
        _targetValue = State(initialValue: goal.targetValue)
    }
    
    var body: some View {
        NavigationStack {
            Form {
                Section("目标设置") {
                    HStack {
                        Text(goal.goalType.displayName)
                        Spacer()
                        Text(goal.goalType.icon)
                    }
                    
                    HStack {
                        Slider(
                            value: $targetValue,
                            in: goalTypeRange,
                            step: goalTypeStep
                        )
                        Text("\(Int(targetValue)) \(goal.goalType.unitDisplayName)")
                            .frame(width: 100)
                    }
                }
            }
            .navigationTitle("编辑目标")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") {
                        dismiss()
                    }
                }
                
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        Task {
                            _ = await viewModel.updateGoal(goal, targetValue: targetValue, isActive: nil)
                            dismiss()
                        }
                    }
                }
            }
        }
    }
    
    var goalTypeRange: ClosedRange<Double> {
        switch goal.goalType {
        case .water: return 500...5000
        case .steps: return 1000...30000
        case .sleep: return 4...12
        case .exercise: return 10...120
        case .weight: return 40...150
        }
    }
    
    var goalTypeStep: Double {
        switch goal.goalType {
        case .water: return 100
        case .steps: return 500
        case .sleep: return 0.5
        case .exercise: return 5
        case .weight: return 0.5
        }
    }
}

struct DataExportView: View {
    @EnvironmentObject var localDataManager: LocalDataManager
    @State private var isExporting = false
    @State private var exportMessage = ""
    @State private var showShareSheet = false
    @State private var exportedFileURL: URL?
    
    var body: some View {
        List {
            Section("数据导出") {
                Text("导出您的所有健康数据为 JSON 格式，方便备份和迁移。")
                    .font(.subheadline)
                    .foregroundColor(.secondary)
                
                Button(action: exportData) {
                    HStack {
                        Image(systemName: "square.and.arrow.up")
                        Text("导出所有数据")
                    }
                }
                .disabled(isExporting)
                
                if isExporting {
                    HStack {
                        ProgressView()
                        Text("正在导出...")
                            .foregroundColor(.secondary)
                    }
                }
                
                if !exportMessage.isEmpty {
                    Text(exportMessage)
                        .foregroundColor(exportMessage.contains("成功") ? .green : .red)
                }
            }
            
            Section("数据统计") {
                HStack {
                    Text("打卡记录")
                    Spacer()
                    Text("\(localDataManager.checkInRecords.count)条")
                        .foregroundColor(.secondary)
                }
                
                HStack {
                    Text("运动记录")
                    Spacer()
                    Text("\(localDataManager.exerciseRecords.count)条")
                        .foregroundColor(.secondary)
                }
                
                HStack {
                    Text("目标设置")
                    Spacer()
                    Text("\(localDataManager.goals.count)个")
                        .foregroundColor(.secondary)
                }
            }
        }
        .navigationTitle("数据导出")
        .sheet(isPresented: $showShareSheet) {
            if let url = exportedFileURL {
                ShareSheet(activityItems: [url])
            }
        }
    }
    
    private func exportData() {
        isExporting = true
        exportMessage = ""
        
        let exportData = ExportData(
            exportDate: Date(),
            userProfile: localDataManager.userProfile,
            checkInRecords: localDataManager.checkInRecords,
            exerciseRecords: localDataManager.exerciseRecords,
            goals: localDataManager.goals,
            reminders: localDataManager.reminders
        )
        
        do {
            let data = try JSONEncoder().encode(exportData)
            
            let formatter = DateFormatter()
            formatter.dateFormat = "yyyyMMdd_HHmmss"
            let filename = "health_data_\(formatter.string(from: Date())).json"
            
            let tempDir = FileManager.default.temporaryDirectory
            let fileURL = tempDir.appendingPathComponent(filename)
            
            try data.write(to: fileURL)
            
            exportedFileURL = fileURL
            exportMessage = "导出成功！共 \(localDataManager.checkInRecords.count + localDataManager.exerciseRecords.count) 条记录"
            showShareSheet = true
        } catch {
            exportMessage = "导出失败: \(error.localizedDescription)"
        }
        
        isExporting = false
    }
}

struct ExportData: Codable {
    let exportDate: Date
    let userProfile: UserProfile?
    let checkInRecords: [CheckInRecord]
    let exerciseRecords: [ExerciseRecord]
    let goals: [Goal]
    let reminders: [Reminder]
}

struct ShareSheet: UIViewControllerRepresentable {
    var activityItems: [Any]
    
    func makeUIViewController(context: Context) -> UIActivityViewController {
        let controller = UIActivityViewController(activityItems: activityItems, applicationActivities: nil)
        return controller
    }
    
    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
