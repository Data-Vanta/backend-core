const Role = require("./role.model");
const Permission = require("../permission/permission.model");

class RoleRepository {
  async create(roleData) {
    return await Role.create(roleData);
  }

  async findAll(limit = 100, offset = 0) {
    return await Role.findAll({
      include: [{
        model: Permission,
        through: { attributes: [] }
      }],
      limit,
      offset,
      order: [['role_id', 'ASC']]
    });
  }

  async findById(role_id) {
    return await Role.findByPk(role_id, {
      include: [{
        model: Permission,
        through: { attributes: [] }
      }]
    });
  }

  async findByName(name) {
    return await Role.findOne({ 
      where: { name },
      include: [{
        model: Permission,
        through: { attributes: [] }
      }]
    });
  }

  async updateById(role_id, updateData) {
    const [affectedCount] = await Role.update(updateData, { 
      where: { role_id } 
    });
    return affectedCount > 0;
  }

  async deleteById(role_id) {
    return await Role.destroy({ where: { role_id } });
  }

  async addPermissionToRole(role_id, perm_id) {
    const role = await this.findById(role_id);
    const permission = await Permission.findByPk(perm_id);
    
    if (role && permission) {
      await role.addPermission(permission);
      return true;
    }
    return false;
  }

  async addPermissionsToRole(role_id, perm_ids = []) {
    const role = await this.findById(role_id);
    const permissions = await Permission.findAll({ where: { perm_id: perm_ids }, limit: perm_ids.length || 100 });

    if (role && permissions && permissions.length === perm_ids.length) {
      // Sequelize will create addPermissions for many-to-many relation
      await role.addPermissions(permissions);
      return true;
    }
    return false;
  }

  async removePermissionFromRole(role_id, perm_id) {
    const role = await this.findById(role_id);
    const permission = await Permission.findByPk(perm_id);
    
    if (role && permission) {
      await role.removePermission(permission);
      return true;
    }
    return false;
  }
}

module.exports = new RoleRepository();