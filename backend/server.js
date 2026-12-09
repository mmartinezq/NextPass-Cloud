const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./db");
const { seguridadHTTP } = require("./middleware/securityMiddleware");
const {
  metricsMiddleware,
  metricsHandler,
} = require("./services/metricsService");

// IMPORTAR RUTAS
const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const inscriptionRoutes = require("./routes/inscriptionRoutes");
const checkinRoutes = require("./routes/checkinRoutes");
const adminRoutes = require("./routes/adminRoutes");

// CONFIGURACIÓN DEL SERVIDOR
const app = express();
const PORT = process.env.PORT || 3000;
app.use(metricsMiddleware);
// Confiar en el proxy inverso Nginx
if (process.env.TRUST_PROXY === "1") {
  app.set("trust proxy", 1);
}

// MIDDLEWARE GENERALES
app.use(seguridadHTTP);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
  }),
);

app.use(
  express.json({
    limit: "100kb",
  }),
);

// RUTAS DE LA API
app.use("/api/auth", authRoutes);
app.use("/api/eventos", eventRoutes);
app.use("/api/inscripciones", inscriptionRoutes);
app.use("/api/checkins", checkinRoutes);
app.use("/api/admin", adminRoutes);

// COMPROBAR QUE EXPRESS FUNCIONA
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Backend de NextPass funcionando",
    instancia: process.env.HOSTNAME || require("os").hostname(),
  });
});

// COMPROBAR CONEXIÓN CON POSTGRESQL
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT current_database() AS database, NOW() AS fecha",
    );

    res.json({
      status: "ok",
      message: "Conexión con PostgreSQL exitosa",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error de PostgreSQL:", error.message);

    res.status(500).json({
      status: "error",
      message: "No se pudo conectar con PostgreSQL",
    });
  }
});

// OBTENER CATEGORÍAS
app.get("/api/categorias", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        id_categoria,
        nombre,
        descripcion
      FROM categorias
      ORDER BY id_categoria
    `);

    res.json({
      status: "ok",
      total: resultado.rows.length,
      categorias: resultado.rows,
    });
  } catch (error) {
    console.error("Error al obtener categorías:", error.message);

    res.status(500).json({
      status: "error",
      message: "No se pudieron obtener las categorías",
    });
  }
});
app.get("/metrics", metricsHandler);
// RUTA NO ENCONTRADA
app.use((req, res) => {
  res.status(404).json({
    status: "error",
    message: "Ruta no encontrada",
  });
});

// INICIAR SERVIDOR
app.listen(PORT, "0.0.0.0", () => {
  console.log(`NextPass API escuchando en el puerto ${PORT}`);
});
