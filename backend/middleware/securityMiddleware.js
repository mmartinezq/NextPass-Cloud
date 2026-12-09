const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const seguridadHTTP = helmet();

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    message:
      "Demasiados intentos de inicio de sesión. Inténtalo nuevamente en 15 minutos.",
  },
});

const limiteRegistro = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Demasiados intentos de registro. Inténtalo nuevamente más tarde.",
  },
});

module.exports = {
  seguridadHTTP,
  limiteLogin,
  limiteRegistro,
};
