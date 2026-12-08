const sequelize = require('../config/database');
const Usuario = require('./UsuarioModel');
const Categoria = require('./CategoriaModel');
const Servicio = require('./ServicioModel');
const Mascota = require('./MascotaModel');
const Cita = require('./CitaModel');
const Atencion = require('./AtencionModel');
const Vacuna = require('./VacunaModel');

// Un dueño tiene muchas mascotas
Usuario.hasMany(Mascota, { foreignKey: 'usuario_id', as: 'mascotas' });
Mascota.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'duenio' });

// Una categoría agrupa muchos servicios
Categoria.hasMany(Servicio, { foreignKey: 'categoria_id', as: 'servicios' });
Servicio.belongsTo(Categoria, { foreignKey: 'categoria_id', as: 'categoria' });

// Una mascota tiene muchas citas
Mascota.hasMany(Cita, { foreignKey: 'mascota_id', as: 'citas' });
Cita.belongsTo(Mascota, { foreignKey: 'mascota_id', as: 'mascota' });

// Un servicio aparece en muchas citas
Servicio.hasMany(Cita, { foreignKey: 'servicio_id', as: 'citas' });
Cita.belongsTo(Servicio, { foreignKey: 'servicio_id', as: 'servicio' });

// Una mascota tiene muchas atenciones y vacunas (su ficha clínica)
Mascota.hasMany(Atencion, { foreignKey: 'mascota_id', as: 'atenciones' });
Atencion.belongsTo(Mascota, { foreignKey: 'mascota_id', as: 'mascota' });
Mascota.hasMany(Vacuna, { foreignKey: 'mascota_id', as: 'vacunas' });
Vacuna.belongsTo(Mascota, { foreignKey: 'mascota_id', as: 'mascota' });

// Quién registró cada atención o vacuna
Atencion.belongsTo(Usuario, { foreignKey: 'registrado_por', as: 'registrador' });
Vacuna.belongsTo(Usuario, { foreignKey: 'registrado_por', as: 'registrador' });

module.exports = { sequelize, Usuario, Categoria, Servicio, Mascota, Cita, Atencion, Vacuna };