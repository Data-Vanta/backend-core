const ProfileRepository = require('./profile.repository');
const UserRepository = require('../user/user.repository');
const bcryptUtil = require('../../utils/bcrypt');
const fs = require('fs');
const path = require('path');

class ProfileService {
    ensureProfileAccess(targetUserId, actorUserId, actorRole) {
      if (actorRole === 'Admin' || actorUserId === targetUserId) {
        return;
      }

      throw { statusCode: 403, message: 'Access denied. You can only access your own profile.' };
    }

  constructor() {
    this.profileRepository = ProfileRepository;
    this.userRepository = UserRepository;
  }

  async createProfile(userId, profileData) {
    // Check if user exists
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw { statusCode: 404, message: "User not found" };
    }

    // Check if profile already exists
    const existingProfile = await this.profileRepository.findByUserId(userId);
    if (existingProfile) {
      throw { statusCode: 409, message: "Profile already exists for this user" };
    }

    // Create profile
    const profile = await this.profileRepository.create({
      userId,
      ...profileData
    });

    return await this.profileRepository.findByUserId(userId);
  }

  async getProfile(userId) {
    const profile = await this.profileRepository.findByUserId(userId);
    if (!profile) {
      throw { statusCode: 404, message: "Profile not found" };
    }
    return profile;
  }

  async getProfileById(userId, actorUserId, actorRole) {
    this.ensureProfileAccess(userId, actorUserId, actorRole);
    const profile = await this.profileRepository.findById(userId);
    if (!profile) {
      throw { statusCode: 404, message: "Profile not found" };
    }
    return profile;
  }

  async updateProfileById(userId, updateData, actorUserId, actorRole) {
    this.ensureProfileAccess(userId, actorUserId, actorRole);
    const result = await this.profileRepository.updateByProifleId(userId, updateData);
    //console.log(updated)
    if (!result.count) {
      throw { statusCode: 404, message: "Error in updating" };
    }

    return await this.profileRepository.findById(result.profileId);
  }

  async deleteProfileById(userId, actorUserId, actorRole) {
    this.ensureProfileAccess(userId, actorUserId, actorRole);
    const deleted = await this.profileRepository.deleteByProfileId(userId);
    if (!deleted) {
      throw { statusCode: 404, message: "Profile not found" };
    }
    return { message: "Profile deleted successfully" };
  }

  async changePassword(userId, passwords, email) {
    const { currentPassword, newPassword } = passwords;
        
    // Get user with password for verification
    const user = await this.userRepository.findByEmailWithPassword(email);
    if (!user) {
        throw { statusCode: 404, message: "User not found" };
    }

    // Verify current password
    const isCurrentPasswordValid = await bcryptUtil.comparePassword(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
        throw { statusCode: 401, message: "Current password is incorrect" };
    }

    // Hash new password and update
    const hashedNewPassword = await bcryptUtil.hashPassword(newPassword);
    await this.userRepository.updatePassword(userId, hashedNewPassword);

    return { message: "Password changed successfully" };
  }

  async changeProfilePicture(userId, filename, actorUserId, actorRole) {
    this.ensureProfileAccess(userId, actorUserId, actorRole);

    // Construct the file URL (adjust based on your server setup)
    const baseUrl = process.env.URL
    const profilePictureUrl = `${baseUrl}/uploads/profile-pictures/${filename}`;

    const result = await this.profileRepository.updateByProifleId(userId, {
      profilePicture: profilePictureUrl
    });
        
    if (!result.count) {
      // Delete the uploaded file if profile update fails
      const filePath = path.join(__dirname, `../../uploads/profile-pictures/${filename}`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      throw { statusCode: 404, message: "Profile not found" };
    }

    return await this.profileRepository.findByUserId(userId);
  }
}

module.exports = new ProfileService();