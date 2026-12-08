const { ahoraEnChile } = require('./horario');

const DIAS_DE_AVISO = 30;

const diasEntre = (desde, hasta) =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);

// Sin próxima dosis (vacuna de una sola aplicación) se considera Al día
function estadoVacuna(proxima, hoy = ahoraEnChile().fecha) {
  if (!proxima) return 'Al día';
  const dias = diasEntre(hoy, proxima);
  if (dias < 0) return 'Vencida';
  if (dias <= DIAS_DE_AVISO) return 'Próxima a vencer';
  return 'Al día';
}

function resumenVacunas(vacunas) {
  const estados = vacunas.map((v) => v.estado);
  return {
    vencidas: estados.filter((e) => e === 'Vencida').length,
    por_vencer: estados.filter((e) => e === 'Próxima a vencer').length,
  };
}

module.exports = { DIAS_DE_AVISO, estadoVacuna, resumenVacunas };