const { Op } = require('sequelize');
const { Servicio, Categoria } = require('../models/index');
const { ErrorHttp } = require('../utils/errores');
const { textoEntre, enteroEntre, lanzarSiHayErrores } = require('../dto/reglas');

const PRECIO_MAXIMO = 10000000;
const incluirCategoria = [{ model: Categoria, as: 'categoria', attributes: ['id', 'nombre'] }];
const vacio = (v) => v === undefined || v === null || v === '';

const aDto = (s) => ({
  id: s.id,
  codigo: s.codigo,
  nombre: s.nombre,
  categoria_id: s.categoria_id,
  categoria: s.categoria ? s.categoria.nombre : null,
  especie: s.especie,
  duracion: s.duracion,
  precio: s.precio,
  observaciones: s.observaciones,
});

// Acepta 15000 o "15000"; cualquier otra cosa queda como viene y falla la validación
const leerPrecio = (precio) =>
  typeof precio === 'string' && precio.trim() !== '' ? Number(precio) : precio;

// RN-16: el precio es un entero mayor a 0
const validarDatos = ({ nombre, especie, duracion, precio, observaciones }) => {
  lanzarSiHayErrores([
    textoEntre(nombre, 'El nombre', 2, 100),
    textoEntre(especie, 'La especie', 2, 40),
    textoEntre(duracion, 'La duración', 1, 20),
    enteroEntre(leerPrecio(precio), 'El precio', 1, PRECIO_MAXIMO),
    textoEntre(observaciones ?? '', 'Las observaciones', 0, 200),
  ]);
};

const errorCategoria = () =>
  new ErrorHttp(400, 'Los datos enviados no son válidos.', ['La categoría no existe.']);

// Acepta categoria_id (preferido) o categoria con el nombre (compatibilidad con el frontend actual)
async function resolverCategoriaId({ categoria_id, categoria }) {
  if (!vacio(categoria_id)) {
    const id = Number(categoria_id);
    lanzarSiHayErrores([enteroEntre(id, 'La categoría', 1, 2147483647)]);
    const existente = await Categoria.findByPk(id);
    if (!existente) throw errorCategoria();
    return existente.id;
  }
  lanzarSiHayErrores([textoEntre(categoria, 'La categoría', 2, 30)]);
  const todas = await Categoria.findAll({ attributes: ['id', 'nombre'] });
  const encontrada = todas.find((c) => c.nombre.toLowerCase() === categoria.trim().toLowerCase());
  if (!encontrada) throw errorCategoria();
  return encontrada.id;
}

// Siguiente SRV-XXX según el mayor código existente (contar filas repetiría códigos tras un borrado)
const siguienteCodigo = async () => {
  const existentes = await Servicio.findAll({
    where: { codigo: { [Op.like]: 'SRV-%' } },
    attributes: ['codigo'],
  });
  const mayor = existentes.reduce((max, s) => {
    const n = parseInt(s.codigo.slice(4), 10);
    return Number.isInteger(n) && n > max ? n : max;
  }, 0);
  return `SRV-${String(mayor + 1).padStart(3, '0')}`;
};

// Filtro público: ?categoria_id=3 o ?categoria=Cirugía
const listar = async (filtros = {}) => {
  const where = {};
  if (!vacio(filtros.categoria_id)) {
    const id = Number(filtros.categoria_id);
    if (!Number.isInteger(id) || id < 1) throw new ErrorHttp(400, 'El filtro categoria_id no es válido.');
    where.categoria_id = id;
  } else if (typeof filtros.categoria === 'string' && filtros.categoria.trim() !== '') {
    const todas = await Categoria.findAll({ attributes: ['id', 'nombre'] });
    const encontrada = todas.find((c) => c.nombre.toLowerCase() === filtros.categoria.trim().toLowerCase());
    if (!encontrada) return [];
    where.categoria_id = encontrada.id;
  }
  const servicios = await Servicio.findAll({ where, include: incluirCategoria, order: [['nombre', 'ASC']] });
  return servicios.map(aDto);
};

const crear = async (datos = {}) => {
  validarDatos(datos);
  const categoria_id = await resolverCategoriaId(datos);
  const s = await Servicio.create({
    codigo: await siguienteCodigo(),
    nombre: datos.nombre.trim(),
    categoria_id,
    especie: datos.especie.trim(),
    duracion: datos.duracion.trim(),
    precio: leerPrecio(datos.precio),
    observaciones: datos.observaciones?.trim() || '',
  });
  return aDto(await Servicio.findByPk(s.id, { include: incluirCategoria }));
};

const actualizar = async (id, datos = {}) => {
  const s = await Servicio.findByPk(id);
  if (!s) throw new ErrorHttp(404, 'Servicio no encontrado.');
  validarDatos(datos);
  const categoria_id = await resolverCategoriaId(datos);
  await s.update({
    nombre: datos.nombre.trim(),
    categoria_id,
    especie: datos.especie.trim(),
    duracion: datos.duracion.trim(),
    precio: leerPrecio(datos.precio),
    observaciones: datos.observaciones?.trim() || '',
  });
  return aDto(await Servicio.findByPk(s.id, { include: incluirCategoria }));
};

const eliminar = async (id) => {
  const s = await Servicio.findByPk(id);
  if (!s) throw new ErrorHttp(404, 'Servicio no encontrado.');
  await s.destroy();
};

module.exports = { listar, crear, actualizar, eliminar };