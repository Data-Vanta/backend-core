const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { fail } = require('../utils/ApiResponse');

const ALLOWED_PROFILE_PICTURE_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp'
]);

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads/profile-pictures');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname || '').toLowerCase();
        const safeExtension = extension && /^[.][a-z0-9]+$/.test(extension) ? extension : '.bin';
        const filename = `${req.user.id}-${Date.now()}${safeExtension}`;
        cb(null, filename);
    }
});

// Configure multer
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: (req, file, cb) => {
        if (ALLOWED_PROFILE_PICTURE_TYPES.has(file.mimetype)) {
            return cb(null, true);
        }
        return cb(new Error('Invalid file type. Only JPEG, PNG, and WEBP images are allowed.'));
    }
});

// Middleware for single file upload
const uploadProfilePicture = upload.single('profilePicture');

// Error handling middleware
const handleUploadError = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return fail(res, "File too large. Maximum size is 5MB")
        }
        return fail(res, err.message, [], 400)
    } else if (err) {
        return fail(res, err.message, [], 400)
    }
    next();
};

module.exports = {
    uploadProfilePicture,
    handleUploadError
};