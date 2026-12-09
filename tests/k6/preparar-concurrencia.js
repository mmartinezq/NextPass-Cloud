const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const pool = require("./db");

const TOTAL = 100;
const EVENTO_ID = 3;

async function preparar() {
  let client;

  try {
    const password = crypto.randomBytes(32).toString("hex");
    const passwordHash = await bcrypt.hash(password, 12);

    client = await pool.connect();

    await client.query("BEGIN");

    const evento = await client.query(
      `SELECT id_evento
       FROM eventos
       WHERE id_evento = $1
         AND capacidad_total = 10
         AND cupos_disponibles = 10
         AND estado = 'publicado'
         AND fecha_inicio > NOW()
       FOR UPDATE`,
      [EVENTO_ID]
    );

    if (evento.rows.length !== 1) {
      throw new Error("El evento no esta preparado");
    }

    const inscripciones = await client.query(
      `SELECT COUNT(*) AS total
       FROM inscripciones
       WHERE evento_id = $1`,
      [EVENTO_ID]
    );

    if (Number(inscripciones.rows[0].total) !== 0) {
      throw new Error("El evento ya tiene inscripciones");
    }

    const usuarios = [];

    for (let i = 1; i <= TOTAL; i++) {
      const numero = String(i).padStart(3, "0");

      const nombre = `Test Cloud ${numero}`;
      const correo = `testcloud${numero}@example.invalid`;

      const resultado = await client.query(
        `INSERT INTO usuarios
          (nombre, correo, password_hash, rol)
         VALUES ($1, $2, $3, 'participante')
         RETURNING id_usuario, nombre, correo, rol`,
        [nombre, correo, passwordHash]
      );

      const usuario = resultado.rows[0];

      const token = jwt.sign(
        { id: usuario.id_usuario },
        process.env.JWT_SECRET,
        {
          algorithm: "HS256",
          expiresIn: "2h"
        }
      );

      usuarios.push({
        id: usuario.id_usuario,
        nombre: usuario.nombre,
        correo: usuario.correo,
        token
      });
    }

    await client.query("COMMIT");

    console.log(JSON.stringify({
      eventoId: EVENTO_ID,
      totalUsuarios: usuarios.length,
      usuarios
    }));

  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Error:", error.message);
    process.exitCode = 1;

  } finally {
    if (client) client.release();
    await pool.end();
  }
}

preparar();
