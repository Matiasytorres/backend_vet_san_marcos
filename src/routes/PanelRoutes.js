const express = require('express');
const panelController = require('../controllers/PanelController');
const authMiddleware = require('../middleware/AuthMiddleware');

const router = express.Router();

const autenticar = authMiddleware.autenticar || authMiddleware.verificarToken;
const permitirRoles = authMiddleware.requerirRol || authMiddleware.permitirRoles || authMiddleware.autorizar;

const soloPersonal = [autenticar, permitirRoles('administrador', 'recepcionista')];

router.get('/resumen', ...soloPersonal, panelController.resumen);
router.get('/items-criticos', ...soloPersonal, panelController.itemsCriticos);
router.get('/reportes/atenciones', ...soloPersonal, panelController.atenciones);
router.get('/reportes/pacientes-nuevos', ...soloPersonal, panelController.pacientesNuevos);
router.get('/reportes/citas', ...soloPersonal, panelController.citas);

module.exports = router;