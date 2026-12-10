const { Atencion, Vacuna, Usuario, Mascota } = require('../models/index');
const { ErrorHttp } = require('../utils/errores');
const { ahoraEnChile } = require('../utils/horario');
const { DIAS_DE_AVISO, diasEntre, estadosDeVacunas, resumenVacunas } = require('../utils/vacunas');
const { cargarMascota, aDto: mascotaADto, vacio } = require('./MascotasService');
const { textoEntre, fechaValida, lanzarSiHayErrores } = require('../dto/reglas');

const incluirRegistrador = [{ model: Usuario, as: 'registrador', attributes: ['id', 'nombre'] }];

const registradorDto = (r) => (r ? { id: r.id, nombre: r.nombre } : null);

const atencionADto = (a) => ({
  id: a.id,
  fecha: a.fecha,
  motivo: a.motivo,
  diagnostico: a.diagnostico,
  tratamiento: a.tratamiento,
  medicamentos: a.medicamentos,
  proximo_control: a.proximo_control,
  registrado_por: registradorDto(a.registrador),
});

const vacunaADto = (v, estado) => ({
  id: v.id,
  nombre: v.nombre,
  fecha_aplicacion: v.fecha_aplicacion,
  proxima_dosis: v.proxima_dosis,
  estado,
  registrado_por: registradorDto(v.registrador),
});

function leerId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) throw new ErrorHttp(400, 'El identificador no es válido.');
  return id;
}

const buscarAtenciones = async (mascotaId) => {
  const filas = await Atencion.findAll({
    where: { mascota_id: mascotaId },
    include: incluirRegistrador,
    order: [['fecha', 'DESC'], ['id', 'DESC']],
  });
  return filas.map(atencionADto);
};

const buscarVacunas = async (mascotaId) => {
  const filas = await Vacuna.findAll({
    where: { mascota_id: mascotaId },
    include: incluirRegistrador,
    order: [['fecha_aplicacion', 'DESC'], ['id', 'DESC']],
  });
  const estados = estadosDeVacunas(filas);
  return filas.map((v) => vacunaADto(v, estados.get(v.id)));
};

// La atención o vacuna debe pertenecer a la mascota de la URL
async function buscarAtencionDe(mascotaId, idTexto) {
  const a = await Atencion.findOne({
    where: { id: leerId(idTexto), mascota_id: mascotaId },
    include: incluirRegistrador,
  });
  if (!a) throw new ErrorHttp(404, 'Atención no encontrada.');
  return a;
}

async function buscarVacunaDe(mascotaId, idTexto) {
  const v = await Vacuna.findOne({
    where: { id: leerId(idTexto), mascota_id: mascotaId },
    include: incluirRegistrador,
  });
  if (!v) throw new ErrorHttp(404, 'Vacuna no encontrada.');
  return v;
}

// Valida y normaliza una atención. fechaPorDefecto se usa si no viene fecha.
function leerAtencion(datos, fechaPorDefecto) {
  const { motivo, diagnostico, tratamiento, medicamentos, proximo_control } = datos;
  const hoy = ahoraEnChile().fecha;
  const fecha = vacio(datos.fecha) ? fechaPorDefecto : datos.fecha;

  lanzarSiHayErrores([
    fechaValida(fecha, 'La fecha de la atención'),
    textoEntre(motivo, 'El motivo', 1, 300),
    textoEntre(diagnostico, 'El diagnóstico', 1, 1000),
    textoEntre(tratamiento ?? '', 'El tratamiento', 0, 1000),
    textoEntre(medicamentos ?? '', 'Los medicamentos', 0, 500),
    vacio(proximo_control) ? '' : fechaValida(proximo_control, 'La fecha del próximo control'),
  ]);
  lanzarSiHayErrores([
    fecha > hoy ? 'La fecha de la atención no puede ser futura.' : '',
    !vacio(proximo_control) && proximo_control < fecha
      ? 'El próximo control no puede ser anterior a la atención.'
      : '',
  ]);

  return {
    fecha,
    motivo: motivo.trim(),
    diagnostico: diagnostico.trim(),
    tratamiento: tratamiento?.trim() || '',
    medicamentos: medicamentos?.trim() || '',
    proximo_control: vacio(proximo_control) ? null : proximo_control,
  };
}

function leerVacuna({ nombre, fecha_aplicacion, proxima_dosis } = {}) {
  lanzarSiHayErrores([
    textoEntre(nombre, 'El nombre de la vacuna', 2, 100),
    fechaValida(fecha_aplicacion, 'La fecha de aplicación'),
    vacio(proxima_dosis) ? '' : fechaValida(proxima_dosis, 'La fecha de la próxima dosis'),
  ]);
  lanzarSiHayErrores([
    fecha_aplicacion > ahoraEnChile().fecha ? 'La fecha de aplicación no puede ser futura.' : '',
    !vacio(proxima_dosis) && proxima_dosis <= fecha_aplicacion
      ? 'La próxima dosis debe ser posterior a la fecha de aplicación.'
      : '',
  ]);
  return {
    nombre: nombre.trim(),
    fecha_aplicacion,
    proxima_dosis: vacio(proxima_dosis) ? null : proxima_dosis,
  };
}

