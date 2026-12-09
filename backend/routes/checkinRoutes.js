const express = require("express");

const {
  validarEntrada,
  obtenerHistorial,
} = require("../controllers/checkinController");

const verificarToken = require("../middleware/authMiddleware");

const permitirRoles = require("../middleware/roleMiddleware");

const router = express.Router();

// Validar una entrada QR
router.post(
  "/validar",
  verificarToken,
  permitirRoles("organizador", "admin"),
  validarEntrada,
);

// Consultar historial de un evento
router.get(
  "/eventos/:id/historial",
  verificarToken,
  permitirRoles("organizador", "admin"),
  obtenerHistorial,
);

module.exports = router;
