const jwt = require("jsonwebtoken");
const pool = require("./db");

const TOTAL = 100;
const EVENTO_ID = Number(process.env.DEMO_EVENTO);

async function preparar() {
  let client;

  try {
    if (!Number.isSafeInteger(EVENTO_ID) || EVENTO_ID <= 0) {
      throw new Error("ID de evento invalido");
    }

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

    const resultado = await client.query(
      `SELECT id_usuario, nombre, correo
       FROM usuarios
       WHERE correo LIKE 'testcloud%@example.invalid'
         AND rol = 'participante'
       ORDER BY correo`
    );

    if (resultado.rows.length !== TOTAL) {
      throw new Error("Se requieren exactamente 100 usuarios de prueba");
    }

    const usuarios = resultado.rows.map(usuario => ({
      id: usuario.id_usuario,
      nombre: usuario.nombre,
      correo: usuario.correo,
      token: jwt.sign(
        { id: usuario.id_usuario },
        process.env.JWT_SECRET,
        {
          algorithm: "HS256",
          expiresIn: "2h"
        }
      )
    }));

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
