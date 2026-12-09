const { Op } = require('sequelize');
const { sequelize, Cita, Mascota, Servicio, Usuario } = require('../models/index');
const { ErrorHttp } = require('../utils/errores');
const { ahoraEnChile, estaFueraDeHorario } = require('../utils/horario');
const { calcularDisponibilidad } = require('../utils/disponibilidad');
const {
  RECARGO_FUERA_DE_HORARIO, calcularPrecioServicio, tieneRecargoFueraDeHorario,
} = require('../utils/precios');
const {
  lanzarSiHayErrores, textoEntre, opcion, fechaValida, horaValida,
} = require('../dto/reglas');

const ESPECIES = ['Perro', 'Gato', 'Conejo', 'Ave'];
const ESTADOS = ['Pendiente', 'Confirmada', 'Propuesta', 'Completada', 'Cancelada'];

// Estado actual -> estados a los que puede pasar con PATCH /citas/:id/estado (RN-03).
// 'Propuesta' no es destino de este cambio: se llega con POST /citas/:id/propuesta.
const TRANSICIONES = {
  Pendiente: ['Confirmada', 'Cancelada'],
  Confirmada: ['Completada', 'Cancelada'],
  Propuesta: ['Cancelada'],
  Completada: [],
  Cancelada: [],
};

const recorte = (hora) => String(hora).slice(0, 5);

const aDto = (c) => ({
  id: c.id,
  fecha: c.fecha,
  hora: c.hora,
  estado: c.estado,
  motivo: c.motivo,
  precio_final: c.precio_final,
  mascota: c.mascota ? { id: c.mascota.id, nombre: c.mascota.nombre, especie: c.mascota.especie } : null,
  servicio: c.servicio ? { id: c.servicio.id, codigo: c.servicio.codigo, nombre: c.servicio.nombre } : null,
  propuesta: c.estado === 'Propuesta' && c.propuesta_fecha
    ? { fecha: c.propuesta_fecha, hora: c.propuesta_hora, nota: c.propuesta_nota }
    : null,
});

// usuario_id solo se usa para comprobar el dueño; el DTO no lo expone
const incluir = [
  { model: Mascota, as: 'mascota', attributes: ['id', 'nombre', 'especie', 'usuario_id'] },
  { model: Servicio, as: 'servicio', attributes: ['id', 'codigo', 'nombre'] },
];

// Para el comprobante: además del dueño y la duración del servicio
const incluirDetalle = [
  {
    model: Mascota,
    as: 'mascota',
    attributes: ['id', 'nombre', 'especie', 'usuario_id'],
    include: [{ model: Usuario, as: 'duenio', attributes: ['id', 'nombre'] }],
  },
  { model: Servicio, as: 'servicio', attributes: ['id', 'codigo', 'nombre', 'duracion'] },
];

// Comprobante: la cita con su identificador, el dueño y las fechas de registro
const aComprobanteDto = (c) => ({
  ...aDto(c),
  comprobante: `C-${String(c.id).padStart(6, '0')}`,
  servicio: {
    id: c.servicio.id,
    codigo: c.servicio.codigo,
    nombre: c.servicio.nombre,
    duracion: c.servicio.duracion,
  },
  duenio: c.mascota.duenio ? { id: c.mascota.duenio.id, nombre: c.mascota.duenio.nombre } : null,
  solicitada_el: c.createdAt,
  actualizada_el: c.updatedAt,
});

function leerId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) throw new ErrorHttp(400, 'El identificador no es válido.');
  return id;
}

const buscarCita = async (id) => Cita.findByPk(id, { include: incluir });

