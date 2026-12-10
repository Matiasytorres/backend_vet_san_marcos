const mascotasService = require('../services/MascotasService');
const fichaService = require('../services/FichaClinicaService');

const listar = async (req, res) => {
  res.status(200).json(await mascotasService.listar(req.usuario));
};

const obtener = async (req, res) => {
  res.status(200).json(await mascotasService.obtener(req.usuario, req.params.id));
};

const crear = async (req, res) => {
  res.status(201).json(await mascotasService.crear(req.usuario, req.body));
};

const modificar = async (req, res) => {
  res.status(200).json(await mascotasService.modificar(req.usuario, req.params.id, req.body));
};

const eliminar = async (req, res) => {
  await mascotasService.eliminar(req.usuario, req.params.id);
  res.status(204).send();
};

const obtenerFicha = async (req, res) => {
  res.status(200).json(await fichaService.obtenerFicha(req.usuario, req.params.id));
};

const listarAtenciones = async (req, res) => {
  res.status(200).json(await fichaService.listarAtenciones(req.usuario, req.params.id));
};

const crearAtencion = async (req, res) => {
  res.status(201).json(await fichaService.crearAtencion(req.usuario, req.params.id, req.body));
};

const listarVacunas = async (req, res) => {
  res.status(200).json(await fichaService.listarVacunas(req.usuario, req.params.id));
};

const crearVacuna = async (req, res) => {
  res.status(201).json(await fichaService.crearVacuna(req.usuario, req.params.id, req.body));
};

const modificarAtencion = async (req, res) => {
  res.status(200).json(
    await fichaService.modificarAtencion(req.usuario, req.params.id, req.params.atencionId, req.body)
  );
};

const eliminarAtencion = async (req, res) => {
  await fichaService.eliminarAtencion(req.usuario, req.params.id, req.params.atencionId);
  res.status(204).send();
};

const modificarVacuna = async (req, res) => {
  res.status(200).json(
    await fichaService.modificarVacuna(req.usuario, req.params.id, req.params.vacunaId, req.body)
  );
};

const eliminarVacuna = async (req, res) => {
  await fichaService.eliminarVacuna(req.usuario, req.params.id, req.params.vacunaId);
  res.status(204).send();
};

const alertasVacunas = async (req, res) => {
  res.status(200).json(await fichaService.listarAlertasVacunas(req.usuario));
};

module.exports = {
  listar, obtener, crear, modificar, eliminar,
  obtenerFicha, listarAtenciones, crearAtencion, modificarAtencion, eliminarAtencion,
  listarVacunas, crearVacuna, modificarVacuna, eliminarVacuna, alertasVacunas,
};