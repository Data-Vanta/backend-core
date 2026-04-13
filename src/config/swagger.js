const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'User Auth Backend API Documentation',
      version: '1.0.0',
      description: 'Complete API documentation for the user authentication and management system',
      contact: {
        name: 'Backend Team',
        url: 'https://github.com/orgs/Data-Vanta',
      },
    },
    servers: [
      {
        url: 'http://localhost:3001/api/v1',
        description: 'Development server',
      },
      {
        url: 'http://127.0.0.1:3001/api/v1',
        description: 'Local server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
            data: { type: 'array', items: {} },
            statusCode: { type: 'integer' },
          },
        },
        Success: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string' },
            data: { type: 'object' },
            statusCode: { type: 'integer' },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['Admin', 'User'] },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Profile: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            userId: { type: 'string', format: 'uuid' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            profilePicture: { type: 'string' },
            bio: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  },
  apis: [
    './src/api/auth/auth.route.js',
    './src/api/user/user.route.js',
    './src/api/profile/profile.route.js',
    './src/api/team/team.route.js',
    './src/api/role/role.route.js',
    './src/api/permission/permission.route.js',
    './src/api/file/file.route.js',
    './src/api/process/process.route.js',
    './src/api/chat/chat.route.js',
    './src/api/notification/notification.route.js',
    './src/api/connectors/connectors.route.js',
    './src/api/dashboard/dashboard.route.js',
  ],
};

const specs = swaggerJsdoc(options);

module.exports = specs;
