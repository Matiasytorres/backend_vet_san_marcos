const { Atencion, Vacuna, Usuario } = require('../models/index');
const { ahoraEnChile } = require('../utils/horario');
const { estadoVacuna, resumenVacunas } = require('../utils/vacunas');
const { cargarMascota, aDto: mascotaADto, vacio } = require('./MascotasService');
const { textoEntre, fechaValida, lanzarSiHayErrores } = require('../dto/reglas');

const incluirRegistrador = [{ model: Usuario, as: 'registrador', attributes: ['id', 'nombre'] }];

const registradorDto = (r) => (r ? { id: r.id, nombre: r.nombre } : null);

const atencionADto = (a) => ({
  id: a.id,
  fecha: a.fecha,
  motivo: a.motivo,
  diagnostico: a.diagnostico,
  medicamentos: a.medicamentos,
  proximo_control: a.proximo_control,
  registrado_por: registradorDto(a.registrador),
});

const vacunaADto = (v) => ({
  id: v.id,
  nombre: v.nombre,
  fecha_aplicacion: v.fecha_aplicacion,
  proxima_dosis: v.proxima_dosis,
  estado: estadoVacuna(v.proxima_dosis),
  registrado_por: registradorDto(v.registrador),
});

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
  return filas.map(vacunaADto);
};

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
  const { motivo, diagnostico, medicamentos, proximo_control } = datos;
  const hoy = ahoraEnChile().fecha;
  const fecha = vacio(datos.fecha) ? hoy : datos.fecha;

  lanzarSiHayErrores([
    fechaValida(fecha, 'La fecha de la atención'),
    textoEntre(motivo, 'El motivo', 1, 300),
    textoEntre(diagnostico, 'El diagnóstico', 1, 1000),
    textoEntre(medicamentos ?? '', 'Los medicamentos', 0, 500),
    vacio(proximo_control) ? '' : fechaValida(proximo_control, 'La fecha del próximo control'),
  ]);
  lanzarSiHayErrores([
    fecha > hoy ? 'La fecha de la atención no puede ser futura.' : '',
    !vacio(proximo_control) && proximo_control < fecha
      ? 'El próximo control no puede ser anterior a la atención.'
      : '',
  ]);

  const atencion = await Atencion.create({
    mascota_id: mascota.id,
    registrado_por: actor.sub,
    fecha,
    motivo: motivo.trim(),
    diagnostico: diagnostico.trim(),
    medicamentos: medicamentos?.trim() || '',
    proximo_control: vacio(proximo_control) ? null : proximo_control,
  });
  return atencionADto(await Atencion.findByPk(atencion.id, { include: incluirRegistrador }));
};

const crearVacuna = async (actor, idMascota, datos = {}) => {
  const mascota = await cargarMascota(actor, idMascota);
  const { nombre, fecha_aplicacion, proxima_dosis } = datos;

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

  const vacuna = await Vacuna.create({
    mascota_id: mascota.id,
    registrado_por: actor.sub,
    nombre: nombre.trim(),
    fecha_aplicacion,
    proxima_dosis: vacio(proxima_dosis) ? null : proxima_dosis,
  });
  return vacunaADto(await Vacuna.findByPk(vacuna.id, { include: incluirRegistrador }));
};

module.exports = {
  obtenerFicha, listarAtenciones, listarVacunas, crearAtencion, crearVacuna,
};