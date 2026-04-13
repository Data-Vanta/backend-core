const asyncFun = require('../../middlewares/async.handler');
const response = require('../../utils/ApiResponse');
const connectorsService = require('./connectors.service');

class ConnectorsController {
  create = asyncFun(async (req, res) => {
    const connector = await connectorsService.createConnector(req.body, req.user.id);
    return response.success(res, 'Connector created', connector, 201);
  });

  list = asyncFun(async (req, res) => {
    const connectors = await connectorsService.listConnectors(req.user.id);
    return response.success(res, 'Connectors retrieved', connectors);
  });

  getById = asyncFun(async (req, res) => {
    const connector = await connectorsService.getConnectorById(req.params.id, req.user.id);
    return response.success(res, 'Connector retrieved', connector);
  });

  update = asyncFun(async (req, res) => {
    const connector = await connectorsService.updateConnector(req.params.id, req.body, req.user.id);
    return response.success(res, 'Connector updated', connector);
  });

  remove = asyncFun(async (req, res) => {
    await connectorsService.deleteConnector(req.params.id, req.user.id);
    return res.status(204).send();
  });

  schema = asyncFun(async (req, res) => {
    const schema = await connectorsService.getSchema(req.params.id, req.user.id);
    return response.success(res, 'Schema retrieved', schema);
  });

  query = asyncFun(async (req, res) => {
    const result = await connectorsService.executeQuery(req.params.id, req.body, req.user.id);
    return response.success(res, 'Query executed', result);
  });

  grantTeamAccess = asyncFun(async (req, res) => {
    const result = await connectorsService.grantTeamAccess(req.params.id, req.body.team_id, req.user.id);
    return response.success(res, 'Team access granted', result, 201);
  });

  revokeTeamAccess = asyncFun(async (req, res) => {
    const result = await connectorsService.revokeTeamAccess(req.params.id, Number(req.params.teamId), req.user.id);
    return response.success(res, 'Team access revoked', result);
  });
}

module.exports = new ConnectorsController();
