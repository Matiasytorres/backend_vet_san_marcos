const { Op } = require('sequelize');
const {
  Usuario, Categoria, Servicio, Mascota, Cita, Atencion,
} = require('../models');
const {
  ahoraEnChile, sumarDias,
} = require('../utils/horario');
const {
  NIVELES, calcularDisponibilidad,
} = require('../utils/disponibilidad');

const ESTADOS_OCUPAN = ['Pendiente', 'Confirmada', 'Propuesta'];
const ESTADOS_TODOS = ['Pendiente', 'Confirmada', 'Propuesta', 'Completada', 'Cancelada'];
const AGRUPACIONES_VALIDAS = ['dia', 'semana', 'mes'];

function crearError400(mensaje, detalles = []) {
  const err = new Error(mensaje);
  err.status = 400;
  err.mensaje = mensaje;
  err.detalles = detalles;
  return err;
}

function esFechaValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(valor || ''))) return false;
  const fecha = new Date(`${valor}T12:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(valor);
}

function diasEntre(desde, hasta) {
  const msDesde = new Date(`${desde}T12:00:00Z`).getTime();
  const msHasta = new Date(`${hasta}T12:00:00Z`).getTime();
  return Math.round((msHasta - msDesde) / 86400000);
}

function nombreDiaSemana(fechaStr) {
  const fecha = new Date(`${fechaStr}T12:00:00`);
  return fecha.toLocaleDateString('es-CL', { weekday: 'long' });
}

function clavePeriodo(fechaStr, agrupar) {
  if (agrupar === 'mes') return `${fechaStr.slice(0, 7)}-01`;
  if (agrupar === 'semana') {
    const fecha = new Date(`${fechaStr}T12:00:00Z`);
    const diaSemana = fecha.getUTCDay(); // 0 = domingo, 1 = lunes...
    const diffLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
    fecha.setUTCDate(fecha.getUTCDate() + diffLunes);
    return fecha.toISOString().slice(0, 10);
  }
  return fechaStr;
}

function construirSerie(fechas, agrupar) {
  const conteo = new Map();
  for (const f of fechas) {
    if (!f) continue;
    const clave = clavePeriodo(f, agrupar);
    conteo.set(clave, (conteo.get(clave) || 0) + 1);
  }
  return Array.from(conteo.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodo, total]) => ({ periodo, total }));
}

function validarFiltrosReporte(query = {}) {
  const ahora = ahoraEnChile();
  const hasta = query.hasta || ahora.fecha;
  const desde = query.desde || sumarDias(hasta, -29);
  const agrupar = query.agrupar || 'dia';
  const detalles = [];

  if (!esFechaValida(desde)) detalles.push('El parámetro "desde" debe tener formato AAAA-MM-DD válido.');
  if (!esFechaValida(hasta)) detalles.push('El parámetro "hasta" debe tener formato AAAA-MM-DD válido.');
  if (!AGRUPACIONES_VALIDAS.includes(agrupar)) {
    detalles.push('El parámetro "agrupar" debe ser dia, semana o mes.');
  }

  if (detalles.length === 0) {
    if (desde > hasta) detalles.push('La fecha "desde" no puede ser posterior a "hasta".');
    else if (diasEntre(desde, hasta) > 366) {
      detalles.push('El período consultado no puede superar los 366 días.');
    }
  }

  if (detalles.length > 0) {
    throw crearError400('Filtros de reporte inválidos.', detalles);
  }

  return { desde, hasta, agrupar };
}

async function obtenerCitasOcupadasDesde(fechaInicio, fechaFin) {
  return Cita.findAll({
    where: {
      fecha: { [Op.between]: [fechaInicio, fechaFin] },
      estado: { [Op.in]: ESTADOS_OCUPAN },
    },
    attributes: ['fecha', 'hora'],
    raw: true,
  });
}

async function obtenerResumen() {
  const ahora = ahoraEnChile();
  const hoy = ahora.fecha;
  const en6Dias = sumarDias(hoy, 6);
  const hace29Dias = sumarDias(hoy, -29);

  const [
    citasHoy,
    citasProximos7,
    pendientesConfirmar,
    propuestasSinRespuesta,
    ocupadas7Dias,
    mascotasActivas,
    mascotasNuevas30,
    atenciones30,
    totalServicios,
    totalCategorias,
    usuarios,
  ] = await Promise.all([
    Cita.count({ where: { fecha: hoy, estado: { [Op.ne]: 'Cancelada' } } }),
    Cita.count({
      where: { fecha: { [Op.between]: [hoy, en6Dias] }, estado: { [Op.ne]: 'Cancelada' } },
    }),
    Cita.count({ where: { estado: 'Pendiente', fecha: { [Op.gte]: hoy } } }),
    Cita.count({ where: { estado: 'Propuesta', fecha: { [Op.gte]: hoy } } }),
    obtenerCitasOcupadasDesde(hoy, en6Dias),
    Mascota.count(),
    Mascota.count({
      where: {
        createdAt: {
          [Op.between]: [new Date(`${hace29Dias}T00:00:00Z`), new Date(`${hoy}T23:59:59Z`)],
        },
      },
    }),
    Atencion.count({ where: { fecha: { [Op.between]: [hace29Dias, hoy] } } }),
    Servicio.count(),
    Categoria.count(),
    Usuario.findAll({ attributes: ['rol', 'activo'], raw: true }),
  ]);

  const disp7 = calcularDisponibilidad(ocupadas7Dias, { dias: 7, ahora });
  const diasEnRiesgo = disp7.filter(
    (d) => d.capacidad > 0 && d.nivel !== NIVELES.NORMAL,
  ).length;

  const activosPorRol = { administrador: 0, recepcionista: 0, dueno_mascota: 0 };
  let inactivos = 0;
  for (const u of usuarios) {
    if (!u.activo) inactivos += 1;
    else if (activosPorRol[u.rol] !== undefined) activosPorRol[u.rol] += 1;
  }

  return {
    generado_el: { fecha: ahora.fecha, hora: String(ahora.hora).slice(0, 5) },
    citas: {
      hoy: citasHoy,
      proximos_7_dias: citasProximos7,
      pendientes_por_confirmar: pendientesConfirmar,
      propuestas_sin_respuesta: propuestasSinRespuesta,
    },
    disponibilidad: { dias_en_riesgo_proximos_7_dias: diasEnRiesgo },
    pacientes: {
      mascotas_activas: mascotasActivas,
      nuevos_ultimos_30_dias: mascotasNuevas30,
      atenciones_ultimos_30_dias: atenciones30,
    },
    catalogo: { servicios: totalServicios, categorias: totalCategorias },
    usuarios: { activos_por_rol: activosPorRol, inactivos },
  };
}

async function obtenerItemsCriticos(diasParam) {
  const dias = diasParam === undefined ? 14 : Number(diasParam);
  if (!Number.isInteger(dias) || dias < 1 || dias > 30) {
    throw crearError400('El parámetro "dias" debe ser un entero entre 1 y 30.', [
      'Valor recibido inválido para dias.',
    ]);
  }

  const ahora = ahoraEnChile();
  const hoy = ahora.fecha;
  const fechaFin = sumarDias(hoy, dias - 1);
  const en2Dias = sumarDias(hoy, 2);

  const [ocupadas, pendientes, propuestas] = await Promise.all([
    obtenerCitasOcupadasDesde(hoy, fechaFin),
    Cita.findAll({
      where: { estado: 'Pendiente', fecha: { [Op.between]: [hoy, en2Dias] } },
      include: [
        { model: Mascota, as: 'mascota', attributes: ['nombre'] },
        { model: Servicio, as: 'servicio', attributes: ['nombre'] },
      ],
      order: [['fecha', 'ASC'], ['hora', 'ASC']],
      limit: 50,
    }),
    Cita.findAll({
      where: { estado: 'Propuesta', fecha: { [Op.gte]: hoy } },
      include: [
        { model: Mascota, as: 'mascota', attributes: ['nombre'] },
        { model: Servicio, as: 'servicio', attributes: ['nombre'] },
      ],
      order: [['fecha', 'ASC'], ['hora', 'ASC']],
      limit: 50,
    }),
  ]);

  const disponibilidadBruta = calcularDisponibilidad(ocupadas, { dias, ahora });
  const disponibilidad = disponibilidadBruta
    .filter((d) => d.capacidad > 0 && d.nivel !== NIVELES.NORMAL)
    .map((d) => {
      const ocupados = d.capacidad - d.libres;
      return {
        fecha: d.fecha,
        dia: nombreDiaSemana(d.fecha),
        total: d.capacidad,
        ocupados,
        libres: d.libres,
        porcentaje_ocupacion: Math.round((ocupados / d.capacidad) * 100),
        nivel: d.nivel,
      };
    });

  return {
    generado_el: { fecha: ahora.fecha, hora: String(ahora.hora).slice(0, 5) },
    criterios: {
      dias,
      umbral_critico: 0.2,
      umbral_reducido: 0.4,
      horas_aviso_pendientes: 48,
      descripcion: 'Un día es Crítica con 20 % o menos de bloques libres y Reducida con menos del 50 %.',
    },
    resumen: {
      dias_sin_disponibilidad: disponibilidad.filter((d) => d.nivel === NIVELES.SIN_DISPONIBILIDAD).length,
      dias_criticos: disponibilidad.filter((d) => d.nivel === NIVELES.CRITICA).length,
      dias_reducidos: disponibilidad.filter((d) => d.nivel === NIVELES.REDUCIDA).length,
      pendientes_por_confirmar: pendientes.length,
      propuestas_sin_respuesta: propuestas.length,
    },
    disponibilidad,
    pendientes_por_confirmar: pendientes.map((c) => ({
      id: c.id,
      fecha: c.fecha,
      hora: c.hora,
      estado: c.estado,
      mascota: c.mascota?.nombre || '—',
      servicio: c.servicio?.nombre || '—',
      propuesta: null,
    })),
    propuestas_sin_respuesta: propuestas.map((c) => ({
      id: c.id,
      fecha: c.fecha,
      hora: c.hora,
      estado: c.estado,
      mascota: c.mascota?.nombre || '—',
      servicio: c.servicio?.nombre || '—',
      propuesta: c.fecha_propuesta
        ? { fecha: c.fecha_propuesta, hora: c.hora_propuesta }
        : null,
    })),
  };
}

async function reporteAtenciones(query) {
  const { desde, hasta, agrupar } = validarFiltrosReporte(query);

  const atenciones = await Atencion.findAll({
    where: { fecha: { [Op.between]: [desde, hasta] } },
    include: [{ model: Usuario, as: 'registrador', attributes: ['id', 'nombre'] }],
    order: [['fecha', 'ASC']],
  });

  const mascotasUnicas = new Set(atenciones.map((a) => a.mascota_id));
  const mapaRegistradores = new Map();

  for (const a of atenciones) {
    const reg = a.registrador;
    if (!reg) continue;
    const actual = mapaRegistradores.get(reg.id) || { id: reg.id, nombre: reg.nombre, total: 0 };
    actual.total += 1;
    mapaRegistradores.set(reg.id, actual);
  }

  return {
    periodo: { desde, hasta, agrupar },
    total: atenciones.length,
    mascotas_atendidas: mascotasUnicas.size,
    serie: construirSerie(atenciones.map((a) => a.fecha), agrupar),
    por_registrador: Array.from(mapaRegistradores.values()).sort((a, b) => b.total - a.total),
  };
}

async function reportePacientesNuevos(query) {
  const { desde, hasta, agrupar } = validarFiltrosReporte(query);

  const mascotas = await Mascota.findAll({
    where: {
      createdAt: {
        [Op.between]: [new Date(`${desde}T00:00:00Z`), new Date(`${hasta}T23:59:59Z`)],
      },
    },
    attributes: ['especie', 'createdAt'],
    order: [['createdAt', 'ASC']],
    raw: true,
  });

  const fechasRegistro = mascotas.map((m) => new Date(m.createdAt).toISOString().slice(0, 10));
  const mapaEspecies = new Map();
  for (const m of mascotas) {
    const esp = m.especie || 'Otra';
    mapaEspecies.set(esp, (mapaEspecies.get(esp) || 0) + 1);
  }

  return {
    periodo: { desde, hasta, agrupar },
    definicion: 'Paciente nuevo = mascota registrada en el período.',
    total: mascotas.length,
    serie: construirSerie(fechasRegistro, agrupar),
    por_especie: Array.from(mapaEspecies.entries())
      .map(([especie, total]) => ({ especie, total }))
      .sort((a, b) => b.total - a.total),
  };
}

async function reporteCitas(query, rolUsuario) {
  const { desde, hasta, agrupar } = validarFiltrosReporte(query);
  const esAdmin = rolUsuario === 'administrador';

  const citas = await Cita.findAll({
    where: { fecha: { [Op.between]: [desde, hasta] } },
    include: [{ model: Servicio, as: 'servicio', attributes: ['id', 'codigo', 'nombre'] }],
    order: [['fecha', 'ASC']],
  });

  const porEstado = {
    Pendiente: 0, Confirmada: 0, Propuesta: 0, Completada: 0, Cancelada: 0,
  };
  const mapaServicios = new Map();
  let ingresosCompletadas = 0;

  for (const c of citas) {
    if (ESTADOS_TODOS.includes(c.estado)) {
      porEstado[c.estado] += 1;
    }

    const monto = Number(c.precio_final) || 0;
    if (c.estado === 'Completada') {
      ingresosCompletadas += monto;
    }

    if (c.estado !== 'Cancelada' && c.servicio) {
      const clave = c.servicio.codigo || String(c.servicio.id);
      const actual = mapaServicios.get(clave) || {
        codigo: c.servicio.codigo,
        nombre: c.servicio.nombre,
        total: 0,
        ingresos: 0,
      };
      actual.total += 1;
      if (c.estado === 'Completada') actual.ingresos += monto;
      mapaServicios.set(clave, actual);
    }
  }

  const porServicio = Array.from(mapaServicios.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)
    .map(({ codigo, nombre, total, ingresos }) => (
      esAdmin ? { codigo, nombre, total, ingresos } : { codigo, nombre, total }
    ));

  const respuesta = {
    periodo: { desde, hasta, agrupar },
    total: citas.length,
    por_estado: porEstado,
    serie: construirSerie(citas.map((c) => c.fecha), agrupar),
    por_servicio: porServicio,
  };

  if (esAdmin) {
    respuesta.ingresos_completadas = ingresosCompletadas;
    respuesta.nota_ingresos = 'Suma de precio_final de las citas Completadas del período.';
  }

  return respuesta;
}

module.exports = {
  obtenerResumen,
  obtenerItemsCriticos,
  reporteAtenciones,
  reportePacientesNuevos,
  reporteCitas,
};