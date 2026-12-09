const pool = require("../db");

// OBTENER ESTADÍSTICAS GLOBALES
const obtenerEstadisticas = async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM usuarios)
          AS total_usuarios,

        (SELECT COUNT(*) FROM usuarios
         WHERE rol = 'participante')
          AS total_participantes,

        (SELECT COUNT(*) FROM usuarios
         WHERE rol = 'organizador')
          AS total_organizadores,

        (SELECT COUNT(*) FROM usuarios
         WHERE rol = 'admin')
          AS total_administradores,

        (SELECT COUNT(*) FROM eventos)
          AS total_eventos,

        (SELECT COUNT(*) FROM eventos
         WHERE estado = 'publicado')
          AS eventos_publicados,

        (SELECT COUNT(*) FROM eventos
         WHERE estado = 'cancelado')
          AS eventos_cancelados,

        (SELECT COUNT(*) FROM eventos
         WHERE estado = 'finalizado')
          AS eventos_finalizados,

        (SELECT COUNT(*) FROM inscripciones
         WHERE estado = 'confirmada')
          AS inscripciones_confirmadas,

        (SELECT COUNT(*) FROM inscripciones
         WHERE estado = 'cancelada')
          AS inscripciones_canceladas,

        (SELECT COUNT(*) FROM entradas
         WHERE estado = 'activa')
          AS entradas_activas,

        (SELECT COUNT(*) FROM checkins
         WHERE resultado = 'exitoso')
          AS checkins_exitosos,

        (SELECT COUNT(*) FROM checkins
         WHERE resultado = 'rechazado')
          AS checkins_rechazados
    `);

    const estadisticas = Object.fromEntries(
      Object.entries(resultado.rows[0]).map(([clave, valor]) => [
        clave,
        Number(valor),
      ]),
    );

    return res.status(200).json({
      status: "ok",
      estadisticas,
    });
  } catch (error) {
    console.error("Error al obtener estadísticas:", error.message);

    return res.status(500).json({
      message: "Error al obtener las estadísticas globales",
    });
  }
};

// LISTAR TODOS LOS USUARIOS
const listarUsuarios = async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        id_usuario,
        nombre,
        correo,
        rol,
        fecha_registro
      FROM usuarios
      ORDER BY fecha_registro DESC, id_usuario DESC
    `);

    return res.status(200).json({
      status: "ok",
      total: resultado.rows.length,
      usuarios: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar usuarios:", error.message);

    return res.status(500).json({
      message: "Error al consultar los usuarios",
    });
  }
};

// CAMBIAR ROL DE UN USUARIO
const cambiarRolUsuario = async (req, res) => {
  let client;

  try {
    const { id } = req.params;
    const { rol } = req.body || {};

    // Validar identificador
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      return res.status(400).json({
        message: "Identificador de usuario inválido",
      });
    }

    // Validar rol solicitado
    const rolesPermitidos = ["participante", "organizador", "admin"];

    if (!rolesPermitidos.includes(rol)) {
      return res.status(400).json({
        message: "El rol seleccionado no es válido",
      });
    }

    // Impedir que el administrador cambie su propio rol
    if (String(id) === String(req.usuario.id)) {
      return res.status(409).json({
        message: "No puedes modificar tu propio rol",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");

    // Serializar los cambios administrativos de roles
    await client.query("SELECT pg_advisory_xact_lock(14001)");

    // Verificar nuevamente al administrador
    const administradorResultado = await client.query(
      `SELECT rol
       FROM usuarios
       WHERE id_usuario = $1`,
      [req.usuario.id],
    );

    if (
      administradorResultado.rows.length === 0 ||
      administradorResultado.rows[0].rol !== "admin"
    ) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "No tienes permisos de administrador",
      });
    }

    // Consultar y bloquear al usuario seleccionado
    const usuarioResultado = await client.query(
      `SELECT
         id_usuario,
         nombre,
         correo,
         rol
       FROM usuarios
       WHERE id_usuario = $1
       FOR UPDATE`,
      [id],
    );

    if (usuarioResultado.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Usuario no encontrado",
      });
    }

    const usuario = usuarioResultado.rows[0];

    // Evitar actualizaciones innecesarias
    if (usuario.rol === rol) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "El usuario ya tiene ese rol",
      });
    }

    // Proteger la administración de la plataforma
    if (usuario.rol === "admin" && rol !== "admin") {
      const administradoresResultado = await client.query(`
          SELECT COUNT(*) AS total
          FROM usuarios
          WHERE rol = 'admin'
        `);

      const totalAdministradores = Number(
        administradoresResultado.rows[0].total,
      );

      if (totalAdministradores <= 1) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "Debe existir al menos un administrador en la plataforma",
        });
      }
    }

    // Impedir que un organizador con eventos pendientes
    // pierda sus permisos de gestión
    if (
      ["organizador", "admin"].includes(usuario.rol) &&
      rol === "participante"
    ) {
      const eventosResultado = await client.query(
        `SELECT COUNT(*) AS total
         FROM eventos
         WHERE organizador_id = $1
           AND estado = 'publicado'
           AND COALESCE(fecha_fin, fecha_inicio) >= NOW()`,
        [id],
      );

      if (Number(eventosResultado.rows[0].total) > 0) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message:
            "No se puede cambiar a participante porque el usuario tiene eventos pendientes o en curso",
        });
      }
    }

    // Actualizar rol
    const resultado = await client.query(
      `UPDATE usuarios
       SET rol = $1
       WHERE id_usuario = $2
       RETURNING
         id_usuario,
         nombre,
         correo,
         rol,
         fecha_registro`,
      [rol, id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Rol actualizado correctamente",
      rol_anterior: usuario.rol,
      usuario: resultado.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Error al cambiar rol:", error.message);

    return res.status(500).json({
      message: "Error interno al actualizar el rol",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

// LISTAR TODOS LOS EVENTOS DE LA PLATAFORMA
const listarTodosEventos = async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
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
        u.nombre AS organizador,
        u.correo AS correo_organizador
      FROM eventos e
      INNER JOIN categorias c
        ON e.categoria_id = c.id_categoria
      INNER JOIN usuarios u
        ON e.organizador_id = u.id_usuario
      ORDER BY e.fecha_inicio DESC, e.id_evento DESC
    `);

    return res.status(200).json({
      status: "ok",
      total: resultado.rows.length,
      eventos: resultado.rows,
    });
  } catch (error) {
    console.error("Error al listar todos los eventos:", error.message);

    return res.status(500).json({
      message: "Error al consultar los eventos de la plataforma",
    });
  }
};

// EXPORTAR CONTROLADORES
module.exports = {
  obtenerEstadisticas,
  listarUsuarios,
  cambiarRolUsuario,
  listarTodosEventos,
};
