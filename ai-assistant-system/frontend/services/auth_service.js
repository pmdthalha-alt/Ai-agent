class AuthService {
  constructor(apiService) {
    this.apiService = apiService;
    this.currentUser = null;
  }

  async login(email, password) {
    try {
      const response = await this.apiService.post("/auth/login", { email, password });
      if (response.success) {
        this.currentUser = response.user;
        localStorage.setItem("auth_token", response.token);
        return response;
      }
      throw new Error(response.error);
    } catch (error) {
      console.error("Login error:", error);
      throw error;
    }
  }

  async register(userData) {
    try {
      const response = await this.apiService.post("/auth/register", userData);
      if (response.success) {
        this.currentUser = response.user;
        localStorage.setItem("auth_token", response.token);
        return response;
      }
      throw new Error(response.error);
    } catch (error) {
      console.error("Register error:", error);
      throw error;
    }
  }

  logout() {
    this.currentUser = null;
    localStorage.removeItem("auth_token");
  }

  isLoggedIn() {
    return !!localStorage.getItem("auth_token");
  }

  getCurrentUser() {
    return this.currentUser;
  }
}

module.exports = AuthService;
