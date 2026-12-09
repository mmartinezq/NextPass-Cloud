const express = require("express");

const {
  obtenerEstadisticas,
  listarUsuarios,
  cambiarRolUsuario,
  listarTodosEventos,
} = require("../controllers/adminController");

const verificarToken = require("../middleware/authMiddleware");
const permitirRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// TODAS LAS RUTAS REQUIEREN SER ADMINISTRADOR
router.use(verificarToken, permitirRoles("admin"));

// CONSULTAR ESTADÍSTICAS GLOBALES
router.get("/estadisticas", obtenerEstadisticas);

// LISTAR USUARIOS REGISTRADOS
router.get("/usuarios", listarUsuarios);

// CAMBIAR ROL DE UN USUARIO
router.patch("/usuarios/:id/rol", cambiarRolUsuario);

// LISTAR TODOS LOS EVENTOS
router.get("/eventos", listarTodosEventos);

module.exports = router;
