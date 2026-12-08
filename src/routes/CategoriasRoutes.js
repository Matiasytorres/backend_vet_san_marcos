const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/CategoriasController');
const { verificarToken, soloAdmin } = require('../middleware/AuthMiddleware');

/**
 * @swagger
 * /api/v1/categorias:
 *   get:
 *     summary: Listar categorías con la cantidad de servicios de cada una (público)
 *     tags: [Categorías]
 *     responses:
 *       200: { description: "Lista de categorías ordenada por nombre" }
 *   post:
 *     summary: Crear una categoría (solo administrador)
 *     tags: [Categorías]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "nombre": "Imágenes", "descripcion": "Radiografías y ecografías" }
 *     responses:
 *       201: { description: "Categoría creada" }
 *       400: { description: "Datos inválidos (detalles en el cuerpo)" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       409: { description: "Ya existe una categoría con ese nombre" }
 */
router.get('/', ctrl.listar);
router.post('/', verificarToken, soloAdmin, ctrl.crear);

/**
 * @swagger
 * /api/v1/categorias/{id}:
 *   parameters:
 *     - { in: path, name: id, required: true, schema: { type: integer }, example: 1 }
 *   put:
 *     summary: Modificar una categoría (solo administrador)
 *     tags: [Categorías]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example: { "nombre": "Exámenes", "descripcion": "Laboratorio e imágenes" }
 *     responses:
 *       200: { description: "Categoría actualizada" }
 *       400: { description: "Datos o identificador inválidos" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Categoría no encontrada" }
 *       409: { description: "Ya existe una categoría con ese nombre" }
 *   delete:
 *     summary: Eliminar una categoría sin servicios (solo administrador)
 *     tags: [Categorías]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204: { description: "Categoría eliminada" }
 *       401: { description: "Token ausente, alterado o vencido" }
 *       403: { description: "Rol insuficiente" }
 *       404: { description: "Categoría no encontrada" }
 *       409: { description: "Tiene servicios asociados" }
 */
router.put('/:id', verificarToken, soloAdmin, ctrl.actualizar);
router.delete('/:id', verificarToken, soloAdmin, ctrl.eliminar);

module.exports = router;