const express = require("express");

const {
  inscribirse,
  misInscripciones,
  cancelarInscripcion,
} = require("../controllers/inscriptionController");

const verificarToken = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verificarToken);

router.get("/mis-inscripciones", misInscripciones);

router.post("/eventos/:id", inscribirse);

router.patch("/:id/cancelar", cancelarInscripcion);

module.exports = router;
