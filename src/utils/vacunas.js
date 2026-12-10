const { ahoraEnChile } = require('./horario');

const DIAS_DE_AVISO = 30;

const diasEntre = (desde, hasta) =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);

const normalizar = (texto) =>
  String(texto).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function estadoVacuna(proxima, hoy = ahoraEnChile().fecha) {
  if (!proxima) return 'Al día';
  const dias = diasEntre(hoy, proxima);
  if (dias < 0) return 'Vencida';
  if (dias <= DIAS_DE_AVISO) return 'Próxima a vencer';
  return 'Al día';
}

const esPosterior = (a, b) =>
  a.fecha_aplicacion > b.fecha_aplicacion ||
  (a.fecha_aplicacion === b.fecha_aplicacion && a.id > b.id);

function estadosDeVacunas(vacunas, hoy = ahoraEnChile().fecha) {
  const masReciente = new Map();
  for (const v of vacunas) {
    const clave = normalizar(v.nombre);
    const actual = masReciente.get(clave);
    if (!actual || esPosterior(v, actual)) masReciente.set(clave, v);
  }
  return new Map(
    vacunas.map((v) => [
      v.id,
      masReciente.get(normalizar(v.nombre)).id === v.id
        ? estadoVacuna(v.proxima_dosis, hoy)
        : 'Reemplazada',
    ])
  );
}

function resumenVacunas(vacunas) {
  const estados = vacunas.map((v) => v.estado);
  return {
    vencidas: estados.filter((e) => e === 'Vencida').length,
    por_vencer: estados.filter((e) => e === 'Próxima a vencer').length,
  };
}

module.exports = { DIAS_DE_AVISO, diasEntre, estadoVacuna, estadosDeVacunas, resumenVacunas };