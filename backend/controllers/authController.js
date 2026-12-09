const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../db");

const { registrarAuditoria, obtenerIP } = require("../services/auditService");

const generarToken = (usuario) => {
  return jwt.sign({ id: usuario.id_usuario }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "2h",
  });
};

// REGISTRAR PARTICIPANTE
const registrar = async (req, res) => {
  let client;

  try {
    const { nombre, correo, password } = req.body || {};

    if (
      typeof nombre !== "string" ||
      typeof correo !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Nombre, correo y contraseña son obligatorios",
      });
    }

    const nombreLimpio = nombre.trim();
    const correoLimpio = correo.trim().toLowerCase();

    if (
      nombreLimpio.length < 2 ||
      nombreLimpio.length > 100 ||
      correoLimpio.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio) ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        message:
          "Verifica el nombre, correo y contraseña (mínimo 8 caracteres)",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Iniciar transacción
    client = await pool.connect();

    await client.query("BEGIN");

    const resultado = await client.query(
      `INSERT INTO usuarios (nombre, correo, password_hash, rol)
       VALUES ($1, $2, $3, 'participante')
       RETURNING id_usuario, nombre, correo, rol, fecha_registro`,
      [nombreLimpio, correoLimpio, passwordHash],
    );

    const usuario = resultado.rows[0];

    // Registrar auditoría dentro de la misma transacción
    await registrarAuditoria({
      usuarioId: usuario.id_usuario,
      accion: "REGISTRO_USUARIO",
      detalle: "Cuenta registrada correctamente con rol participante",
      ipOrigen: obtenerIP(req),
      client,
    });

    const token = generarToken(usuario);

    // Confirmar la transacción
    await client.query("COMMIT");

    return res.status(201).json({
      message: "Usuario registrado correctamente",
      usuario,
      token,
    });
  } catch (error) {
    // Revertir la transacción si ocurre un error
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    if (error.code === "23505") {
      return res.status(409).json({
        message: "Este correo ya está registrado",
      });
    }

    console.error("Error en registro:", error.message);

    return res.status(500).json({
      message: "Error interno al registrar el usuario",
    });
  } finally {
    // Liberar la conexión
    if (client) {
      client.release();
    }
  }
};

// INICIAR SESIÓN
const login = async (req, res) => {
  try {
    const { correo, password } = req.body || {};

    if (typeof correo !== "string" || typeof password !== "string") {
      return res.status(400).json({
        message: "Correo y contraseña son obligatorios",
      });
    }

    const resultado = await pool.query(
      `SELECT id_usuario, nombre, correo, rol, password_hash
       FROM usuarios
       WHERE correo = $1`,
      [correo.trim().toLowerCase()],
    );

    const usuario = resultado.rows[0];

    // Usuario no encontrado
    if (!usuario) {
      await registrarAuditoria({
        usuarioId: null,
        accion: "LOGIN_FALLIDO",
        detalle: "Intento de inicio de sesión con usuario no registrado",
        ipOrigen: obtenerIP(req),
      });

      return res.status(401).json({
        message: "Credenciales incorrectas",
      });
    }

    const passwordValida =
      Buffer.byteLength(password, "utf8") <= 72 &&
      (await bcrypt.compare(password, usuario.password_hash));

    // Contraseña incorrecta
    if (!passwordValida) {
      await registrarAuditoria({
        usuarioId: usuario.id_usuario,
        accion: "LOGIN_FALLIDO",
        detalle: "Intento de inicio de sesión con contraseña incorrecta",
        ipOrigen: obtenerIP(req),
      });

      return res.status(401).json({
        message: "Credenciales incorrectas",
      });
    }

    const { password_hash, ...usuarioSeguro } = usuario;

    const token = generarToken(usuario);

    // Inicio de sesión exitoso
    await registrarAuditoria({
      usuarioId: usuario.id_usuario,
      accion: "INICIO_SESION",
      detalle: "Inicio de sesión exitoso en NextPass",
      ipOrigen: obtenerIP(req),
    });

    return res.json({
      message: "Inicio de sesión exitoso",
      usuario: usuarioSeguro,
      token,
    });
  } catch (error) {
    console.error("Error en login:", error.message);

    return res.status(500).json({
      message: "Error interno al iniciar sesión",
    });
  }
};

// CONSULTAR PERFIL
const obtenerPerfil = async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT id_usuario, nombre, correo, rol, fecha_registro
       FROM usuarios
       WHERE id_usuario = $1`,
      [req.usuario.id],
    );

    if (resultado.rows.length === 0) {
      return res.status(404).json({
        message: "Usuario no encontrado",
      });
    }

    return res.json({
      usuario: resultado.rows[0],
    });
  } catch (error) {
    console.error("Error en perfil:", error.message);

    return res.status(500).json({
      message: "Error interno al consultar el perfil",
    });
  }
};

module.exports = {
  registrar,
  login,
  obtenerPerfil,
};
