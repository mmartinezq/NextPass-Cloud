const pool = require("../db");

const permitirRoles = (...rolesPermitidos) => {
  return async (req, res, next) => {
    try {
      if (!req.usuario?.id) {
        return res.status(401).json({
          message: "Debes iniciar sesión",
        });
      }

      const resultado = await pool.query(
        `SELECT rol
         FROM usuarios
         WHERE id_usuario = $1`,
        [req.usuario.id],
      );

      if (resultado.rows.length === 0) {
        return res.status(401).json({
          message: "El usuario ya no existe",
        });
      }

      const rol = resultado.rows[0].rol;

      if (!rolesPermitidos.includes(rol)) {
        return res.status(403).json({
          message: "No tienes permisos para realizar esta acción",
        });
      }

      req.usuario.rol = rol;
      next();
    } catch (error) {
      console.error("Error de autorización:", error.message);

      return res.status(500).json({
        message: "Error al verificar los permisos",
      });
    }
  };
};

module.exports = permitirRoles;
