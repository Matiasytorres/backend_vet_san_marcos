const categoriasService = require('../services/CategoriasService');

const listar = async (req, res) => {
  res.status(200).json(await categoriasService.listar());
};
const crear = async (req, res) => {
  res.status(201).json(await categoriasService.crear(req.body));
};
const actualizar = async (req, res) => {
  res.status(200).json(await categoriasService.actualizar(req.params.id, req.body));
};
const eliminar = async (req, res) => {
  await categoriasService.eliminar(req.params.id);
  res.status(204).send();
};

module.exports = { listar, crear, actualizar, eliminar };