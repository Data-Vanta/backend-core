const UserRepository = require('./user.repository');

class UserService {
    constructor() {
        // Use the exported instance of the repository directly
        this.userRepository = UserRepository;
    }

    /**
     * Retrieves all users.
     * @returns {Array<object>} A list of all user objects.
     */
    async getAllUsers() {
        return await this.userRepository.findAll();
    }

    /**
     * Retrieves a single user by their ID.
     * @param {string} id - The ID of the user to retrieve.
     * @returns {object} The user object.
     */
    async getUserById(id) {
        const user = await this.userRepository.findById(id);
        if (!user) {
            // Throw a specific error if the user is not found
            throw { statusCode: 404, message: "User not found" };
        }
        return user;
    }

    /**
     * Updates a user's information.
     * @param {string} id - The ID of the user to update.
     * @param {object} updateData - The data to update.
     * @returns {object} The updated user object.
     */
    async updateUser(id, updateData) {
        // Business logic: Check if the email is already in use by another user
        if (updateData.email) {
            const existingUser = await this.userRepository.findByEmail(updateData.email);
            if (existingUser && existingUser.id !== id) {
                 throw { statusCode: 409, message: "Email is already in use by another account" };
            }
        }
        
        await this.userRepository.updateById(id, updateData);
        // Return the updated user data to confirm the change
        return await this.userRepository.findById(id);
    }

    /**
     * Deletes a user.
     * @param {string} id - The ID of the user to delete.
     */
    async deleteUser(id) {
        const user = await this.userRepository.findById(id);
        if (!user) {
            throw { statusCode: 404, message: "User not found" };
        }
        await this.userRepository.deleteById(id);
    }

    /**
     * Follow a user and create notification
     * @param {string} followerId - ID of the user following
     * @param {string} followeeId - ID of the user being followed
     * @returns {object} The follow relationship
     */
    async followUser(followerId, followeeId) {
        // Create the follow relationship
        const follow = await this.userRepository.follow(followerId, followeeId);

        // Get follower and followee info
        const follower = await this.userRepository.findById(followerId);
        const followee = await this.userRepository.findById(followeeId);

        // Create notification for the followee
        const NotificationService = require('../notification/notification.service');
        const notificationService = new NotificationService();

        await notificationService.createNotification(
            followeeId,  // user_id (who receives the notification)
            'new_follower',  // type
            {
                follower_id: followerId,
                follower_name: follower.name,
                follower_email: follower.email,
                profile_url: `/users/${followerId}`
            },  // data
            {
                email: 'pending',
                push: 'pending',
                in_app: 'delivered'
            }  // delivery_meta
        );

        return follow;
    }

    /**
     * Unfollow a user
     * @param {string} followerId - ID of the user unfollowing
     * @param {string} followeeId - ID of the user being unfollowed
     */
    async unfollowUser(followerId, followeeId) {
        return await this.userRepository.unfollow(followerId, followeeId);
    }

    /**
     * Get followers of a user with pagination
     * @param {string} userId - The user ID
     * @param {number} page - Page number
     * @param {number} limit - Items per page
     */
    async getFollowers(userId, page = 1, limit = 20) {
        // Verify user exists
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw { statusCode: 404, message: "User not found" };
        }

        const offset = (page - 1) * limit;
        const result = await this.userRepository.getFollowers(userId, limit, offset);
        
        return {
            followers: result.rows,
            pagination: {
                total: result.count,
                page,
                limit,
                pages: Math.ceil(result.count / limit)
            }
        };
    }

    /**
     * Get users that a user is following with pagination
     * @param {string} userId - The user ID
     * @param {number} page - Page number
     * @param {number} limit - Items per page
     */
    async getFollowing(userId, page = 1, limit = 20) {
        // Verify user exists
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw { statusCode: 404, message: "User not found" };
        }

        const offset = (page - 1) * limit;
        const result = await this.userRepository.getFollowing(userId, limit, offset);
        
        return {
            following: result.rows,
            pagination: {
                total: result.count,
                page,
                limit,
                pages: Math.ceil(result.count / limit)
            }
        };
    }

    /**
     * Check if one user is following another
     * @param {string} followerId - The potential follower
     * @param {string} followeeId - The potential followee
     * @returns {boolean} Whether follower is following followee
     */
    async isFollowing(followerId, followeeId) {
        return await this.userRepository.isFollowing(followerId, followeeId);
    }
}

module.exports = UserService;