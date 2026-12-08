const authService = require('../services/AuthService');
const usuariosService = require('../services/UsuariosService');

const registrar = async (req, res) => {
  const datos = await authService.registrar(req.body);
  res.status(201).json(datos);
};

const login = async (req, res) => {
  const resultado = await authService.login(req.body);
  res.status(200).json(resultado);
};

const me = async (req, res) => {
  const usuario = await authService.obtenerPerfil(req.usuario.sub);
  res.status(200).json({ usuario });
};


const actualizarMe = async (req, res) => {
  const u = await usuariosService.modificar(req.usuario, req.usuario.sub, req.body);
  res.status(200).json({
    usuario: { id: u.id, nombre: u.nombre, email: u.email, telefono: u.telefono, rol: u.rol },
  });
};

module.exports = { registrar, login, me, actualizarMe };