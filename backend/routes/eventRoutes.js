const express = require("express");

const {
  listarEventos,
  obtenerMisEventos,
  crearEvento,
  obtenerEventoPorId,
  editarEvento,
  cancelarEvento,
} = require("../controllers/eventController");

const verificarToken = require("../middleware/authMiddleware");
const permitirRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// PÚBLICA: LISTAR EVENTOS PUBLICADOS
router.get("/", listarEventos);

// PROTEGIDA: CONSULTAR EVENTOS PROPIOS
router.get(
  "/mis-eventos",
  verificarToken,
  permitirRoles("organizador", "admin"),
  obtenerMisEventos,
);

// PÚBLICA: CONSULTAR EVENTO ESPECÍFICO
router.get("/:id", obtenerEventoPorId);

// PROTEGIDA: CREAR EVENTO
router.post(
  "/",
  verificarToken,
  permitirRoles("organizador", "admin"),
  crearEvento,
);

// PROTEGIDA: EDITAR EVENTO
router.put(
  "/:id",
  verificarToken,
  permitirRoles("organizador", "admin"),
  editarEvento,
);

// PROTEGIDA: CANCELAR EVENTO
router.patch(
  "/:id/cancelar",
  verificarToken,
  permitirRoles("organizador", "admin"),
  cancelarEvento,
);

module.exports = router;
