const express = require("express");
const {
  limiteLogin,
  limiteRegistro,
} = require("../middleware/securityMiddleware");
const {
  registrar,
  login,
  obtenerPerfil,
} = require("../controllers/authController");

const verificarToken = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", limiteRegistro, registrar);
router.post("/login", limiteLogin, login);
router.get("/me", verificarToken, obtenerPerfil);

module.exports = router;