// RN-01: devuelve el mensaje de error de agenda, o '' si la fecha y hora son válidas.
// La consulta de urgencia (la que tiene recargo) puede pedirse fuera de horario; el resto no.
const errorDeAgenda = (servicio, fecha, hora) => {
  const ahora = ahoraEnChile();
  if (fecha < ahora.fecha || (fecha === ahora.fecha && hora <= ahora.hora)) {
    return 'La fecha y hora de la cita ya pasaron.';
  }
  if (!['00', '30'].includes(hora.slice(3))) {
    return 'Las citas se agendan en bloques de 30 minutos (HH:00 o HH:30).';
  }
  if (estaFueraDeHorario(fecha, hora) && !tieneRecargoFueraDeHorario(servicio)) {
    return 'Ese horario está fuera de la atención (lunes a viernes 09:00-19:00, sábado 09:00-14:00, domingo cerrado).';
  }
  return '';
};

// Un bloque está ocupado si lo tiene una cita Pendiente o Confirmada, o si es el horario
// propuesto de una cita en estado Propuesta (queda reservado mientras el dueño responde).
// El horario original de una cita con propuesta se considera libre.
async function horarioOcupado(fecha, hora, exceptoId) {
  const ocupa = await Cita.findOne({
    where: {
      ...(exceptoId ? { id: { [Op.ne]: exceptoId } } : {}),
      [Op.or]: [
        { fecha, hora, estado: { [Op.in]: ['Pendiente', 'Confirmada'] } },
        { propuesta_fecha: fecha, propuesta_hora: hora, estado: 'Propuesta' },
      ],
    },
  });
  return Boolean(ocupa);
}

const listar = async (actor) => {
  const where = actor.rol === 'dueno_mascota'
    ? { '$mascota.usuario_id$': actor.sub }
    : {};
  const citas = await Cita.findAll({
    where,
    include: incluir,
    order: [['fecha', 'DESC'], ['hora', 'DESC']],
  });
  return citas.map(aDto);
};

// Comprobante de una cita: el dueño solo las suyas; recepcionista y administrador, todas
const obtener = async (actor, idTexto) => {
  const id = leerId(idTexto);
  const cita = await Cita.findByPk(id, { include: incluirDetalle });
  if (!cita) throw new ErrorHttp(404, 'Cita no encontrada.');
  if (actor.rol === 'dueno_mascota' && cita.mascota.usuario_id !== actor.sub) {
    throw new ErrorHttp(403, 'No tienes permiso para ver esta cita.');
  }
  return aComprobanteDto(cita);
};

// Historial de citas de un usuario. Lo ve el personal (cualquiera) y el propio usuario.
// Incluye citas de mascotas ya eliminadas: el historial se conserva.
const listarPorUsuario = async (actor, idTexto) => {
  const id = leerId(idTexto);
  if (actor.rol === 'dueno_mascota' && actor.sub !== id) {
    throw new ErrorHttp(403, 'No tienes permiso para ver el historial de este usuario.');
  }

  const usuario = await Usuario.findByPk(id, {
    attributes: ['id', 'nombre', 'email', 'rol', 'activo'],
  });
  if (!usuario) throw new ErrorHttp(404, 'Usuario no encontrado.');

  const citas = await Cita.findAll({
    where: { '$mascota.usuario_id$': id },
    include: incluir,
    order: [['fecha', 'DESC'], ['hora', 'DESC']],
  });
  const dtos = citas.map(aDto);

  return {
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      activo: usuario.activo,
    },
    resumen: {
      total: dtos.length,
      por_estado: Object.fromEntries(
        ESTADOS.map((e) => [e, dtos.filter((c) => c.estado === e).length])
      ),
    },
    citas: dtos,
  };
};

