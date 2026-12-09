const pool = require("../db");

// VALIDAR IDENTIFICADOR DE EVENTO
const idEventoValido = (id) => {
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
};

// VERIFICAR PERMISOS SOBRE UN EVENTO
const tienePermisoEvento = (evento, usuarioId, rol) => {
  return (
    rol === "admin" ||
    (rol === "organizador" &&
      String(evento.organizador_id) === String(usuarioId))
  );
};

// LISTAR EVENTOS PUBLICADOS
const listarEventos = async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT
         e.id_evento,
         e.titulo,
         e.descripcion,
         e.imagen_url,
         e.fecha_inicio,
         e.fecha_fin,
         e.lugar,
         e.capacidad_total,
         e.cupos_disponibles,
         e.estado,
         c.nombre AS categoria,
         u.nombre AS organizador
       FROM eventos e
       JOIN categorias c
         ON e.categoria_id = c.id_categoria
       JOIN usuarios u
         ON e.organizador_id = u.id_usuario
       WHERE e.estado = 'publicado'
       ORDER BY e.fecha_inicio ASC`,
    );

    return res.json({
      status: "ok",
      total: resultado.rows.length,
      eventos: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar eventos:", error.message);

    return res.status(500).json({
      message: "Error al consultar los eventos",
    });
  }
};

// OBTENER EVENTOS DEL ORGANIZADOR
const obtenerMisEventos = async (req, res) => {
  try {
    const usuarioId = req.usuario.id;

    const resultado = await pool.query(
      `SELECT
         e.id_evento,
         e.titulo,
         e.descripcion,
         e.imagen_url,
         e.fecha_inicio,
         e.fecha_fin,
         e.lugar,
         e.capacidad_total,
         e.cupos_disponibles,
         e.estado,
         c.nombre AS categoria,
         u.nombre AS organizador
       FROM eventos e
       INNER JOIN categorias c
         ON c.id_categoria = e.categoria_id
       INNER JOIN usuarios u
         ON u.id_usuario = e.organizador_id
       WHERE e.organizador_id = $1
       ORDER BY e.fecha_inicio ASC`,
      [usuarioId],
    );

    return res.status(200).json({
      status: "ok",
      total: resultado.rows.length,
      eventos: resultado.rows,
    });
  } catch (error) {
    console.error("Error al obtener mis eventos:", error.message);

    return res.status(500).json({
      message: "Error al consultar los eventos del organizador",
    });
  }
};

// VALIDAR DATOS DEL EVENTO
const validarDatosEvento = (datos) => {
  const {
    categoria_id,
    titulo,
    descripcion,
    imagen_url,
    fecha_inicio,
    fecha_fin,
    lugar,
    capacidad_total,
  } = datos || {};

  const categoriaId = Number(categoria_id);
  const capacidad = Number(capacidad_total);

  if (
    !Number.isSafeInteger(categoriaId) ||
    categoriaId <= 0 ||
    typeof titulo !== "string" ||
    !titulo.trim() ||
    titulo.trim().length > 150 ||
    typeof lugar !== "string" ||
    !lugar.trim() ||
    lugar.trim().length > 200 ||
    !Number.isSafeInteger(capacidad) ||
    capacidad <= 0 ||
    capacidad > 2147483647 ||
    typeof fecha_inicio !== "string" ||
    !Number.isFinite(Date.parse(fecha_inicio))
  ) {
    return {
      error: "Datos obligatorios del evento inválidos",
    };
  }

  const inicio = new Date(fecha_inicio);

  if (inicio <= new Date()) {
    return {
      error: "La fecha de inicio debe ser futura",
    };
  }

  if (
    typeof fecha_fin !== "string" ||
    !Number.isFinite(Date.parse(fecha_fin)) ||
    new Date(fecha_fin) <= inicio
  ) {
    return {
      error: "La fecha de fin debe ser posterior al inicio",
    };
  }

  if (descripcion != null && typeof descripcion !== "string") {
    return {
      error: "La descripción debe ser texto",
    };
  }

  if (imagen_url != null && typeof imagen_url !== "string") {
    return {
      error: "La URL de imagen debe ser texto",
    };
  }

  return {
    categoriaId,
    titulo: titulo.trim(),
    descripcion: descripcion || null,
    imagenUrl: imagen_url || null,
    inicio,
    fin: new Date(fecha_fin),
    lugar: lugar.trim(),
    capacidad,
  };
};

// CREAR EVENTO
const crearEvento = async (req, res) => {
  let client;
  try {
    const datos = validarDatosEvento(req.body);

    if (datos.error) {
      return res.status(400).json({
        message: datos.error,
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");
    // Coordinar la creación con el cambio de rol administrativo.
    const permiso = await client.query(
      `SELECT rol FROM usuarios WHERE id_usuario = $1 FOR SHARE`,
      [req.usuario.id],
    );
    if (!permiso.rows.length || !["admin", "organizador"].includes(permiso.rows[0].rol)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "No tienes permiso para crear eventos" });
    }
    if (datos.inicio <= new Date()) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "La fecha de inicio debe ser futura" });
    }

    const resultado = await client.query(
      `INSERT INTO eventos (
         organizador_id,
         categoria_id,
         titulo,
         descripcion,
         imagen_url,
         fecha_inicio,
         fecha_fin,
         lugar,
         capacidad_total,
         cupos_disponibles
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)
       RETURNING *`,
      [
        req.usuario.id,
        datos.categoriaId,
        datos.titulo,
        datos.descripcion,
        datos.imagenUrl,
        datos.inicio,
        datos.fin,
        datos.lugar,
        datos.capacidad,
      ],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Evento creado correctamente",
      evento: resultado.rows[0],
    });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    if (error.code === "23503") {
      return res.status(400).json({
        message: "La categoría seleccionada no existe",
      });
    }

    console.error("Error al crear evento:", error.message);

    return res.status(500).json({
      message: "Error interno al crear el evento",
    });
  } finally {
    if (client) client.release();
  }
};

// CONSULTAR EVENTO ESPECÍFICO
const obtenerEventoPorId = async (req, res) => {
  try {
    const { id } = req.params;

    if (!idEventoValido(id)) {
      return res.status(400).json({
        message: "Identificador de evento inválido",
      });
    }

    const resultado = await pool.query(
      `SELECT
         e.id_evento,
         e.organizador_id,
         e.categoria_id,
         e.titulo,
         e.descripcion,
         e.imagen_url,
         e.fecha_inicio,
         e.fecha_fin,
         e.lugar,
         e.capacidad_total,
         e.cupos_disponibles,
         e.estado,
         c.nombre AS categoria,
         u.nombre AS organizador
       FROM eventos e
       INNER JOIN categorias c
         ON e.categoria_id = c.id_categoria
       INNER JOIN usuarios u
         ON e.organizador_id = u.id_usuario
       WHERE e.id_evento = $1
         AND e.estado = 'publicado'`,
      [id],
    );

    if (resultado.rows.length === 0) {
      return res.status(404).json({
        message: "Evento no encontrado o no disponible",
      });
    }

    return res.status(200).json({
      status: "ok",
      evento: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error al consultar evento:", error.message);

    return res.status(500).json({
      message: "Error interno al consultar el evento",
    });
  }
};

// EDITAR EVENTO
const editarEvento = async (req, res) => {
  let client;

  try {
    const { id } = req.params;

    if (!idEventoValido(id)) {
      return res.status(400).json({
        message: "Identificador de evento inválido",
      });
    }

    const datos = validarDatosEvento(req.body);

    if (datos.error) {
      return res.status(400).json({
        message: datos.error,
      });
    }

    // INICIAR TRANSACCIÓN
    client = await pool.connect();

    await client.query("BEGIN");

    // CONSULTAR ROL DEL USUARIO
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

    // BLOQUEAR EVENTO
    const eventoResultado = await client.query(
      `SELECT *
       FROM eventos
       WHERE id_evento = $1
       FOR UPDATE`,
      [id],
    );

    if (eventoResultado.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Evento no encontrado",
      });
    }

    const evento = eventoResultado.rows[0];

    // VERIFICAR PERMISOS
    if (!tienePermisoEvento(evento, req.usuario.id, rol)) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "No tienes permiso para editar este evento",
      });
    }

    // VERIFICAR ESTADO
    if (evento.estado !== "publicado") {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "Solo se pueden editar eventos publicados",
      });
    }

    // VERIFICAR APERTURA DEL CHECK-IN
    const aperturaCheckin =
      new Date(evento.fecha_inicio).getTime() - 60 * 60 * 1000;

    if (Date.now() >= aperturaCheckin) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "No se puede editar un evento cuyo ingreso ya está habilitado",
      });
    }

    if (datos.inicio <= new Date()) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "La fecha de inicio debe ser futura",
      });
    }

    // COMPROBAR ENTRADAS UTILIZADAS
    const entradasUsadas = await client.query(
      `SELECT 1
       FROM entradas en
       INNER JOIN inscripciones i
         ON i.id_inscripcion = en.inscripcion_id
       WHERE i.evento_id = $1
         AND en.estado = 'usada'
       LIMIT 1`,
      [id],
    );

    if (entradasUsadas.rows.length > 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "El evento ya tiene entradas utilizadas",
      });
    }

    // CONTAR INSCRIPCIONES CONFIRMADAS
    const inscritosResultado = await client.query(
      `SELECT COUNT(*) AS total
       FROM inscripciones
       WHERE evento_id = $1
         AND estado = 'confirmada'`,
      [id],
    );

    const inscritos = Number(inscritosResultado.rows[0].total);

    // VALIDAR NUEVA CAPACIDAD
    if (datos.capacidad < inscritos) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: `La capacidad no puede ser menor a los ${inscritos} inscritos confirmados`,
      });
    }

    // RECALCULAR CUPOS DISPONIBLES
    const cuposDisponibles = datos.capacidad - inscritos;

    // ACTUALIZAR EVENTO
    const resultado = await client.query(
      `UPDATE eventos
       SET
         categoria_id = $1,
         titulo = $2,
         descripcion = $3,
         imagen_url = $4,
         fecha_inicio = $5,
         fecha_fin = $6,
         lugar = $7,
         capacidad_total = $8,
         cupos_disponibles = $9
       WHERE id_evento = $10
       RETURNING *`,
      [
        datos.categoriaId,
        datos.titulo,
        datos.descripcion,
        datos.imagenUrl,
        datos.inicio,
        datos.fin,
        datos.lugar,
        datos.capacidad,
        cuposDisponibles,
        id,
      ],
    );

    // CONFIRMAR TRANSACCIÓN
    await client.query("COMMIT");

    return res.status(200).json({
      message: "Evento actualizado correctamente",
      evento: resultado.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    if (error.code === "23503") {
      return res.status(400).json({
        message: "La categoría seleccionada no existe",
      });
    }

    console.error("Error al editar evento:", error.message);

    return res.status(500).json({
      message: "Error interno al editar el evento",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

// CANCELAR EVENTO
const cancelarEvento = async (req, res) => {
  let client;

  try {
    const { id } = req.params;

    if (!idEventoValido(id)) {
      return res.status(400).json({
        message: "Identificador de evento inválido",
      });
    }

    // INICIAR TRANSACCIÓN
    client = await pool.connect();

    await client.query("BEGIN");

    // CONSULTAR ROL DEL USUARIO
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

    // BLOQUEAR EVENTO
    const eventoResultado = await client.query(
      `SELECT *
       FROM eventos
       WHERE id_evento = $1
       FOR UPDATE`,
      [id],
    );

    if (eventoResultado.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Evento no encontrado",
      });
    }

    const evento = eventoResultado.rows[0];

    // VERIFICAR PERMISOS
    if (!tienePermisoEvento(evento, req.usuario.id, rol)) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "No tienes permiso para cancelar este evento",
      });
    }

    // VERIFICAR ESTADO DEL EVENTO
    if (evento.estado !== "publicado") {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "El evento no está publicado o ya fue cancelado",
      });
    }

    // VERIFICAR APERTURA DEL CHECK-IN
    const aperturaCheckin =
      new Date(evento.fecha_inicio).getTime() - 60 * 60 * 1000;

    if (Date.now() >= aperturaCheckin) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message:
          "No se puede cancelar un evento cuyo ingreso ya está habilitado",
      });
    }

    // BLOQUEAR INSCRIPCIONES RELACIONADAS
    await client.query(
      `SELECT id_inscripcion
       FROM inscripciones
       WHERE evento_id = $1
       ORDER BY id_inscripcion
       FOR UPDATE`,
      [id],
    );

    // BLOQUEAR ENTRADAS RELACIONADAS
    const entradasResultado = await client.query(
      `SELECT
         en.id_entrada,
         en.estado
       FROM entradas en
       INNER JOIN inscripciones i
         ON i.id_inscripcion = en.inscripcion_id
       WHERE i.evento_id = $1
       ORDER BY en.id_entrada
       FOR UPDATE OF en`,
      [id],
    );

    // COMPROBAR ENTRADAS UTILIZADAS
    const tieneEntradasUsadas = entradasResultado.rows.some(
      (entrada) => entrada.estado === "usada",
    );

    if (tieneEntradasUsadas) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "El evento ya tiene entradas utilizadas",
      });
    }

    // VOLVER A VERIFICAR EL HORARIO
    if (Date.now() >= aperturaCheckin) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message:
          "No se puede cancelar un evento cuyo ingreso ya está habilitado",
      });
    }

    // ANULAR ENTRADAS ACTIVAS
    const entradasAnuladas = await client.query(
      `UPDATE entradas en
       SET estado = 'anulada'
       FROM inscripciones i
       WHERE en.inscripcion_id = i.id_inscripcion
         AND i.evento_id = $1
         AND en.estado = 'activa'`,
      [id],
    );

    // CANCELAR INSCRIPCIONES CONFIRMADAS
    const inscripcionesCanceladas = await client.query(
      `UPDATE inscripciones
       SET estado = 'cancelada'
       WHERE evento_id = $1
         AND estado = 'confirmada'`,
      [id],
    );

    // CANCELAR EVENTO
    const resultado = await client.query(
      `UPDATE eventos
       SET
         estado = 'cancelado',
         cupos_disponibles = capacidad_total
       WHERE id_evento = $1
       RETURNING *`,
      [id],
    );

    // CONFIRMAR TRANSACCIÓN
    await client.query("COMMIT");

    return res.status(200).json({
      message: "Evento cancelado correctamente",
      evento: resultado.rows[0],
      inscripciones_canceladas: inscripcionesCanceladas.rowCount,
      entradas_anuladas: entradasAnuladas.rowCount,
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Error al cancelar evento:", error.message);

    return res.status(500).json({
      message: "Error interno al cancelar el evento",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

// EXPORTAR CONTROLADORES
module.exports = {
  listarEventos,
  obtenerMisEventos,
  crearEvento,
  obtenerEventoPorId,
  editarEvento,
  cancelarEvento,
};
