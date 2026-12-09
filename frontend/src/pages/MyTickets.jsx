import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Ticket, CalendarDays, MapPin, RefreshCw, XCircle } from "lucide-react";

import { apiFetch } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function MyTickets() {
  const { token } = useAuth();

  const [inscripciones, setInscripciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargarInscripciones = useCallback(async () => {
    const datos = await apiFetch("/inscripciones/mis-inscripciones", { token });

    setInscripciones(datos.inscripciones || []);
  }, [token]);

  useEffect(() => {
    let activo = true;

    apiFetch("/inscripciones/mis-inscripciones", { token })
      .then((datos) => {
        if (activo) {
          setInscripciones(datos.inscripciones || []);
        }
      })
      .catch((err) => {
        if (activo) setError(err.message);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [token]);

  const cancelar = async (id) => {
    const confirmar = window.confirm(
      "¿Estás seguro de que deseas cancelar esta inscripción?",
    );

    if (!confirmar) return;

    setProcesando(id);
    setError("");
    setMensaje("");

    try {
      await apiFetch(`/inscripciones/${id}/cancelar`, {
        method: "PATCH",
        token,
      });

      await cargarInscripciones();

      setMensaje("Inscripción cancelada correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesando(null);
    }
  };

  const obtenerEstado = (inscripcion) => {
    if (inscripcion.estado_inscripcion === "cancelada") {
      return { texto: "Cancelada", clase: "ticket-cancelled" };
    }

    if (inscripcion.estado_entrada === "usada") {
      return { texto: "Utilizada", clase: "ticket-used" };
    }

    if (inscripcion.estado_entrada === "activa") {
      return { texto: "Activa", clase: "ticket-active" };
    }

    return { texto: "No disponible", clase: "ticket-cancelled" };
  };

  return (
    <main className="page-container">
      <div className="tickets-heading">
        <div>
          <span className="section-eyebrow">MIS EVENTOS</span>
          <h1>Mis entradas</h1>
          <p>Consulta y gestiona tus entradas digitales.</p>
        </div>

        <button
          className="btn-outline"
          onClick={async () => {
            setError("");
            setCargando(true);

            try {
              await cargarInscripciones();
            } catch (err) {
              setError(err.message);
            } finally {
              setCargando(false);
            }
          }}
        >
          <RefreshCw size={17} />
          Actualizar
        </button>
      </div>

      {mensaje && <p className="ticket-message">{mensaje}</p>}

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      {cargando ? (
        <p>Cargando tus entradas...</p>
      ) : inscripciones.length === 0 ? (
        <div className="tickets-empty">
          <Ticket size={48} />
          <h2>Aún no tienes entradas</h2>
          <p>Explora nuestros eventos y reserva tu lugar.</p>
          <Link to="/" className="btn-primary">
            Explorar eventos
          </Link>
        </div>
      ) : (
        <div className="tickets-grid">
          {inscripciones.map((inscripcion) => {
            const estado = obtenerEstado(inscripcion);

            const fecha = new Date(inscripcion.fecha_inicio).toLocaleDateString(
              "es-PE",
              {
                timeZone: "America/Lima",
                day: "numeric",
                month: "long",
                year: "numeric",
              },
            );

            const hora = new Date(inscripcion.fecha_inicio).toLocaleTimeString(
              "es-PE",
              {
                timeZone: "America/Lima",
                hour: "2-digit",
                minute: "2-digit",
              },
            );

            const puedeCancelar =
              inscripcion.estado_inscripcion === "confirmada" &&
              inscripcion.estado_entrada === "activa" &&
              new Date(inscripcion.fecha_inicio) > new Date();

            return (
              <article
                className="digital-ticket"
                key={inscripcion.id_inscripcion}
              >
                <div className="digital-ticket-header">
                  <div className="ticket-brand">
                    <Ticket size={23} />
                    <strong>NextPass</strong>
                  </div>

                  <span className={`ticket-status ${estado.clase}`}>
                    {estado.texto}
                  </span>
                </div>

                <div className="digital-ticket-content">
                  <span className="ticket-label">ENTRADA DIGITAL</span>

                  <h2>{inscripcion.titulo}</h2>

                  <div className="ticket-detail">
                    <CalendarDays size={18} />
                    <span>
                      {fecha} · {hora}
                    </span>
                  </div>

                  <div className="ticket-detail">
                    <MapPin size={18} />
                    <span>{inscripcion.lugar}</span>
                  </div>
                </div>

                <div className="ticket-divider" />

                <div className="ticket-qr-section">
                  {inscripcion.estado_inscripcion === "confirmada" &&
                  inscripcion.estado_entrada === "activa" &&
                  inscripcion.codigo_qr ? (
                    <>
                      <div className="ticket-qr">
                        <QRCodeSVG
                          value={inscripcion.codigo_qr}
                          size={170}
                          level="H"
                          marginSize={2}
                        />
                      </div>

                      <p>Presenta este QR al ingresar al evento.</p>
                    </>
                  ) : (
                    <div className="ticket-inactive">
                      <XCircle size={38} />
                      <p>Esta entrada ya no está disponible para el ingreso.</p>
                    </div>
                  )}
                </div>

                <div className="ticket-actions">
                  <Link
                    to={`/eventos/${inscripcion.id_evento}`}
                    className="btn-outline"
                  >
                    Ver evento
                  </Link>

                  {puedeCancelar && (
                    <button
                      className="ticket-cancel-btn"
                      onClick={() => cancelar(inscripcion.id_inscripcion)}
                      disabled={procesando === inscripcion.id_inscripcion}
                    >
                      {procesando === inscripcion.id_inscripcion
                        ? "Cancelando..."
                        : "Cancelar inscripción"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