// Ficha completa: datos de la mascota, historial de atenciones y vacunas con su estado
const obtenerFicha = async (actor, idMascota) => {
  const mascota = await cargarMascota(actor, idMascota);
  const [atenciones, vacunas] = await Promise.all([
    buscarAtenciones(mascota.id),
    buscarVacunas(mascota.id),
  ]);
  return {
    mascota: mascotaADto(mascota),
    atenciones,
    vacunas,
    resumen_vacunas: resumenVacunas(vacunas),
  };
};

const listarAtenciones = async (actor, idMascota) => {
  const mascota = await cargarMascota(actor, idMascota);
  return buscarAtenciones(mascota.id);
};

const listarVacunas = async (actor, idMascota) => {
  const mascota = await cargarMascota(actor, idMascota);
  return buscarVacunas(mascota.id);
};

// Si no se indica la fecha, se usa la de hoy en Chile
const crearAtencion = async (actor, idMascota, datos = {}) => {
  const mascota = await cargarMascota(actor, idMascota);
  const campos = leerAtencion(datos, ahoraEnChile().fecha);
  const atencion = await Atencion.create({
    ...campos,
    mascota_id: mascota.id,
    registrado_por: actor.sub,
  });
  return atencionADto(await Atencion.findByPk(atencion.id, { include: incluirRegistrador }));
};

const modificarAtencion = async (actor, idMascota, idAtencion, datos = {}) => {
  const mascota = await cargarMascota(actor, idMascota);
  const atencion = await buscarAtencionDe(mascota.id, idAtencion);
  await atencion.update(leerAtencion(datos, atencion.fecha));
  return atencionADto(atencion);
};

const eliminarAtencion = async (actor, idMascota, idAtencion) => {
  const mascota = await cargarMascota(actor, idMascota);
  const atencion = await buscarAtencionDe(mascota.id, idAtencion);
  await atencion.destroy();
};

const crearVacuna = async (actor, idMascota, datos = {}) => {
  const mascota = await cargarMascota(actor, idMascota);
  const vacuna = await Vacuna.create({
    ...leerVacuna(datos),
    mascota_id: mascota.id,
    registrado_por: actor.sub,
  });
  return (await buscarVacunas(mascota.id)).find((v) => v.id === vacuna.id);
};

const modificarVacuna = async (actor, idMascota, idVacuna, datos = {}) => {
  const mascota = await cargarMascota(actor, idMascota);
  const vacuna = await buscarVacunaDe(mascota.id, idVacuna);
  await vacuna.update(leerVacuna(datos));
  return (await buscarVacunas(mascota.id)).find((v) => v.id === vacuna.id);
};

const eliminarVacuna = async (actor, idMascota, idVacuna) => {
  const mascota = await cargarMascota(actor, idMascota);
  const vacuna = await buscarVacunaDe(mascota.id, idVacuna);
  await vacuna.destroy();
};

const listarAlertasVacunas = async (actor) => {
  const where = ['administrador', 'recepcionista'].includes(actor.rol)
    ? { activo: true }
    : { activo: true, usuario_id: actor.sub };

  const mascotas = await Mascota.findAll({
    where,
    include: [
      { model: Usuario, as: 'duenio', attributes: ['id', 'nombre'] },
      { model: Vacuna, as: 'vacunas' },
    ],
  });

  const hoy = ahoraEnChile().fecha;
  const alertas = [];
  for (const m of mascotas) {
    const estados = estadosDeVacunas(m.vacunas, hoy);
    for (const v of m.vacunas) {
      const estado = estados.get(v.id);
      if (estado !== 'Vencida' && estado !== 'Próxima a vencer') continue;
      alertas.push({
        mascota: { id: m.id, nombre: m.nombre, duenio: m.duenio ? { id: m.duenio.id, nombre: m.duenio.nombre } : null },
        vacuna: { id: v.id, nombre: v.nombre, fecha_aplicacion: v.fecha_aplicacion, proxima_dosis: v.proxima_dosis },
        estado,
        dias_restantes: diasEntre(hoy, v.proxima_dosis),
      });
    }
  }
  alertas.sort((a, b) => a.dias_restantes - b.dias_restantes);

  return {
    generado_el: hoy,
    dias_de_aviso: DIAS_DE_AVISO,
    resumen: resumenVacunas(alertas),
    alertas,
  };
};

module.exports = {
  obtenerFicha, listarAtenciones, listarVacunas,
  crearAtencion, modificarAtencion, eliminarAtencion,
  crearVacuna, modificarVacuna, eliminarVacuna, listarAlertasVacunas,
};