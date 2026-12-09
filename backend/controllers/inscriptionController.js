const pool = require("../db");

// INSCRIBIRSE A UN EVENTO

const inscribirse = async (req, res) => {
  const eventoId = Number(req.params.id);
  const usuarioId = req.usuario.id;

  if (!Number.isSafeInteger(eventoId) || eventoId <= 0) {
    return res.status(400).json({
      message: "Identificador de evento inválido",
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    // Bloqueamos el evento para coordinar inscripciones
    // y evitar problemas de concurrencia.
    const eventoResultado = await client.query(
      `SELECT id_evento, titulo, cupos_disponibles,
              estado, fecha_inicio
       FROM eventos
       WHERE id_evento = $1
       FOR UPDATE`,
      [eventoId],
    );

    if (eventoResultado.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        message: "Evento no encontrado",
      });
    }

    const evento = eventoResultado.rows[0];

    if (
      evento.estado !== "publicado" ||
      new Date(evento.fecha_inicio) <= new Date() ||
      evento.cupos_disponibles <= 0
    ) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "Evento no disponible, finalizado o sin cupos",
      });
    }

    // Comprobar si el usuario tiene una inscripción anterior.
    const anterior = await client.query(
      `SELECT id_inscripcion, estado
       FROM inscripciones
       WHERE evento_id = $1 AND usuario_id = $2
       FOR UPDATE`,
      [eventoId, usuarioId],
    );

    let inscripcion;
    let entrada;
    let reactivada = false;

    if (anterior.rows.length > 0) {
      const existente = anterior.rows[0];

      if (existente.estado === "confirmada") {
        await client.query("ROLLBACK");
        return res.status(409).json({
          message: "Ya estás inscrito en este evento",
        });
      }

      // Reactivar la inscripción cancelada.
      const actualizada = await client.query(
        `UPDATE inscripciones
         SET estado = 'confirmada',
             fecha_inscripcion = NOW()
         WHERE id_inscripcion = $1
         RETURNING id_inscripcion, evento_id, usuario_id,
                   fecha_inscripcion, estado`,
        [existente.id_inscripcion],
      );

      inscripcion = actualizada.rows[0];

      // Generar un UUID NUEVO: el QR anterior no debe servir.
      const entradaActualizada = await client.query(
        `UPDATE entradas
         SET codigo_qr = gen_random_uuid(),
             estado = 'activa',
             fecha_emision = NOW()
         WHERE inscripcion_id = $1
           AND estado = 'anulada'
         RETURNING id_entrada, codigo_qr,
                   fecha_emision, estado`,
        [existente.id_inscripcion],
      );

      if (entradaActualizada.rows.length !== 1) {
        throw new Error("No se pudo reactivar la entrada anulada");
      }

      entrada = entradaActualizada.rows[0];
      reactivada = true;
    } else {
      // Primera inscripción del usuario.
      const nueva = await client.query(
        `INSERT INTO inscripciones (evento_id, usuario_id)
         VALUES ($1, $2)
         RETURNING id_inscripcion, evento_id, usuario_id,
                   fecha_inscripcion, estado`,
        [eventoId, usuarioId],
      );

      inscripcion = nueva.rows[0];

      const nuevaEntrada = await client.query(
        `INSERT INTO entradas (inscripcion_id)
         VALUES ($1)
         RETURNING id_entrada, codigo_qr,
                   fecha_emision, estado`,
        [inscripcion.id_inscripcion],
      );

      entrada = nuevaEntrada.rows[0];
    }

    // Descontar un solo cupo, tanto en inscripción
    // nueva como en reinscripción.
    const cupos = await client.query(
      `UPDATE eventos
       SET cupos_disponibles = cupos_disponibles - 1
       WHERE id_evento = $1
         AND cupos_disponibles > 0
       RETURNING id_evento, titulo, cupos_disponibles`,
      [eventoId],
    );

    if (cupos.rows.length !== 1) {
      throw new Error("No se pudo reservar el cupo");
    }

    await client.query("COMMIT");

    return res.status(201).json({
      message: reactivada
        ? "Reinscripción realizada correctamente"
        : "Inscripción realizada correctamente",
      reactivada,
      evento: cupos.rows[0],
      inscripcion,
      entrada,
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Error en inscripción:", error.message);

    return res.status(500).json({
      message: "Error interno al realizar la inscripción",
    });
  } finally {
    if (client) client.release();
  }
};

