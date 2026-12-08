const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/MascotasController');
const { verificarToken, permitirRoles } = require('../middleware/AuthMiddleware');

const soloPersonal = permitirRoles('administrador', 'recepcionista');

/**
 * @swagger
 * /api/v1/mascotas:
 *   get:
 *     summary: Listar mascotas (el dueño ve las suyas; recepcionista y administrador ven todas)
 *     tags: [Mascotas]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: "Lista de mascotas activas con el nombre de su dueño" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *   post:
 *     summary: Registrar una mascota (el personal debe indicar usuario_id del dueño)
 *     tags: [Mascotas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "nombre": "Rocky", "especie": "Perro", "raza": "Golden Retriever", "fecha_nacimiento": "2022-03-15", "peso_kg": 28.5 }
 *     responses:
 *       201: { description: "Mascota creada" }
 *       400: { description: "Datos inválidos (detalles en el cuerpo)" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       404: { description: "Dueño no encontrado (solo cuando registra el personal)" }
 *       409: { description: "El dueño ya tiene una mascota con ese nombre" }
 */
router.get('/', verificarToken, ctrl.listar);
router.post('/', verificarToken, ctrl.crear);

/**
 * @swagger
 * /api/v1/mascotas/{id}:
 *   parameters:
 *     - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *   get:
 *     summary: Ver una mascota (el dueño solo las suyas; el personal cualquiera)
 *     tags: [Mascotas]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: "Datos de la mascota" }
 *       400: { description: "Identificador inválido" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "La mascota pertenece a otro dueño" }
 *       404: { description: "Mascota no encontrada" }
 *   put:
 *     summary: Modificar los datos de la mascota (reemplaza nombre, especie, raza, fecha de nacimiento y peso)
 *     tags: [Mascotas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "nombre": "Rocky", "especie": "Perro", "raza": "Golden Retriever", "fecha_nacimiento": "2022-03-15", "peso_kg": 29 }
 *     responses:
 *       200: { description: "Mascota actualizada" }
 *       400: { description: "Datos inválidos" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "La mascota pertenece a otro dueño" }
 *       404: { description: "Mascota no encontrada" }
 *       409: { description: "El dueño ya tiene una mascota con ese nombre" }
 *   delete:
 *     summary: Eliminar una mascota (eliminación lógica; conserva su historial)
 *     tags: [Mascotas]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204: { description: "Mascota eliminada" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "La mascota pertenece a otro dueño" }
 *       404: { description: "Mascota no encontrada" }
 *       409: { description: "Tiene citas pendientes o confirmadas" }
 */
router.get('/:id', verificarToken, ctrl.obtener);
router.put('/:id', verificarToken, ctrl.modificar);
router.delete('/:id', verificarToken, ctrl.eliminar);

/**
 * @swagger
 * /api/v1/mascotas/{id}/ficha:
 *   get:
 *     summary: Ficha clínica completa (datos, atenciones, vacunas con estado y resumen de alertas)
 *     tags: [Ficha clínica]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *     responses:
 *       200: { description: "Objeto con mascota, atenciones, vacunas y resumen_vacunas" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "La mascota pertenece a otro dueño" }
 *       404: { description: "Mascota no encontrada" }
 */
router.get('/:id/ficha', verificarToken, ctrl.obtenerFicha);

/**
 * @swagger
 * /api/v1/mascotas/{id}/atenciones:
 *   parameters:
 *     - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *   get:
 *     summary: Historial de atenciones de la mascota (más recientes primero)
 *     tags: [Ficha clínica]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: "Lista de atenciones" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "La mascota pertenece a otro dueño" }
 *       404: { description: "Mascota no encontrada" }
 *   post:
 *     summary: Registrar una atención (solo recepcionista y administrador)
 *     tags: [Ficha clínica]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "fecha": "2026-12-01", "motivo": "Rascado de orejas", "diagnostico": "Otitis leve", "medicamentos": "Gotas óticas cada 12 hrs por 7 días", "proximo_control": "2026-12-15" }
 *     responses:
 *       201: { description: "Atención registrada (fecha opcional, por defecto hoy)" }
 *       400: { description: "Datos inválidos (detalles en el cuerpo)" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Mascota no encontrada" }
 */
router.get('/:id/atenciones', verificarToken, ctrl.listarAtenciones);
router.post('/:id/atenciones', verificarToken, soloPersonal, ctrl.crearAtencion);

/**
 * @swagger
 * /api/v1/mascotas/{id}/vacunas:
 *   parameters:
 *     - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *   get:
 *     summary: Vacunas de la mascota con su estado (Al día, Próxima a vencer o Vencida)
 *     tags: [Ficha clínica]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: "Lista de vacunas" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "La mascota pertenece a otro dueño" }
 *       404: { description: "Mascota no encontrada" }
 *   post:
 *     summary: Registrar una vacuna (solo recepcionista y administrador)
 *     tags: [Ficha clínica]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "nombre": "Séxtuple canina", "fecha_aplicacion": "2026-11-20", "proxima_dosis": "2027-11-20" }
 *     responses:
 *       201: { description: "Vacuna registrada" }
 *       400: { description: "Datos inválidos (detalles en el cuerpo)" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Mascota no encontrada" }
 */
router.get('/:id/vacunas', verificarToken, ctrl.listarVacunas);
router.post('/:id/vacunas', verificarToken, soloPersonal, ctrl.crearVacuna);

module.exports = router;