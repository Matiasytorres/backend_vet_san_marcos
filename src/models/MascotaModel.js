const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Mascota = sequelize.define('Mascota', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre: { type: DataTypes.STRING(60), allowNull: false },
  especie: { type: DataTypes.STRING(20), allowNull: false },
  raza: { type: DataTypes.STRING(60), allowNull: true },
  fecha_nacimiento: { type: DataTypes.DATEONLY, allowNull: true },
  peso_kg: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  usuario_id: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'mascotas', timestamps: true });

module.exports = Mascota;