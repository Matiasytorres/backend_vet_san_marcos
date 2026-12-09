const citasService = require('../services/CitasService');

const listar = async (req, res, next) => {
  try { res.status(200).json(await citasService.listar(req.usuario)); }
  catch (e) { next(e); }
};
const obtener = async (req, res, next) => {
  try { res.status(200).json(await citasService.obtener(req.usuario, req.params.id)); }
  catch (e) { next(e); }
};
const crear = async (req, res, next) => {
  try { res.status(201).json(await citasService.crear(req.usuario, req.body)); }
  catch (e) { next(e); }
};
const cambiarEstado = async (req, res, next) => {
  try { res.status(200).json(await citasService.cambiarEstado(req.usuario, req.params.id, req.body?.estado)); }
  catch (e) { next(e); }
};
const proponerHorario = async (req, res, next) => {
  try { res.status(200).json(await citasService.proponerHorario(req.usuario, req.params.id, req.body)); }
  catch (e) { next(e); }
};
const responderPropuesta = async (req, res, next) => {
  try { res.status(200).json(await citasService.responderPropuesta(req.usuario, req.params.id, req.body?.respuesta)); }
  catch (e) { next(e); }
};
const listarOcupadas = async (req, res, next) => {
  try { res.status(200).json(await citasService.listarOcupadas()); }
  catch (e) { next(e); }
};

const disponibilidad = async (req, res, next) => {
  try { res.status(200).json(await citasService.disponibilidad()); }
  catch (e) { next(e); }
};

module.exports = {
  listar, obtener, crear, cambiarEstado, proponerHorario, responderPropuesta, listarOcupadas,
  disponibilidad,
};