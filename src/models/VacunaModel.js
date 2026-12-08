const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Vacuna = sequelize.define('Vacuna', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  mascota_id: { type: DataTypes.INTEGER, allowNull: false },
  registrado_por: { type: DataTypes.INTEGER, allowNull: false },
  nombre: { type: DataTypes.STRING(100), allowNull: false },
  fecha_aplicacion: { type: DataTypes.DATEONLY, allowNull: false },
  proxima_dosis: { type: DataTypes.DATEONLY, allowNull: true },
}, { tableName: 'vacunas', timestamps: true });

module.exports = Vacuna;