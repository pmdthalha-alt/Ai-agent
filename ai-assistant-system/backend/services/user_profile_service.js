const logger = require("../utils/logger");

class UserProfileService {
  constructor() {
    this.profiles = new Map();
  }

  async createProfile(userId, profileData) {
    const profile = {
      userId,
      name: profileData.name || "",
      email: profileData.email || "",
      avatar: profileData.avatar || "",
      bio: profileData.bio || "",
      preferences: profileData.preferences || {},
      createdAt: new Date(),
      updatedAt: new Date(),
      verified: false,
      lastLogin: null,
      loginCount: 0,
    };
    this.profiles.set(userId, profile);
    logger.info(`Profile created for user: ${userId}`);
    return profile;
  }

  async getProfile(userId) {
    return this.profiles.get(userId);
  }

  async updateProfile(userId, updates) {
    const profile = this.profiles.get(userId);
    if (!profile) throw new Error("Profile not found");
    Object.assign(profile, updates, { updatedAt: new Date() });
    return profile;
  }

  async deleteProfile(userId) {
    return this.profiles.delete(userId);
  }

  async updatePreferences(userId, preferences) {
    const profile = this.profiles.get(userId);
    if (!profile) throw new Error("Profile not found");
    profile.preferences = { ...profile.preferences, ...preferences };
    profile.updatedAt = new Date();
    return profile;
  }

  async recordLogin(userId) {
    const profile = this.profiles.get(userId);
    if (!profile) throw new Error("Profile not found");
    profile.lastLogin = new Date();
    profile.loginCount = (profile.loginCount || 0) + 1;
    return profile;
  }

  async getPublicProfile(userId) {
    const profile = this.profiles.get(userId);
    if (!profile) return null;
    return { name: profile.name, avatar: profile.avatar, bio: profile.bio };
  }
}

module.exports = UserProfileService;
