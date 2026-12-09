const pool = require("../db");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const validarEntrada = async (req, res) => {
  const { codigo_qr } = req.body || {};

  if (typeof codigo_qr !== "string" || !UUID_REGEX.test(codigo_qr)) {
    return res.status(400).json({
      message: "Código QR inválido",
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    // Consultar el rol real del usuario autenticado.
    const usuarioResultado = await client.query(
      `SELECT rol
       FROM usuarios
       WHERE id_usuario = $1
       FOR SHARE`,
      [req.usuario.id],
    );

    if (usuarioResultado.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(401).json({
        message: "Usuario no encontrado",
      });
    }

    const rol = usuarioResultado.rows[0].rol;

    // Bloquear primero el evento. No bloquear todavía la entrada.
    const bloqueoEvento = await client.query(
      `SELECT e.id_evento
       FROM eventos e
       JOIN inscripciones i ON i.evento_id = e.id_evento
       JOIN entradas en ON en.inscripcion_id = i.id_inscripcion
       WHERE en.codigo_qr = $1::uuid
       FOR UPDATE OF e`,
      [codigo_qr],
    );
    if (!bloqueoEvento.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "No existe una entrada con ese código QR" });
    }

    // Leer el QR y los estados nuevamente tras adquirir el bloqueo.
    const resultado = await client.query(
      `SELECT
         en.id_entrada,
         en.estado AS estado_entrada,
         i.estado AS estado_inscripcion,
         e.id_evento,
         e.titulo,
         e.organizador_id,
         e.estado AS estado_evento,
         e.fecha_inicio,
         e.fecha_fin
       FROM entradas en
       INNER JOIN inscripciones i
         ON i.id_inscripcion = en.inscripcion_id
       INNER JOIN eventos e
         ON e.id_evento = i.evento_id
       WHERE en.codigo_qr = $1::uuid
       FOR UPDATE OF en`,
      [codigo_qr],
    );

    if (resultado.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "No existe una entrada con ese código QR",
      });
    }

    const entrada = resultado.rows[0];

    // El organizador solo puede validar entradas
    // de sus propios eventos.
    const esAdministrador = rol === "admin";

    const esPropietario =
      rol === "organizador" &&
      String(entrada.organizador_id) === String(req.usuario.id);

    if (!esAdministrador && !esPropietario) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "No tienes permiso para validar entradas de este evento",
      });
    }

    // Registrar un intento rechazado.
    const rechazarEntrada = async (mensaje) => {
      await client.query(
        `INSERT INTO checkins (
           entrada_id,
           resultado,
           validador_id
         )
         VALUES ($1, 'rechazado', $2)`,
        [entrada.id_entrada, req.usuario.id],
      );

      await client.query("COMMIT");

      return res.status(409).json({
        message: mensaje,
        evento: entrada.titulo,
        resultado: "rechazado",
      });
    };

    if (entrada.estado_entrada !== "activa") {
      return await rechazarEntrada(
        "La entrada ya fue utilizada o está anulada",
      );
    }

    if (entrada.estado_inscripcion !== "confirmada") {
      return await rechazarEntrada("La inscripción no está confirmada");
    }

    if (entrada.estado_evento !== "publicado") {
      return await rechazarEntrada("El evento no está disponible");
    }

    // Permitir ingreso desde una hora antes del inicio
    // hasta la finalización del evento.
    const ahora = new Date();
    const inicio = new Date(entrada.fecha_inicio);
    if (!entrada.fecha_fin || !Number.isFinite(Date.parse(entrada.fecha_fin))) {
      return await rechazarEntrada("El evento no tiene una fecha de fin válida");
    }
    const fin = new Date(entrada.fecha_fin);

    const inicioPermitido = new Date(inicio.getTime() - 60 * 60 * 1000);

    if (ahora < inicioPermitido) {
      return await rechazarEntrada("El ingreso todavía no está habilitado");
    }

    if (ahora > fin) {
      return await rechazarEntrada("El evento ya finalizó");
    }

    // Actualizar la entrada.
    await client.query(
      `UPDATE entradas
       SET estado = 'usada'
       WHERE id_entrada = $1`,
      [entrada.id_entrada],
    );

    // Registrar ingreso exitoso.
    await client.query(
      `INSERT INTO checkins (
         entrada_id,
         resultado,
         validador_id
       )
       VALUES ($1, 'exitoso', $2)`,
      [entrada.id_entrada, req.usuario.id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Check-in realizado correctamente",
      evento: entrada.titulo,
      entrada_id: entrada.id_entrada,
      estado: "usada",
      resultado: "exitoso",
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Error en check-in:", error.message);

    return res.status(500).json({
      message: "Error interno al validar la entrada",
    });
  } finally {
    if (client) client.release();
  }
};

const obtenerHistorial = async (req, res) => {
  const { id } = req.params;

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return res.status(400).json({
      message: "Identificador de evento inválido",
    });
  }

  try {
    // Consultar el evento y el rol del usuario
    const eventoResultado = await pool.query(
      `SELECT
        e.id_evento,
        e.titulo,
        e.organizador_id,
        u.rol
      FROM eventos e
      CROSS JOIN usuarios u
      WHERE e.id_evento = $1
        AND u.id_usuario = $2`,
      [id, req.usuario.id],
    );

    if (eventoResultado.rows.length === 0) {
      return res.status(404).json({
        message: "Evento no encontrado",
      });
    }

    const evento = eventoResultado.rows[0];

    const esAdministrador = evento.rol === "admin";

    const esPropietario =
      evento.rol === "organizador" &&
      String(evento.organizador_id) === String(req.usuario.id);

    // Verificar permisos
    if (!esAdministrador && !esPropietario) {
      return res.status(403).json({
        message: "No tienes permiso para consultar este evento",
      });
    }

    // Consultar historial de validaciones
    const historialResultado = await pool.query(
      `SELECT
        ch.id_checkin,
        ch.fecha_checkin,
        ch.resultado,
        en.id_entrada,
        en.estado AS estado_entrada,
        participante.nombre AS participante,
        participante.correo AS correo_participante,
        validador.nombre AS validador
      FROM checkins ch
      INNER JOIN entradas en
        ON en.id_entrada = ch.entrada_id
      INNER JOIN inscripciones i
        ON i.id_inscripcion = en.inscripcion_id
      INNER JOIN usuarios participante
        ON participante.id_usuario = i.usuario_id
      INNER JOIN usuarios validador
        ON validador.id_usuario = ch.validador_id
      WHERE i.evento_id = $1
      ORDER BY ch.fecha_checkin DESC,
               ch.id_checkin DESC`,
      [id],
    );

    const historial = historialResultado.rows;

    const exitosos = historial.filter(
      (registro) => registro.resultado === "exitoso",
    ).length;

    const rechazados = historial.filter(
      (registro) => registro.resultado === "rechazado",
    ).length;

    return res.status(200).json({
      status: "ok",
      evento: {
        id_evento: evento.id_evento,
        titulo: evento.titulo,
      },
      resumen: {
        total: historial.length,
        exitosos,
        rechazados,
      },
      historial,
    });
  } catch (error) {
    console.error("Error al consultar historial:", error.message);

    return res.status(500).json({
      message: "Error interno al consultar el historial",
    });
  }
};
module.exports = {
  validarEntrada,
  obtenerHistorial,
};
