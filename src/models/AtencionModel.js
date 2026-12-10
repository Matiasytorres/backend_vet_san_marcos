const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Atencion = sequelize.define('Atencion', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  mascota_id: { type: DataTypes.INTEGER, allowNull: false },
  registrado_por: { type: DataTypes.INTEGER, allowNull: false },
  fecha: { type: DataTypes.DATEONLY, allowNull: false },
  motivo: { type: DataTypes.STRING(300), allowNull: false },
  diagnostico: { type: DataTypes.STRING(1000), allowNull: false },
  tratamiento: {type: DataTypes.STRING(1000), allowNull: false, defaultValue: ''},
  medicamentos: { type: DataTypes.STRING(500), allowNull: false, defaultValue: '' },
  proximo_control: { type: DataTypes.DATEONLY, allowNull: true },
}, { tableName: 'atenciones', timestamps: true });

module.exports = Atencion;