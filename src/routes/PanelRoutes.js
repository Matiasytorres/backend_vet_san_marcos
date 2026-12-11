const express = require('express');
const panelController = require('../controllers/PanelController');
const authMiddleware = require('../middleware/AuthMiddleware');

const router = express.Router();

const autenticar = authMiddleware.autenticar || authMiddleware.verificarToken;
const permitirRoles = authMiddleware.requerirRol || authMiddleware.permitirRoles || authMiddleware.autorizar;

const soloPersonal = [autenticar, permitirRoles('administrador', 'recepcionista')];

/**
 * @swagger
 * tags:
 *   name: Panel
 *   description: Indicadores operativos y reportes de gestión (administrador y recepcionista)
 */

/**
 * @swagger
 * /api/v1/panel/resumen:
 *   get:
 *     summary: Obtener resumen de KPIs operativos de la clínica
 *     tags: [Panel]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Resumen de citas, disponibilidad, pacientes, catálogo y usuarios
 *       401:
 *         description: No autenticado
 *       403:
 *         description: Sin permisos (solo administrador o recepcionista)
 */
router.get('/resumen', ...soloPersonal, panelController.resumen);

/**
 * @swagger
 * /api/v1/panel/items-criticos:
 *   get:
 *     summary: Obtener días con disponibilidad crítica y citas pendientes o propuestas sin respuesta
 *     tags: [Panel]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: dias
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 30
 *           default: 14
 *         description: Ventana de días hacia adelante a evaluar (1 a 30)
 *     responses:
 *       200:
 *         description: Listado de alertas de disponibilidad, pendientes y propuestas
 *       400:
 *         description: Parámetro dias inválido
 *       401:
 *         description: No autenticado
 *       403:
 *         description: Sin permisos
 */
router.get('/items-criticos', ...soloPersonal, panelController.itemsCriticos);

/**
 * @swagger
 * /api/v1/panel/reportes/atenciones:
 *   get:
 *     summary: Reporte de atenciones médicas realizadas en un período
 *     tags: [Panel]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: desde
 *         schema:
 *           type: string
 *           format: date
 *         description: Fecha inicial (AAAA-MM-DD)
 *       - in: query
 *         name: hasta
 *         schema:
 *           type: string
 *           format: date
 *         description: Fecha final (AAAA-MM-DD)
 *       - in: query
 *         name: agrupar
 *         schema:
 *           type: string
 *           enum: [dia, semana, mes]
 *           default: dia
 *         description: Agrupación temporal de la serie
 *     responses:
 *       200:
 *         description: Totales, serie temporal y desglose por profesional
 *       400:
 *         description: Filtros de fecha o agrupación inválidos
 *       401:
 *         description: No autenticado
 *       403:
 *         description: Sin permisos
 */
router.get('/reportes/atenciones', ...soloPersonal, panelController.atenciones);

/**
 * @swagger
 * /api/v1/panel/reportes/pacientes-nuevos:
 *   get:
 *     summary: Reporte de mascotas nuevas registradas en un período
 *     tags: [Panel]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: desde
 *         schema:
 *           type: string
 *           format: date
 *         description: Fecha inicial (AAAA-MM-DD)
 *       - in: query
 *         name: hasta
 *         schema:
 *           type: string
 *           format: date
 *         description: Fecha final (AAAA-MM-DD)
 *       - in: query
 *         name: agrupar
 *         schema:
 *           type: string
 *           enum: [dia, semana, mes]
 *           default: dia
 *         description: Agrupación temporal de la serie
 *     responses:
 *       200:
 *         description: Total de pacientes nuevos, serie temporal y desglose por especie
 *       400:
 *         description: Filtros de fecha o agrupación inválidos
 *       401:
 *         description: No autenticado
 *       403:
 *         description: Sin permisos
 */
router.get('/reportes/pacientes-nuevos', ...soloPersonal, panelController.pacientesNuevos);

/**
 * @swagger
 * /api/v1/panel/reportes/citas:
 *   get:
 *     summary: Reporte de citas por estado, servicio e ingresos (montos solo para administrador)
 *     tags: [Panel]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: desde
 *         schema:
 *           type: string
 *           format: date
 *         description: Fecha inicial (AAAA-MM-DD)
 *       - in: query
 *         name: hasta
 *         schema:
 *           type: string
 *           format: date
 *         description: Fecha final (AAAA-MM-DD)
 *       - in: query
 *         name: agrupar
 *         schema:
 *           type: string
 *           enum: [dia, semana, mes]
 *           default: dia
 *         description: Agrupación temporal de la serie
 *     responses:
 *       200:
 *         description: Resumen de citas, top 10 servicios e ingresos (si es administrador)
 *       400:
 *         description: Filtros de fecha o agrupación inválidos
 *       401:
 *         description: No autenticado
 *       403:
 *         description: Sin permisos
 */
router.get('/reportes/citas', ...soloPersonal, panelController.citas);

module.exports = router;