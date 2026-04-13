const path = require('path');
const Module = require('module');
const express = require('express');

const ROOT = process.cwd();

function abs(relPath) {
  return path.resolve(ROOT, relPath);
}

function installModuleMock(moduleAbsPath, exportsValue, previousCache) {
  previousCache[moduleAbsPath] = require.cache[moduleAbsPath] || null;
  const mod = new Module(moduleAbsPath);
  mod.filename = moduleAbsPath;
  mod.loaded = true;
  mod.exports = exportsValue;
  require.cache[moduleAbsPath] = mod;
}

function restoreModuleCache(previousCache) {
  for (const [modulePath, prev] of Object.entries(previousCache)) {
    if (prev) {
      require.cache[modulePath] = prev;
    } else {
      delete require.cache[modulePath];
    }
  }
}

function createConnectorsTestApp(serviceMock, options = {}) {
  const previousCache = {};
  const token = options.token || 'test-token';
  const user = options.user || { id: '00000000-0000-0000-0000-000000000001', isVerified: true };

  const authModulePath = abs('src/middlewares/auth.middleware.js');
  const serviceModulePath = abs('src/api/connectors/connectors.service.js');
  const controllerModulePath = abs('src/api/connectors/connectors.controller.js');
  const routeModulePath = abs('src/api/connectors/connectors.route.js');
  const errorHandlerPath = abs('src/middlewares/error.handler.js');

  const authMock = {
    validateAuth: (req, res, next) => {
      const authHeader = req.headers.authorization || '';
      const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (!bearer || bearer !== token) {
        return res.status(401).json({ status: 'fail', message: 'Invalid or expired token.' });
      }
      req.user = user;
      return next();
    },
    restrictTo: () => (req, res, next) => next(),
  };

  installModuleMock(authModulePath, authMock, previousCache);
  installModuleMock(serviceModulePath, serviceMock, previousCache);

  previousCache[controllerModulePath] = require.cache[controllerModulePath] || null;
  previousCache[routeModulePath] = require.cache[routeModulePath] || null;
  delete require.cache[controllerModulePath];
  delete require.cache[routeModulePath];

  const router = require(routeModulePath);
  const errorHandler = require(errorHandlerPath);

  const app = express();
  app.use(express.json());
  app.use('/api/v1/connectors', router);
  app.use(errorHandler);

  return {
    app,
    token,
    restore: () => restoreModuleCache(previousCache),
  };
}

module.exports = {
  createConnectorsTestApp,
};