// CONSULTAR MIS INSCRIPCIONES
const misInscripciones = async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT
         i.id_inscripcion,
         i.fecha_inscripcion,
         i.estado AS estado_inscripcion,
         e.id_evento,
         e.titulo,
         e.fecha_inicio,
         e.lugar,
         en.id_entrada,
         en.codigo_qr,
         en.estado AS estado_entrada
       FROM inscripciones i
       JOIN eventos e
         ON e.id_evento = i.evento_id
       LEFT JOIN entradas en
         ON en.inscripcion_id = i.id_inscripcion
       WHERE i.usuario_id = $1
       ORDER BY i.fecha_inscripcion DESC`,
      [req.usuario.id],
    );

    return res.json({
      status: "ok",
      total: resultado.rows.length,
      inscripciones: resultado.rows,
    });
  } catch (error) {
    console.error("Error al consultar inscripciones:", error.message);

    return res.status(500).json({
      message: "Error interno al consultar inscripciones",
    });
  }
};

const cancelarInscripcion = async (req, res) => {
  const inscripcionId = Number(req.params.id);
  const usuarioId = req.usuario.id;

  if (!Number.isSafeInteger(inscripcionId) || inscripcionId <= 0) {
    return res.status(400).json({
      message: "Identificador de inscripción inválido",
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    // Bloquear primero el evento, igual que en la inscripción.
    const bloqueoEvento = await client.query(
      `SELECT e.id_evento
       FROM eventos e
       JOIN inscripciones i ON i.evento_id = e.id_evento
       WHERE i.id_inscripcion = $1 AND i.usuario_id = $2
       FOR UPDATE OF e`,
      [inscripcionId, usuarioId],
    );
    if (!bloqueoEvento.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Inscripción no encontrada" });
    }

    // Leer nuevamente el estado después de obtener el bloqueo del evento.
    const resultado = await client.query(
      `SELECT
         i.id_inscripcion,
         i.evento_id,
         i.estado,
         e.fecha_inicio,
         e.estado AS estado_evento
       FROM inscripciones i
       JOIN eventos e ON e.id_evento = i.evento_id
       WHERE i.id_inscripcion = $1
         AND i.usuario_id = $2
       FOR UPDATE OF i`,
      [inscripcionId, usuarioId],
    );

    if (resultado.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        message: "Inscripción no encontrada",
      });
    }

    const inscripcion = resultado.rows[0];

    if (inscripcion.estado !== "confirmada") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "Esta inscripción ya fue cancelada",
      });
    }

    if (
      inscripcion.estado_evento !== "publicado" ||
      new Date(inscripcion.fecha_inicio) <= new Date()
    ) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "El evento ya no permite cancelaciones",
      });
    }

    // Impedir cancelar entradas que ya fueron utilizadas.
    const entradas = await client.query(
      `SELECT id_entrada, estado
       FROM entradas
       WHERE inscripcion_id = $1
       FOR UPDATE`,
      [inscripcionId],
    );

    if (entradas.rows.length !== 1 || entradas.rows[0].estado !== "activa") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "La entrada no está activa",
      });
    }

    if (new Date(inscripcion.fecha_inicio) <= new Date()) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "El evento ya no permite cancelaciones" });
    }

    // Cambiar el estado de la inscripción.
    await client.query(
      `UPDATE inscripciones
       SET estado = 'cancelada'
       WHERE id_inscripcion = $1`,
      [inscripcionId],
    );

    // Anular la entrada.
    await client.query(
      `UPDATE entradas
       SET estado = 'anulada'
       WHERE inscripcion_id = $1`,
      [inscripcionId],
    );

    // Devolver exactamente un cupo.
    const evento = await client.query(
      `UPDATE eventos
       SET cupos_disponibles = cupos_disponibles + 1
       WHERE id_evento = $1
         AND cupos_disponibles < capacidad_total
       RETURNING id_evento, titulo, cupos_disponibles`,
      [inscripcion.evento_id],
    );

    if (evento.rows.length === 0) {
      throw new Error("No se pudo restablecer el cupo");
    }

    await client.query("COMMIT");

    return res.json({
      message: "Inscripción cancelada correctamente",
      inscripcion_id: inscripcionId,
      estado_inscripcion: "cancelada",
      estado_entrada: "anulada",
      cupos_disponibles: evento.rows[0].cupos_disponibles,
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Error al cancelar inscripción:", error.message);

    return res.status(500).json({
      message: "Error interno al cancelar la inscripción",
    });
  } finally {
    if (client) client.release();
  }
};

module.exports = {
  inscribirse,
  misInscripciones,
  cancelarInscripcion,
};
