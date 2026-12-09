import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CalendarDays,
  MapPin,
  Users,
  Ticket,
  ArrowLeft,
  Clock,
  CheckCircle2,
} from "lucide-react";

import { apiFetch } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [evento, setEvento] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [inscribiendo, setInscribiendo] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    let activo = true;

    setCargando(true);
    setError("");

    apiFetch("/eventos")
      .then((datos) => {
        const encontrado = (datos.eventos || []).find(
          (item) => String(item.id_evento) === String(id),
        );

        if (activo) {
          setEvento(encontrado || null);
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
  }, [id]);

  const inscribirse = async () => {
    if (!token) {
      navigate("/login", {
        state: { from: { pathname: `/eventos/${id}` } },
      });
      return;
    }

    setError("");
    setMensaje("");
    setInscribiendo(true);

    try {
      await apiFetch(`/inscripciones/eventos/${id}`, {
        method: "POST",
        token,
      });

      setMensaje("¡Inscripción realizada correctamente!");

      // Actualizamos los cupos desde PostgreSQL.
      const datos = await apiFetch("/eventos");

      const actualizado = (datos.eventos || []).find(
        (item) => String(item.id_evento) === String(id),
      );

      if (actualizado) {
        setEvento(actualizado);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setInscribiendo(false);
    }
  };

  if (cargando) {
    return (
      <main className="page-container">
        <p>Cargando información del evento...</p>
      </main>
    );
  }

  if (!evento) {
    return (
      <main className="page-container">
        <h1>Evento no encontrado</h1>
        {error && <p className="auth-error">{error}</p>}
        <Link to="/" className="btn-outline">
          Volver a eventos
        </Link>
      </main>
    );
  }

  const fecha = new Date(evento.fecha_inicio).toLocaleDateString("es-PE", {
    timeZone: "America/Lima",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const horaInicio = new Date(evento.fecha_inicio).toLocaleTimeString("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
  });

  const horaFin = new Date(evento.fecha_fin).toLocaleTimeString("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
  });

  const disponible =
    evento.estado === "publicado" &&
    evento.cupos_disponibles > 0 &&
    new Date(evento.fecha_inicio) > new Date();

  return (
    <main className="page-container">
      <Link to="/" className="detail-back">
        <ArrowLeft size={18} />
        Volver a eventos
      </Link>

      <div className="detail-layout">
        <section className="detail-main">
          <div className="detail-cover">
            {evento.imagen_url ? (
              <img src={evento.imagen_url} alt={evento.titulo} />
            ) : (
              <div className="detail-placeholder">
                <Ticket size={70} />
                <span>NextPass</span>
              </div>
            )}
          </div>

          <span className="detail-category">{evento.categoria}</span>

          <h1>{evento.titulo}</h1>

          <p className="detail-description">
            {evento.descripcion || "Sin descripción disponible."}
          </p>

          <div className="detail-info">
            <div>
              <CalendarDays size={22} />
              <span>
                <strong>Fecha</strong>
                {fecha}
              </span>
            </div>

            <div>
              <Clock size={22} />
              <span>
                <strong>Horario</strong>
                {horaInicio} - {horaFin}
              </span>
            </div>

            <div>
              <MapPin size={22} />
              <span>
                <strong>Lugar</strong>
                {evento.lugar}
              </span>
            </div>

            <div>
              <Users size={22} />
              <span>
                <strong>Capacidad total</strong>
                {evento.capacidad_total} participantes
              </span>
            </div>
          </div>
        </section>

        <aside className="detail-sidebar">
          <div className="detail-booking-card">
            <span className="detail-price">Entrada gratuita</span>

            <p>Reserva tu lugar y recibe una entrada digital con código QR.</p>

            <div className="detail-availability">
              <Ticket size={19} />
              <strong>
                {disponible
                  ? `${evento.cupos_disponibles} cupos disponibles`
                  : "Evento no disponible"}
              </strong>
            </div>

            {mensaje && (
              <div className="detail-success">
                <CheckCircle2 size={20} />
                <span>{mensaje}</span>
              </div>
            )}

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button
              className="btn-primary detail-register-btn"
              onClick={inscribirse}
              disabled={!disponible || inscribiendo || Boolean(mensaje)}
            >
              {inscribiendo
                ? "Procesando..."
                : mensaje
                  ? "Inscripción confirmada"
                  : "Inscribirme gratis"}
            </button>

            {mensaje && (
              <Link to="/mis-entradas" className="detail-ticket-link">
                Ver mi entrada
              </Link>
            )}

            <p className="detail-note">
              Inscripción gratuita. Cupos limitados.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
