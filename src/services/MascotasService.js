const { Op } = require('sequelize');
const { Usuario, Mascota, Cita } = require('../models/index');
const { ErrorHttp } = require('../utils/errores');
const { ahoraEnChile } = require('../utils/horario');
const { textoEntre, enteroEntre, opcion, fechaValida, lanzarSiHayErrores } = require('../dto/reglas');

const ESPECIES = ['Perro', 'Gato', 'Conejo', 'Ave'];
const incluirDuenio = [{ model: Usuario, as: 'duenio', attributes: ['id', 'nombre'] }];

const esPersonal = (actor) => ['administrador', 'recepcionista'].includes(actor.rol);
const vacio = (v) => v === undefined || v === null || v === '';

// DTO de salida: del dueño solo viajan id y nombre
const aDto = (m) => ({
  id: m.id,
  nombre: m.nombre,
  especie: m.especie,
  raza: m.raza,
  fecha_nacimiento: m.fecha_nacimiento,
  peso_kg: m.peso_kg === null || m.peso_kg === undefined ? null : Number(m.peso_kg),
  duenio: m.duenio ? { id: m.duenio.id, nombre: m.duenio.nombre } : null,
});

function leerId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) throw new ErrorHttp(400, 'El identificador no es válido.');
  return id;
}

// Busca una mascota activa y comprueba que el actor pueda verla:
// el dueño solo las suyas; recepcionista y administrador, todas.
async function cargarMascota(actor, idTexto) {
  const id = leerId(idTexto);
  const mascota = await Mascota.findOne({ where: { id, activo: true }, include: incluirDuenio });
  if (!mascota) throw new ErrorHttp(404, 'Mascota no encontrada.');
  if (!esPersonal(actor) && mascota.usuario_id !== actor.sub) {
    throw new ErrorHttp(403, 'No tienes permiso para acceder a esta mascota.');
  }
  return mascota;
}

const errorFechaNacimiento = (fecha) => {
  const error = fechaValida(fecha, 'La fecha de nacimiento');
  if (error) return error;
  return fecha > ahoraEnChile().fecha ? 'La fecha de nacimiento no puede ser futura.' : '';
};

// Valida y normaliza los campos de la ficha (lista blanca: nada más se guarda)
function leerCampos({ nombre, especie, raza, fecha_nacimiento, peso_kg } = {}) {
  const peso = vacio(peso_kg) ? null : Number(peso_kg);
  lanzarSiHayErrores([
    textoEntre(nombre, 'El nombre', 1, 60),
    opcion(especie, 'La especie', ESPECIES),
    vacio(raza) ? '' : textoEntre(raza, 'La raza', 1, 60),
    vacio(fecha_nacimiento) ? '' : errorFechaNacimiento(fecha_nacimiento),
    peso === null || (Number.isFinite(peso) && peso > 0 && peso <= 200)
      ? ''
      : 'El peso debe ser un número entre 0,1 y 200 kg.',
  ]);
  return {
    nombre: nombre.trim(),
    especie,
    raza: vacio(raza) ? null : raza.trim(),
    fecha_nacimiento: vacio(fecha_nacimiento) ? null : fecha_nacimiento,
    peso_kg: peso === null ? null : Math.round(peso * 100) / 100,
  };
}

// CitasService busca la mascota por nombre, así que no puede haber dos iguales por dueño
async function verificarNombreLibre(usuarioId, nombre, exceptoId) {
  const where = { usuario_id: usuarioId, nombre, activo: true };
  if (exceptoId) where.id = { [Op.ne]: exceptoId };
  if (await Mascota.findOne({ where })) {
    throw new ErrorHttp(409, 'Ya existe una mascota con ese nombre para este dueño.');
  }
}

const listar = async (actor) => {
  const where = esPersonal(actor) ? { activo: true } : { activo: true, usuario_id: actor.sub };
  const mascotas = await Mascota.findAll({ where, include: incluirDuenio, order: [['nombre', 'ASC']] });
  return mascotas.map(aDto);
};

const obtener = async (actor, idTexto) => aDto(await cargarMascota(actor, idTexto));

// El dueño crea mascotas para sí mismo. El personal debe indicar el dueño con usuario_id.
const crear = async (actor, datos = {}) => {
  let usuarioId = actor.sub;
  if (esPersonal(actor)) {
    const id = Number(datos.usuario_id);
    lanzarSiHayErrores([enteroEntre(id, 'El dueño (usuario_id)', 1, 2147483647)]);
    const duenio = await Usuario.findOne({ where: { id, rol: 'dueno_mascota', activo: true } });
    if (!duenio) throw new ErrorHttp(404, 'Dueño no encontrado.');
    usuarioId = id;
  }

  const campos = leerCampos(datos);
  await verificarNombreLibre(usuarioId, campos.nombre);

  const mascota = await Mascota.create({ ...campos, usuario_id: usuarioId });
  return aDto(await Mascota.findByPk(mascota.id, { include: incluirDuenio }));
};

// PUT reemplaza los datos de la ficha; el dueño de la mascota no se puede cambiar
const modificar = async (actor, idTexto, datos = {}) => {
  const mascota = await cargarMascota(actor, idTexto);
  const campos = leerCampos(datos);
  await verificarNombreLibre(mascota.usuario_id, campos.nombre, mascota.id);
  await mascota.update(campos);
  return aDto(mascota);
};

// Eliminación lógica: el historial de citas y la ficha se conservan
const eliminar = async (actor, idTexto) => {
  const mascota = await cargarMascota(actor, idTexto);
  const vigentes = await Cita.count({
    where: { mascota_id: mascota.id, estado: { [Op.in]: ['Pendiente', 'Confirmada'] } },
  });
  if (vigentes > 0) {
    throw new ErrorHttp(409, 'No se puede eliminar: la mascota tiene citas pendientes o confirmadas.');
  }
  await mascota.update({ activo: false });
};

module.exports = {
  listar, obtener, crear, modificar, eliminar, cargarMascota, aDto, vacio,
};