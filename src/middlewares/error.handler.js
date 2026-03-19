const { ZodError } = require('zod');
const response = require('../utils/ApiResponse');

module.exports = (err, req, res, next) => {
    // ZodError thrown from service-level validation → 400
    if (err instanceof ZodError) {
        const message = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
        console.error(`[error] 400 ZodError: ${message}`);
        return response.fail(res, message, [], 400);
    }

    const statusCode = Number(err && err.statusCode) || 500;
    const message = err && err.message ? err.message : 'Internal server error.';

    // Intentionally avoid dumping full error object to prevent secret leakage.
    console.error(`[error] ${statusCode} ${message}`);

    if (statusCode >= 500) {
        return response.error(res, 'Internal server error.', 500);
    }

    return response.fail(res, message, [], statusCode);
};
