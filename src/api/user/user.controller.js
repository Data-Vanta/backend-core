const asyncFun = require('../../middlewares/async.handler');
const UserService = require('./user.service');
const { success } = require('../../utils/ApiResponse');

// Create a single instance of the service for the controller to use
const userService = new UserService();

class UserController {
    /**
     * Gets all users by calling the user service.
     */
    getAllUsers = asyncFun(async (req, res) => {
        const users = await userService.getAllUsers();
        return success(res, "Users fetched successfully", users);
    });

    /**
     * Gets a single user by ID.
     */
    getUserById = asyncFun(async (req, res) => {
        const user = await userService.getUserById(req.params.id);
        return success(res, "User found", user);
    });

    /**
     * Updates a user.
     */
    updateUser = asyncFun(async (req, res) => {
        const updatedUser = await userService.updateUser(req.params.id, req.body);
        return success(res, "User updated successfully", updatedUser);
    });

    /**
     * Deletes a user.
     */
    deleteUser = asyncFun(async (req, res) => {
        await userService.deleteUser(req.params.id);
        // A 204 No Content response is standard for a successful deletion
        return success(res, "User deleted successfully", null, 204);
    });

    /**
     * Follow a user
     * POST /api/v1/users/:followeeId/follow
     */
    followUser = asyncFun(async (req, res) => {
        const followerId = req.user.id;
        const followeeId = req.params.followeeId;

        const result = await userService.followUser(followerId, followeeId);
        
        return success(res, "User followed successfully", result, 201);
    });

    /**
     * Unfollow a user
     * DELETE /api/v1/users/:followeeId/follow
     */
    unfollowUser = asyncFun(async (req, res) => {
        const followerId = req.user.id;
        const followeeId = req.params.followeeId;

        await userService.unfollowUser(followerId, followeeId);
        
        return success(res, "User unfollowed successfully", null, 204);
    });

    /**
     * Get followers for a user
     * GET /api/v1/users/:userId/followers?page=1&limit=20
     */
    getFollowers = asyncFun(async (req, res) => {
        const userId = req.params.userId;
        const { page = 1, limit = 20 } = req.query;

        const result = await userService.getFollowers(userId, parseInt(page), parseInt(limit));
        
        return success(res, "Followers fetched successfully", result);
    });

    /**
     * Get users that a user is following
     * GET /api/v1/users/:userId/following?page=1&limit=20
     */
    getFollowing = asyncFun(async (req, res) => {
        const userId = req.params.userId;
        const { page = 1, limit = 20 } = req.query;

        const result = await userService.getFollowing(userId, parseInt(page), parseInt(limit));
        
        return success(res, "Following fetched successfully", result);
    });

    /**
     * Check if one user is following another
     * GET /api/v1/users/:followerId/is-following/:followeeId
     */
    isFollowing = asyncFun(async (req, res) => {
        const followerId = req.params.followerId;
        const followeeId = req.params.followeeId;

        const isFollowingResult = await userService.isFollowing(followerId, followeeId);
        
        return success(res, "Check completed", { isFollowing: isFollowingResult });
    });
}

module.exports = new UserController();