const client = require("prom-client");

// Registro independiente de metricas
const register = new client.Registry();

// Metricas predeterminadas de Node.js
client.collectDefaultMetrics({
  register,
  prefix: "nextpass_",
});

// Contador de solicitudes HTTP
const httpRequestsTotal = new client.Counter({
  name: "nextpass_http_requests_total",
  help: "Cantidad total de solicitudes HTTP",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

// Histograma de tiempos de respuesta
const httpRequestDuration = new client.Histogram({
  name: "nextpass_http_request_duration_seconds",
  help: "Duracion de las solicitudes HTTP en segundos",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

// Middleware para medir las solicitudes
function metricsMiddleware(req, res, next) {
  // No contabilizar las consultas de monitoreo
  if (
    req.path === "/metrics" ||
    req.path === "/api/health" ||
    req.path === "/api/db-test"
  ) {
    return next();
  }

  const end = httpRequestDuration.startTimer();

  res.on("finish", () => {
    const route = req.route ? `${req.baseUrl}${req.route.path}` : "unmatched";

    const labels = {
      method: req.method,
      route: route,
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    end(labels);
  });

  next();
}

// Endpoint para Prometheus
async function metricsHandler(req, res) {
  try {
    res.setHeader("Content-Type", register.contentType);

    res.end(await register.metrics());
  } catch (error) {
    res.status(500).send("Error al obtener las metricas");
  }
}

module.exports = {
  metricsMiddleware,
  metricsHandler,
};
