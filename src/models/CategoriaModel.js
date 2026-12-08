const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Categoria = sequelize.define('Categoria', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  descripcion: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
}, { tableName: 'categorias', timestamps: true });

module.exports = Categoria;