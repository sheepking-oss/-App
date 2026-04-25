import Foundation
import Combine

class AuthViewModel: ObservableObject {
    @Published var isLoggedIn = false
    @Published var currentUser: UserProfile?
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
        
        checkExistingSession()
    }
    
    private func checkExistingSession() {
        if UserDefaults.standard.string(forKey: "authToken") != nil {
            isLoggedIn = true
            currentUser = localDataManager.userProfile
        }
    }
    
    func login(username: String?, email: String?, password: String) async {
        isLoading = true
        errorMessage = nil
        
        do {
            let request = LoginRequest(username: username, email: email, password: password)
            let response: AuthResponse = try await apiClient.request(.login(), body: request)
            
            if response.success, let data = response.data {
                apiClient.setAuthToken(data.token)
                try? localDataManager.saveUserProfile(data.user)
                currentUser = data.user
                isLoggedIn = true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
        }
        
        isLoading = false
    }
    
    func register(username: String, email: String, password: String, nickname: String?) async {
        isLoading = true
        errorMessage = nil
        
        do {
            let request = RegisterRequest(
                username: username,
                email: email,
                password: password,
                nickname: nickname
            )
            let response: AuthResponse = try await apiClient.request(.register(), body: request)
            
            if response.success, let data = response.data {
                apiClient.setAuthToken(data.token)
                try? localDataManager.saveUserProfile(data.user)
                currentUser = data.user
                isLoggedIn = true
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
        }
        
        isLoading = false
    }
    
    func logout() {
        apiClient.clearAuthToken()
        UserDefaults.standard.removeObject(forKey: "authToken")
        try? localDataManager.clearAllData()
        currentUser = nil
        isLoggedIn = false
    }
    
    func updateProfile(nickname: String?, email: String?) async {
        isLoading = true
        errorMessage = nil
        
        var updateData: [String: Any] = [:]
        if let nickname = nickname { updateData["nickname"] = nickname }
        if let email = email { updateData["email"] = email }
        
        do {
            let response: APIResponse<UserProfile> = try await apiClient.request(
                .updateProfile(),
                body: updateData
            )
            
            if response.success, let profile = response.data {
                try? localDataManager.saveUserProfile(profile)
                currentUser = profile
            } else {
                errorMessage = response.message
            }
        } catch {
            errorMessage = error.localizedDescription
        }
        
        isLoading = false
    }
}
