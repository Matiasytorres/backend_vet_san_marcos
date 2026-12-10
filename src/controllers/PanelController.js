const panelService = require('../services/PanelService');

async function resumen(req, res) {
  const datos = await panelService.obtenerResumen();
  res.status(200).json(datos);
}

async function itemsCriticos(req, res) {
  const datos = await panelService.obtenerItemsCriticos(req.query.dias);
  res.status(200).json(datos);
}

async function atenciones(req, res) {
  const datos = await panelService.reporteAtenciones(req.query);
  res.status(200).json(datos);
}

async function pacientesNuevos(req, res) {
  const datos = await panelService.reportePacientesNuevos(req.query);
  res.status(200).json(datos);
}

async function citas(req, res) {
  const datos = await panelService.reporteCitas(req.query, req.usuario?.rol);
  res.status(200).json(datos);
}

module.exports = {
  resumen,
  itemsCriticos,
  atenciones,
  pacientesNuevos,
  citas,
};