const crear = async (actor, { mascota_nombre, especie, servicio_codigo, fecha, hora, motivo } = {}) => {
  lanzarSiHayErrores([
    textoEntre(mascota_nombre, 'El nombre de la mascota', 1, 60),
    opcion(especie, 'La especie', ESPECIES),
    textoEntre(servicio_codigo, 'El servicio', 1, 20),
    fechaValida(fecha),
    horaValida(hora),
    textoEntre(motivo ?? '', 'El motivo', 0, 300),
  ]);

  const servicio = await Servicio.findOne({ where: { codigo: servicio_codigo } });
  if (!servicio) throw new ErrorHttp(404, 'Servicio no encontrado.');

  lanzarSiHayErrores([errorDeAgenda(servicio, fecha, hora)]);

  if (await horarioOcupado(fecha, hora)) {
    throw new ErrorHttp(409, 'Ya existe una cita en ese horario. Elige otra hora.');
  }

  // Mascota y cita se guardan juntas: si falla una, no queda la otra a medias
  const cita = await sequelize.transaction(async (t) => {
    let mascota = await Mascota.findOne({
      where: { nombre: mascota_nombre.trim(), usuario_id: actor.sub, activo: true },
      transaction: t,
    });
    if (!mascota) {
      mascota = await Mascota.create({
        nombre: mascota_nombre.trim(),
        especie,
        usuario_id: actor.sub,
      }, { transaction: t });
    }

    return Cita.create({
      fecha,
      hora,
      estado: 'Pendiente',
      motivo: motivo?.trim() || '',
      // RN-05: el recargo lo calcula el servidor con la fecha y hora de la cita
      precio_final: calcularPrecioServicio(servicio, fecha, hora),
      mascota_id: mascota.id,
      servicio_id: servicio.id,
    }, { transaction: t });
  });

  return aDto(await buscarCita(cita.id));
};

const cambiarEstado = async (actor, idTexto, estado) => {
  const id = leerId(idTexto);
  if (!ESTADOS.includes(estado)) {
    throw new ErrorHttp(400, `Estado inválido. Usa: ${ESTADOS.join(', ')}`);
  }
  if (estado === 'Propuesta') {
    throw new ErrorHttp(400, 'Para proponer otro horario usa POST /citas/:id/propuesta.');
  }

  const cita = await buscarCita(id);
  if (!cita) throw new ErrorHttp(404, 'Cita no encontrada.');

  // Solo admin/recepcionista puede confirmar o completar
  if (['Confirmada', 'Completada'].includes(estado) && actor.rol === 'dueno_mascota') {
    throw new ErrorHttp(403, 'No tienes permiso para ese cambio de estado.');
  }

  if (!TRANSICIONES[cita.estado].includes(estado)) {
    throw new ErrorHttp(409, `No se puede cambiar una cita de ${cita.estado} a ${estado}.`);
  }

  // RN-04: dos citas confirmadas no pueden compartir horario (el índice único de la BD lo respalda)
  if (estado === 'Confirmada') {
    const otra = await Cita.findOne({
      where: { fecha: cita.fecha, hora: cita.hora, estado: 'Confirmada', id: { [Op.ne]: cita.id } },
    });
    if (otra) throw new ErrorHttp(409, 'Ya hay otra cita confirmada en ese horario.');
  }

  await cita.update(
    estado === 'Cancelada'
      ? { estado, propuesta_fecha: null, propuesta_hora: null, propuesta_nota: null }
      : { estado }
  );
  return aDto(await buscarCita(cita.id));
};

// Recepción propone otro horario. La cita pasa a Propuesta hasta que el dueño responda.
const proponerHorario = async (actor, idTexto, { fecha, hora, nota } = {}) => {
  const id = leerId(idTexto);
  lanzarSiHayErrores([
    fechaValida(fecha),
    horaValida(hora),
    textoEntre(nota ?? '', 'La nota', 0, 300),
  ]);

  const cita = await buscarCita(id);
  if (!cita) throw new ErrorHttp(404, 'Cita no encontrada.');
  if (!['Pendiente', 'Confirmada', 'Propuesta'].includes(cita.estado)) {
    throw new ErrorHttp(409, `No se puede reagendar una cita ${cita.estado}.`);
  }

  lanzarSiHayErrores([
    errorDeAgenda(cita.servicio, fecha, hora),
    fecha === cita.fecha && hora === recorte(cita.hora)
      ? 'El nuevo horario es igual al horario actual de la cita.'
      : '',
  ]);

  if (await horarioOcupado(fecha, hora, cita.id)) {
    throw new ErrorHttp(409, 'Ese horario ya está ocupado. Propón otro.');
  }

  await cita.update({
    estado: 'Propuesta',
    propuesta_fecha: fecha,
    propuesta_hora: hora,
    propuesta_nota: nota?.trim() || null,
  });
  return aDto(await buscarCita(cita.id));
};

