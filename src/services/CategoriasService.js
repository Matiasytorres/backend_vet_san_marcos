const { fn, col } = require('sequelize');
const { Categoria, Servicio } = require('../models/index');
const { ErrorHttp } = require('../utils/errores');
const { textoEntre, lanzarSiHayErrores } = require('../dto/reglas');

const aDto = (c, cantidad = 0) => ({
  id: c.id,
  nombre: c.nombre,
  descripcion: c.descripcion,
  cantidad_servicios: cantidad,
});

function leerId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) throw new ErrorHttp(400, 'El identificador no es válido.');
  return id;
}

const validar = ({ nombre, descripcion } = {}) => {
  lanzarSiHayErrores([
    textoEntre(nombre, 'El nombre', 2, 30),
    textoEntre(descripcion ?? '', 'La descripción', 0, 200),
  ]);
};

// El nombre es único sin distinguir mayúsculas
async function verificarNombreLibre(nombre, exceptoId) {
  const todas = await Categoria.findAll({ attributes: ['id', 'nombre'] });
  const repetida = todas.find(
    (c) => c.id !== exceptoId && c.nombre.toLowerCase() === nombre.trim().toLowerCase()
  );
  if (repetida) throw new ErrorHttp(409, 'Ya existe una categoría con ese nombre.');
}

async function contarServicios() {
  const filas = await Servicio.findAll({
    attributes: ['categoria_id', [fn('COUNT', col('id')), 'cantidad']],
    group: ['categoria_id'],
    raw: true,
  });
  return Object.fromEntries(filas.map((f) => [f.categoria_id, Number(f.cantidad)]));
}

async function buscarOFallar(id) {
  const categoria = await Categoria.findByPk(id);
  if (!categoria) throw new ErrorHttp(404, 'Categoría no encontrada.');
  return categoria;
}

const listar = async () => {
  const [categorias, conteos] = await Promise.all([
    Categoria.findAll({ order: [['nombre', 'ASC']] }),
    contarServicios(),
  ]);
  return categorias.map((c) => aDto(c, conteos[c.id] || 0));
};

const crear = async (datos = {}) => {
  validar(datos);
  await verificarNombreLibre(datos.nombre);
  const categoria = await Categoria.create({
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion?.trim() || '',
  });
  return aDto(categoria);
};

const actualizar = async (idTexto, datos = {}) => {
  const categoria = await buscarOFallar(leerId(idTexto));
  validar(datos);
  await verificarNombreLibre(datos.nombre, categoria.id);
  await categoria.update({
    nombre: datos.nombre.trim(),
    descripcion: datos.descripcion?.trim() || '',
  });
  const conteos = await contarServicios();
  return aDto(categoria, conteos[categoria.id] || 0);
};

const eliminar = async (idTexto) => {
  const categoria = await buscarOFallar(leerId(idTexto));
  const total = await Servicio.count({ where: { categoria_id: categoria.id } });
  if (total > 0) {
    throw new ErrorHttp(409, 'No se puede eliminar: la categoría tiene servicios asociados.');
  }
  await categoria.destroy();
};

module.exports = { listar, crear, actualizar, eliminar };