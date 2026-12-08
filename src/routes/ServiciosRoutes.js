const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ServiciosController');
const { verificarToken, soloAdmin } = require('../middleware/AuthMiddleware');

/**
 * @swagger
 * /api/v1/servicios:
 *   get:
 *     summary: Listar el catálogo de servicios (público), con filtro opcional por categoría
 *     tags: [Servicios]
 *     parameters:
 *       - { in: query, name: categoria_id, schema: { type: integer }, description: "Id de la categoría" }
 *       - { in: query, name: categoria, schema: { type: string }, description: "Nombre de la categoría (se ignora si viene categoria_id)" }
 *     responses:
 *       200: { description: "Lista de servicios ordenada por nombre, con categoria_id y categoria" }
 *       400: { description: "Filtro categoria_id inválido" }
 *   post:
 *     summary: Crear un servicio (solo administrador). Envía categoria_id o el nombre en categoria
 *     tags: [Servicios]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "nombre": "Baño medicado", "categoria_id": 6, "especie": "Perro", "duracion": "30 min", "precio": 20000, "observaciones": "" }
 *     responses:
 *       201: { description: "Servicio creado con código SRV-XXX" }
 *       400: { description: "Datos inválidos o categoría inexistente" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 */
router.get('/', ctrl.listar);
router.post('/', verificarToken, soloAdmin, ctrl.crear);

/**
 * @swagger
 * /api/v1/servicios/{id}:
 *   parameters:
 *     - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *   put:
 *     summary: Modificar un servicio (solo administrador)
 *     tags: [Servicios]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "nombre": "Baño medicado", "categoria_id": 6, "especie": "Perro", "duracion": "30 min", "precio": 22000, "observaciones": "" }
 *     responses:
 *       200: { description: "Servicio actualizado" }
 *       400: { description: "Datos inválidos o categoría inexistente" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Servicio no encontrado" }
 *   delete:
 *     summary: Eliminar un servicio (solo administrador)
 *     tags: [Servicios]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204: { description: "Servicio eliminado" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Servicio no encontrado" }
 *       409: { description: "Tiene citas asociadas" }
 */
router.put('/:id', verificarToken, soloAdmin, ctrl.actualizar);
router.delete('/:id', verificarToken, soloAdmin, ctrl.eliminar);

module.exports = router;