// El dueño acepta (la cita queda Confirmada en el nuevo horario) o rechaza (queda Cancelada)
const responderPropuesta = async (actor, idTexto, respuesta) => {
  const id = leerId(idTexto);
  lanzarSiHayErrores([opcion(respuesta, 'La respuesta', ['aceptar', 'rechazar'])]);

  const cita = await buscarCita(id);
  if (!cita) throw new ErrorHttp(404, 'Cita no encontrada.');
  if (cita.mascota.usuario_id !== actor.sub) {
    throw new ErrorHttp(403, 'No tienes permiso para responder esta propuesta.');
  }
  if (cita.estado !== 'Propuesta') {
    throw new ErrorHttp(409, 'La cita no tiene una propuesta de horario pendiente.');
  }

  if (respuesta === 'rechazar') {
    await cita.update({
      estado: 'Cancelada', propuesta_fecha: null, propuesta_hora: null, propuesta_nota: null,
    });
    return aDto(await buscarCita(cita.id));
  }

  const nuevaFecha = cita.propuesta_fecha;
  const nuevaHora = recorte(cita.propuesta_hora);
  const servicio = await Servicio.findByPk(cita.servicio_id);

  // La propuesta pudo vencer mientras el dueño decidía
  const error = errorDeAgenda(servicio, nuevaFecha, nuevaHora);
  if (error) throw new ErrorHttp(409, `La propuesta ya no está disponible. ${error}`);
  if (await horarioOcupado(nuevaFecha, nuevaHora, cita.id)) {
    throw new ErrorHttp(409, 'El horario propuesto ya fue ocupado. Pide otra propuesta.');
  }

  // Si cambia el recargo por horario (solo urgencia), se ajusta sobre el precio ya cotizado
  let precio = cita.precio_final;
  if (tieneRecargoFueraDeHorario(servicio)) {
    const antes = estaFueraDeHorario(cita.fecha, cita.hora) ? RECARGO_FUERA_DE_HORARIO : 0;
    const despues = estaFueraDeHorario(nuevaFecha, nuevaHora) ? RECARGO_FUERA_DE_HORARIO : 0;
    precio = precio - antes + despues;
  }

  await cita.update({
    fecha: nuevaFecha,
    hora: nuevaHora,
    estado: 'Confirmada',
    precio_final: precio,
    propuesta_fecha: null,
    propuesta_hora: null,
    propuesta_nota: null,
  });
  return aDto(await buscarCita(cita.id));
};

const listarOcupadas = async () => {
  const citas = await Cita.findAll({
    where: { estado: { [Op.in]: ['Pendiente', 'Confirmada', 'Propuesta'] } },
    attributes: ['fecha', 'hora', 'estado', 'propuesta_fecha', 'propuesta_hora'],
  });
  return citas.map((c) => (c.estado === 'Propuesta'
    ? { fecha: c.propuesta_fecha, hora: c.propuesta_hora }
    : { fecha: c.fecha, hora: c.hora }));
};

// Nivel de disponibilidad de cada uno de los próximos días (público)
const disponibilidad = async () => calcularDisponibilidad(await listarOcupadas());

module.exports = {
  listar, obtener, listarPorUsuario, crear, cambiarEstado,
  proponerHorario, responderPropuesta, listarOcupadas, disponibilidad,
};