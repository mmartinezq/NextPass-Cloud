const pool = require("../db");

/**
 * Registra una operación en la tabla auditoria.
 *
 * Puede utilizar el pool general o una conexión
 * que forme parte de una transacción.
 */
const registrarAuditoria = async ({
  usuarioId = null,
  accion,
  detalle = null,
  ipOrigen = null,
  client = pool,
}) => {
  if (
    typeof accion !== "string" ||
    accion.trim().length === 0 ||
    accion.length > 100
  ) {
    throw new Error("Acción de auditoría inválida");
  }

  const resultado = await client.query(
    `INSERT INTO auditoria (
      usuario_id,
      accion,
      detalle,
      ip_origen
    )
    VALUES ($1, $2, $3, $4)
    RETURNING id_auditoria, fecha_accion`,
    [usuarioId, accion, detalle, ipOrigen],
  );

  return resultado.rows[0];
};

/**
 * Obtiene la dirección IP de la solicitud.
 */
const obtenerIP = (req) => {
  let ip = req.ip || req.socket?.remoteAddress || null;

  if (ip && ip.startsWith("::ffff:")) {
    ip = ip.substring(7);
  }

  return ip;
};

module.exports = {
  registrarAuditoria,
  obtenerIP,
};
