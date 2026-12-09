const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/CitasController');
const { verificarToken, permitirRoles } = require('../middleware/AuthMiddleware');

const soloPersonal = permitirRoles('administrador', 'recepcionista');
const soloDuenio = permitirRoles('dueno_mascota');

/**
 * @swagger
 * /api/v1/citas/ocupadas:
 *   get:
 *     summary: Bloques horarios ocupados (público; solo fecha y hora, sin datos personales)
 *     tags: [Citas]
 *     responses:
 *       200: { description: "Lista de { fecha, hora } de citas Pendientes, Confirmadas y horarios propuestos" }
 */
router.get('/ocupadas', ctrl.listarOcupadas);

/**
 * @swagger
 * /api/v1/citas/disponibilidad:
 *   get:
 *     summary: Nivel de disponibilidad de los próximos 7 días (público; sin datos personales)
 *     description: "Desde hoy (hora de Chile). El nivel sale de los bloques de 30 min libres del horario de atención: Normal (50% o más libres), Reducida (20% a menos de 50%), Crítica (menos de 20% pero con algún bloque libre) y Sin disponibilidad (ningún bloque libre o clínica cerrada). Las urgencias, que se atienden a cualquier hora, no se cuentan."
 *     tags: [Citas]
 *     responses:
 *       200:
 *         description: "Lista de 7 días con su nivel"
 *         content:
 *           application/json:
 *             example: [{ "fecha": "2026-12-10", "nivel": "Normal", "libres": 14, "capacidad": 20 }, { "fecha": "2026-12-13", "nivel": "Sin disponibilidad", "libres": 0, "capacidad": 0 }]
 */
router.get('/disponibilidad', ctrl.disponibilidad);

/**
 * @swagger
 * /api/v1/citas:
 *   get:
 *     summary: Listar citas (el dueño ve las de sus mascotas; recepcionista y administrador, todas)
 *     tags: [Citas]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: "Citas ordenadas por fecha y hora descendente; las que tienen propuesta traen el campo propuesta" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *   post:
 *     summary: Solicitar una cita (nace Pendiente; el precio final incluye el recargo si aplica)
 *     tags: [Citas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "mascota_nombre": "Rocky", "especie": "Perro", "servicio_codigo": "SV001", "fecha": "2026-12-15", "hora": "10:00", "motivo": "Control anual" }
 *     responses:
 *       201: { description: "Cita creada en estado Pendiente" }
 *       400: { description: "Datos inválidos, fecha pasada, bloque no válido o fuera de horario" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       404: { description: "Servicio no encontrado" }
 *       409: { description: "Ya existe una cita en ese horario" }
 */
router.get('/', verificarToken, ctrl.listar);
router.post('/', verificarToken, ctrl.crear);

/**
 * @swagger
 * /api/v1/citas/{id}/estado:
 *   patch:
 *     summary: Cambiar el estado de una cita (recepcionista y administrador)
 *     description: "Pendiente pasa a Confirmada o Cancelada; Confirmada a Completada o Cancelada; Propuesta a Cancelada. Para proponer otro horario usa POST /citas/{id}/propuesta."
 *     tags: [Citas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "estado": "Confirmada" }
 *     responses:
 *       200: { description: "Cita actualizada" }
 *       400: { description: "Estado o identificador inválido" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Cita no encontrada" }
 *       409: { description: "Transición no permitida o ya hay otra cita confirmada en ese bloque" }
 */

/**
 * @swagger
 * /api/v1/citas/{id}:
 *   get:
 *     summary: Comprobante de una cita (el dueño solo las suyas; recepcionista y administrador, todas)
 *     description: "Devuelve el identificador del comprobante (C-000012), fecha, hora, estado, mascota, servicio, dueño, precio_final, la propuesta de horario si existe y las fechas de registro. Se puede consultar las veces que se quiera."
 *     tags: [Citas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     responses:
 *       200: { description: "Comprobante de la cita" }
 *       400: { description: "Identificador inválido" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "La cita pertenece a otro dueño" }
 *       404: { description: "Cita no encontrada" }
 */
router.get('/:id', verificarToken, ctrl.obtener);

router.patch('/:id/estado', verificarToken, soloPersonal, ctrl.cambiarEstado);

/**
 * @swagger
 * /api/v1/citas/{id}/propuesta:
 *   post:
 *     summary: Proponer otro horario para una cita (recepcionista y administrador)
 *     description: "La cita pasa a estado Propuesta y el horario propuesto queda reservado hasta que el dueño responda. Se puede proponer sobre una cita Pendiente, Confirmada o con una propuesta anterior."
 *     tags: [Citas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "fecha": "2026-12-16", "hora": "11:30", "nota": "Ese día el veterinario no atiende en la mañana" }
 *     responses:
 *       200: { description: "Cita en estado Propuesta, con el objeto propuesta" }
 *       400: { description: "Datos inválidos, horario pasado, fuera de horario o igual al actual" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Cita no encontrada" }
 *       409: { description: "La cita no se puede reagendar (Completada o Cancelada) o el horario está ocupado" }
 */
router.post('/:id/propuesta', verificarToken, soloPersonal, ctrl.proponerHorario);

/**
 * @swagger
 * /api/v1/citas/{id}/respuesta:
 *   patch:
 *     summary: El dueño acepta o rechaza la propuesta de horario (solo dueño de la cita)
 *     description: "aceptar deja la cita Confirmada en el nuevo horario; rechazar la deja Cancelada."
 *     tags: [Citas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "respuesta": "aceptar" }
 *     responses:
 *       200: { description: "Cita actualizada" }
 *       400: { description: "La respuesta debe ser aceptar o rechazar" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente o la cita es de otro dueño" }
 *       404: { description: "Cita no encontrada" }
 *       409: { description: "No hay propuesta pendiente, venció o el horario ya fue ocupado" }
 */
router.patch('/:id/respuesta', verificarToken, soloDuenio, ctrl.responderPropuesta);

module.exports = router;