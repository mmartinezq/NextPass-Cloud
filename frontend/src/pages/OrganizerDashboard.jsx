import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
  CalendarDays,
  Users,
  Ticket,
  Plus,
  MapPin,
  ArrowUpRight,
  History,
  ScanLine,
  Pencil,
  XCircle,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";

import { apiFetch } from "../services/api";
import { useAuth } from "../context/AuthContext";

// Estados de los eventos
const estadosEvento = {
  publicado: "Publicado",
  cancelado: "Cancelado",
  finalizado: "Finalizado",
};

// Comprobar si todavía se puede gestionar el evento
const puedeGestionarse = (evento) => {
  const aperturaCheckin =
    new Date(evento.fecha_inicio).getTime() - 60 * 60 * 1000;

  return evento.estado === "publicado" && Date.now() < aperturaCheckin;
};

export default function OrganizerDashboard() {
  const { usuario, token } = useAuth();

  const location = useLocation();
  const navigate = useNavigate();
  const modalRef = useRef(null);

  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState(location.state?.mensaje || "");

  const [filtroEstado, setFiltroEstado] = useState("todos");

  const [eventoSeleccionado, setEventoSeleccionado] = useState(null);

  const [cancelando, setCancelando] = useState(false);
  const [errorModal, setErrorModal] = useState("");

  // Limpiar mensaje recibido desde otra página
  useEffect(() => {
    if (location.state?.mensaje) {
      setMensaje(location.state.mensaje);

      navigate(location.pathname, {
        replace: true,
        state: null,
      });
    }
  }, [location.state, location.pathname, navigate]);

  // Cargar eventos propios
  useEffect(() => {
    let activo = true;

    setCargando(true);
    setError("");

    apiFetch("/eventos/mis-eventos", { token })
      .then((datos) => {
        if (activo) {
          setEventos(datos.eventos || []);
        }
      })
      .catch((err) => {
        if (activo) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (activo) {
          setCargando(false);
        }
      });

    return () => {
      activo = false;
    };
  }, [token]);

  // Abrir y cerrar el modal nativo
  useEffect(() => {
    const modal = modalRef.current;

    if (!modal) return;

    if (eventoSeleccionado && !modal.open) {
      modal.showModal();
    }

    if (!eventoSeleccionado && modal.open) {
      modal.close();
    }
  }, [eventoSeleccionado]);

  // Calcular estadísticas
  const estadisticas = useMemo(() => {
    const eventosPublicados = eventos.filter(
      (evento) => evento.estado === "publicado",
    );

    const capacidad = eventosPublicados.reduce(
      (total, evento) => total + Number(evento.capacidad_total || 0),
      0,
    );

    const disponibles = eventosPublicados.reduce(
      (total, evento) => total + Number(evento.cupos_disponibles || 0),
      0,
    );

    return {
      total: eventos.length,
      publicados: eventosPublicados.length,
      cancelados: eventos.filter((evento) => evento.estado === "cancelado")
        .length,
      capacidad,
      inscritos: capacidad - disponibles,
    };
  }, [eventos]);

  // Filtrar eventos por estado
  const eventosFiltrados = useMemo(() => {
    if (filtroEstado === "todos") {
      return eventos;
    }

    return eventos.filter((evento) => evento.estado === filtroEstado);
  }, [eventos, filtroEstado]);

  // Mostrar confirmación de cancelación
  const abrirModal = (evento) => {
    setErrorModal("");
    setEventoSeleccionado(evento);
  };

  // Cerrar confirmación
  const cerrarModal = () => {
    if (cancelando) return;

    setEventoSeleccionado(null);
    setErrorModal("");
  };

  // Cancelar evento mediante la API
  const confirmarCancelacion = async () => {
    if (!eventoSeleccionado || cancelando) return;

    setCancelando(true);
    setErrorModal("");
    setMensaje("");

    try {
      const respuesta = await apiFetch(
        `/eventos/${eventoSeleccionado.id_evento}/cancelar`,
        {
          method: "PATCH",
          token,
        },
      );

      // Actualizar el evento conservando categoría y organizador
      setEventos((anteriores) =>
        anteriores.map((evento) =>
          String(evento.id_evento) === String(eventoSeleccionado.id_evento)
            ? {
                ...evento,
                ...respuesta.evento,
              }
            : evento,
        ),
      );

      setMensaje(
        `Evento cancelado correctamente. ` +
          `${respuesta.inscripciones_canceladas} inscripciones canceladas y ` +
          `${respuesta.entradas_anuladas} entradas anuladas.`,
      );

      setEventoSeleccionado(null);
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setCancelando(false);
    }
  };

  return (
    <main className="page-container">
      {/* CABECERA DEL ORGANIZADOR */}
      <div className="organizer-heading">
        <div>
          <span className="section-eyebrow">PANEL DE ORGANIZACIÓN</span>

          <h1>Mis eventos</h1>

          <p>
            Bienvenido, {usuario?.nombre}. Gestiona tus eventos desde un solo
            lugar.
          </p>
        </div>

        <div className="organizer-actions">
          <Link
            to="/organizador/historial"
            className="btn-outline organizer-create-btn"
          >
            <History size={19} />
            Historial
          </Link>

          <Link to="/checkin" className="btn-outline organizer-create-btn">
            <ScanLine size={19} />
            Validar entradas
          </Link>

          <Link
            to="/organizador/crear"
            className="btn-primary organizer-create-btn"
          >
            <Plus size={19} />
            Crear evento
          </Link>
        </div>
      </div>

      {/* MENSAJES */}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      {mensaje && (
        <div className="organizer-success-message" role="status">
          <CheckCircle2 size={22} />

          <span>{mensaje}</span>

          <button
            type="button"
            className="organizer-message-close"
            onClick={() => setMensaje("")}
            aria-label="Cerrar mensaje"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* ESTADÍSTICAS */}
      <div className="organizer-stats organizer-stats-expanded">
        <div className="organizer-stat-card">
          <CalendarDays size={24} />
          <span>Mis eventos</span>
          <strong>{estadisticas.total}</strong>
        </div>

        <div className="organizer-stat-card">
          <CheckCircle2 size={24} />
          <span>Publicados</span>
          <strong>{estadisticas.publicados}</strong>
        </div>

        <div className="organizer-stat-card">
          <XCircle size={24} />
          <span>Cancelados</span>
          <strong>{estadisticas.cancelados}</strong>
        </div>

        <div className="organizer-stat-card">
          <Users size={24} />
          <span>Capacidad publicada</span>
          <strong>{estadisticas.capacidad}</strong>
        </div>

        <div className="organizer-stat-card">
          <Ticket size={24} />
          <span>Cupos ocupados en publicados</span>
          <strong>{estadisticas.inscritos}</strong>
        </div>
      </div>

      {/* LISTADO DE EVENTOS */}
      <section className="organizer-events">
        <div className="organizer-section-heading">
          <h2>Gestionar eventos</h2>

          <p>Consulta, edita y administra tus eventos publicados.</p>
        </div>

        {/* FILTROS */}
        <div className="organizer-event-filters">
          {[
            { valor: "todos", texto: "Todos" },
            { valor: "publicado", texto: "Publicados" },
            { valor: "cancelado", texto: "Cancelados" },
            { valor: "finalizado", texto: "Finalizados" },
          ].map((filtro) => (
            <button
              key={filtro.valor}
              type="button"
              className={`organizer-filter-btn ${
                filtroEstado === filtro.valor ? "active" : ""
              }`}
              aria-pressed={filtroEstado === filtro.valor}
              onClick={() => setFiltroEstado(filtro.valor)}
            >
              {filtro.texto}
            </button>
          ))}
        </div>

        {cargando ? (
          <p>Cargando eventos...</p>
        ) : error ? (
          <p>No se pudieron cargar los eventos.</p>
        ) : eventosFiltrados.length === 0 ? (
          <div className="tickets-empty">
            <CalendarDays size={46} />

            <h3>No hay eventos para mostrar</h3>

            <p>
              {eventos.length === 0
                ? "Crea tu primer evento en NextPass."
                : "No tienes eventos con el estado seleccionado."}
            </p>

            {eventos.length === 0 && (
              <Link to="/organizador/crear" className="btn-primary">
                <Plus size={18} />
                Crear evento
              </Link>
            )}
          </div>
        ) : (
          <div className="organizer-event-list">
            {eventosFiltrados.map((evento) => {
              const ocupados =
                Number(evento.capacidad_total) -
                Number(evento.cupos_disponibles);

              const porcentaje =
                Number(evento.capacidad_total) > 0
                  ? Math.min(
                      100,
                      Math.max(
                        0,
                        (ocupados / Number(evento.capacidad_total)) * 100,
                      ),
                    )
                  : 0;

              const fecha = new Date(evento.fecha_inicio).toLocaleDateString(
                "es-PE",
                {
                  timeZone: "America/Lima",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                },
              );

              const editable = puedeGestionarse(evento);

              return (
                <article
                  className={`organizer-event-card ${
                    evento.estado === "cancelado"
                      ? "organizer-event-cancelled"
                      : ""
                  }`}
                  key={evento.id_evento}
                >
                  <div className="organizer-event-info">
                    <div className="organizer-event-tags">
                      <span className="detail-category">
                        {evento.categoria}
                      </span>

                      <span
                        className={`organizer-status status-${evento.estado}`}
                      >
                        {estadosEvento[evento.estado] || evento.estado}
                      </span>
                    </div>

                    <h3>{evento.titulo}</h3>

                    <div className="ticket-detail">
                      <CalendarDays size={17} />
                      {fecha}
                    </div>

                    <div className="ticket-detail">
                      <MapPin size={17} />
                      {evento.lugar}
                    </div>
                  </div>

                  <div className="organizer-event-capacity">
                    <div className="capacity-label">
                      <span>Ocupación</span>

                      <strong>
                        {ocupados} / {evento.capacidad_total}
                      </strong>
                    </div>

                    <div className="capacity-track">
                      <div
                        className="capacity-fill"
                        style={{
                          width: `${porcentaje}%`,
                        }}
                      />
                    </div>

                    <div className="organizer-event-buttons">
                      {evento.estado === "publicado" && (
                        <Link
                          to={`/eventos/${evento.id_evento}`}
                          className="event-view-btn"
                        >
                          Ver evento
                          <ArrowUpRight size={16} />
                        </Link>
                      )}

                      {editable && (
                        <>
                          <Link
                            to={`/organizador/editar/${evento.id_evento}`}
                            className="organizer-edit-btn"
                          >
                            <Pencil size={16} />
                            Editar
                          </Link>

                          <button
                            type="button"
                            className="organizer-cancel-btn"
                            onClick={() => abrirModal(evento)}
                          >
                            <XCircle size={16} />
                            Cancelar
                          </button>
                        </>
                      )}
                    </div>

                    {evento.estado === "cancelado" && (
                      <p className="organizer-event-note">
                        Este evento fue cancelado.
                      </p>
                    )}

                    {evento.estado === "publicado" && !editable && (
                      <p className="organizer-event-note">
                        El periodo de edición y cancelación ha terminado.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* MODAL DE CONFIRMACIÓN */}
      <dialog
        ref={modalRef}
        className="event-cancel-dialog"
        aria-labelledby="cancel-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          cerrarModal();
        }}
      >
        {eventoSeleccionado && (
          <div className="event-cancel-modal">
            <button
              type="button"
              className="event-modal-close"
              onClick={cerrarModal}
              disabled={cancelando}
              aria-label="Cerrar ventana"
            >
              <X size={22} />
            </button>

            <div className="event-modal-icon">
              <AlertTriangle size={32} />
            </div>

            <h2 id="cancel-dialog-title">¿Cancelar evento?</h2>

            <p>Estás a punto de cancelar el siguiente evento:</p>

            <div className="event-modal-name">{eventoSeleccionado.titulo}</div>

            <div className="event-modal-warning">
              <strong>Ten en cuenta:</strong>

              <ul>
                <li>Las inscripciones confirmadas serán canceladas.</li>

                <li>Las entradas QR activas serán anuladas.</li>

                <li>El evento dejará de aparecer en el catálogo.</li>

                <li>Esta acción no se puede deshacer desde el panel.</li>
              </ul>
            </div>

            {errorModal && (
              <p className="auth-error" role="alert">
                {errorModal}
              </p>
            )}

            <div className="event-modal-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={cerrarModal}
                disabled={cancelando}
                autoFocus
              >
                Volver
              </button>

              <button
                type="button"
                className="btn-danger"
                onClick={confirmarCancelacion}
                disabled={cancelando}
              >
                <XCircle size={18} />

                {cancelando ? "Cancelando..." : "Sí, cancelar evento"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}
