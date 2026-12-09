import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
  ShieldCheck,
  LayoutDashboard,
  Users,
  CalendarDays,
  Ticket,
  ScanLine,
  Search,
  RefreshCw,
  Pencil,
  XCircle,
  AlertTriangle,
  CheckCircle2,
  X,
  MapPin,
} from "lucide-react";

import { apiFetch } from "../services/api";
import { useAuth } from "../context/AuthContext";

const nombresRoles = {
  participante: "Participante",
  organizador: "Organizador",
  admin: "Administrador",
};

const nombresEstados = {
  publicado: "Publicado",
  cancelado: "Cancelado",
  finalizado: "Finalizado",
};

function formatearFecha(fecha) {
  if (!fecha) return "Sin fecha";

  return new Date(fecha).toLocaleString("es-PE", {
    timeZone: "America/Lima",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function puedeGestionarse(evento) {
  return (
    evento.estado === "publicado" &&
    Date.now() < new Date(evento.fecha_inicio).getTime() - 3600000
  );
}

function StatCard({ icono: Icono, titulo, valor }) {
  return (
    <article className="admin-stat-card">
      <div className="admin-stat-icon">
        <Icono size={23} />
      </div>

      <span>{titulo}</span>

      <strong>{valor ?? 0}</strong>
    </article>
  );
}

function DistributionBar({ titulo, valor, total, color }) {
  const porcentaje = total > 0 ? Math.min(100, (valor / total) * 100) : 0;

  return (
    <div className="admin-distribution-item">
      <div className="admin-distribution-label">
        <span>{titulo}</span>
        <strong>{valor}</strong>
      </div>

      <div className="admin-progress-track">
        <div
          className={`admin-progress-fill ${color}`}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { usuario, token } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [seccion, setSeccion] = useState("resumen");

  const [estadisticas, setEstadisticas] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [eventos, setEventos] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [mensaje, setMensaje] = useState(location.state?.mensaje || "");

  const [actualizacion, setActualizacion] = useState(0);

  const [busquedaUsuario, setBusquedaUsuario] = useState("");
  const [filtroRol, setFiltroRol] = useState("todos");

  const [busquedaEvento, setBusquedaEvento] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  const [confirmacion, setConfirmacion] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [errorModal, setErrorModal] = useState("");

  useEffect(() => {
    if (location.state?.mensaje) {
      navigate(location.pathname, {
        replace: true,
        state: null,
      });
    }
  }, [location.state, location.pathname, navigate]);

  // CARGAR INFORMACIÓN ADMINISTRATIVA
  useEffect(() => {
    let activo = true;

    async function cargarDatos() {
      setCargando(true);
      setError("");

      try {
        const [datosEstadisticas, datosUsuarios, datosEventos] =
          await Promise.all([
            apiFetch("/admin/estadisticas", { token }),
            apiFetch("/admin/usuarios", { token }),
            apiFetch("/admin/eventos", { token }),
          ]);

        if (!activo) return;

        setEstadisticas(datosEstadisticas.estadisticas);
        setUsuarios(datosUsuarios.usuarios || []);
        setEventos(datosEventos.eventos || []);
      } catch (error) {
        if (activo) setError(error.message);
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarDatos();

    return () => {
      activo = false;
    };
  }, [token, actualizacion]);

  // FILTRAR USUARIOS
  const usuariosFiltrados = useMemo(() => {
    const texto = busquedaUsuario.trim().toLowerCase();

    return usuarios.filter((item) => {
      const coincideTexto =
        item.nombre.toLowerCase().includes(texto) ||
        item.correo.toLowerCase().includes(texto);

      const coincideRol = filtroRol === "todos" || item.rol === filtroRol;

      return coincideTexto && coincideRol;
    });
  }, [usuarios, busquedaUsuario, filtroRol]);

  // FILTRAR EVENTOS
  const eventosFiltrados = useMemo(() => {
    const texto = busquedaEvento.trim().toLowerCase();

    return eventos.filter((evento) => {
      const contenido = [
        evento.titulo,
        evento.organizador,
        evento.categoria,
        evento.lugar,
      ]
        .join(" ")
        .toLowerCase();

      const coincideTexto = contenido.includes(texto);

      const coincideEstado =
        filtroEstado === "todos" || evento.estado === filtroEstado;

      return coincideTexto && coincideEstado;
    });
  }, [eventos, busquedaEvento, filtroEstado]);

  const actualizarDatos = () => {
    setActualizacion((valor) => valor + 1);
  };

  // SOLICITAR CONFIRMACIÓN DE CAMBIO DE ROL
  const solicitarCambioRol = (item, nuevoRol) => {
    if (item.rol === nuevoRol) return;

    setErrorModal("");

    setConfirmacion({
      tipo: "rol",
      usuario: item,
      nuevoRol,
    });
  };

  // SOLICITAR CONFIRMACIÓN DE CANCELACIÓN
  const solicitarCancelacion = (evento) => {
    setErrorModal("");

    setConfirmacion({
      tipo: "evento",
      evento,
    });
  };

  const cerrarConfirmacion = () => {
    if (procesando) return;

    setConfirmacion(null);
    setErrorModal("");
  };

  // EJECUTAR ACCIÓN ADMINISTRATIVA
  const ejecutarAccion = async () => {
    if (!confirmacion || procesando) return;

    setProcesando(true);
    setErrorModal("");
    setMensaje("");

    try {
      if (confirmacion.tipo === "rol") {
        const respuesta = await apiFetch(
          `/admin/usuarios/${confirmacion.usuario.id_usuario}/rol`,
          {
            method: "PATCH",
            token,
            body: JSON.stringify({
              rol: confirmacion.nuevoRol,
            }),
          },
        );

        setMensaje(respuesta.message);
      }

      if (confirmacion.tipo === "evento") {
        const respuesta = await apiFetch(
          `/eventos/${confirmacion.evento.id_evento}/cancelar`,
          {
            method: "PATCH",
            token,
          },
        );

        setMensaje(
          `${respuesta.message}. ` +
            `${respuesta.inscripciones_canceladas} inscripciones canceladas y ` +
            `${respuesta.entradas_anuladas} entradas anuladas.`,
        );
      }

      setConfirmacion(null);
      actualizarDatos();
    } catch (error) {
      setErrorModal(error.message);
    } finally {
      setProcesando(false);
    }
  };

  return (
    <main className="page-container admin-page">
      {/* ENCABEZADO */}
      <header className="admin-heading">
        <div className="admin-heading-content">
          <div className="admin-heading-icon">
            <ShieldCheck size={30} />
          </div>

          <div>
            <span className="section-eyebrow">ADMINISTRACIÓN GENERAL</span>

            <h1>Panel de administración</h1>

            <p>Supervisa y administra toda la plataforma NextPass.</p>
          </div>
        </div>

        <button
          className="btn-outline"
          onClick={actualizarDatos}
          disabled={cargando || procesando}
        >
          <RefreshCw size={17} />
          Actualizar
        </button>
      </header>

      {/* MENSAJE DE ÉXITO */}
      {mensaje && (
        <div className="admin-success-message" role="status">
          <CheckCircle2 size={21} />
          <span>{mensaje}</span>

          <button
            type="button"
            aria-label="Cerrar mensaje"
            onClick={() => setMensaje("")}
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* NAVEGACIÓN INTERNA */}
      <nav className="admin-tabs" aria-label="Secciones administrativas">
        <button
          className={seccion === "resumen" ? "active" : ""}
          onClick={() => setSeccion("resumen")}
        >
          <LayoutDashboard size={19} />
          Resumen
        </button>

        <button
          className={seccion === "usuarios" ? "active" : ""}
          onClick={() => setSeccion("usuarios")}
        >
          <Users size={19} />
          Usuarios
        </button>

        <button
          className={seccion === "eventos" ? "active" : ""}
          onClick={() => setSeccion("eventos")}
        >
          <CalendarDays size={19} />
          Eventos
        </button>
      </nav>

      {cargando && (
        <div className="admin-panel admin-empty">
          Cargando información administrativa...
        </div>
      )}

      {!cargando && error && (
        <div className="admin-panel">
          <div className="auth-error">{error}</div>

          <button className="btn-outline" onClick={actualizarDatos}>
            <RefreshCw size={16} />
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && estadisticas && (
        <>
          {/* SECCIÓN RESUMEN */}
          {seccion === "resumen" && (
            <>
              <section className="admin-stats-grid">
                <StatCard
                  icono={Users}
                  titulo="Usuarios registrados"
                  valor={estadisticas.total_usuarios}
                />

                <StatCard
                  icono={CalendarDays}
                  titulo="Eventos registrados"
                  valor={estadisticas.total_eventos}
                />

                <StatCard
                  icono={Ticket}
                  titulo="Inscripciones confirmadas"
                  valor={estadisticas.inscripciones_confirmadas}
                />

                <StatCard
                  icono={ScanLine}
                  titulo="Check-ins exitosos"
                  valor={estadisticas.checkins_exitosos}
                />
              </section>

              <section className="admin-summary-grid">
                <article className="admin-panel">
                  <h2>Distribución de usuarios</h2>

                  <p className="admin-panel-description">
                    Usuarios registrados según su rol.
                  </p>

                  <DistributionBar
                    titulo="Participantes"
                    valor={estadisticas.total_participantes}
                    total={estadisticas.total_usuarios}
                    color="purple"
                  />

                  <DistributionBar
                    titulo="Organizadores"
                    valor={estadisticas.total_organizadores}
                    total={estadisticas.total_usuarios}
                    color="blue"
                  />

                  <DistributionBar
                    titulo="Administradores"
                    valor={estadisticas.total_administradores}
                    total={estadisticas.total_usuarios}
                    color="green"
                  />
                </article>

                <article className="admin-panel">
                  <h2>Estado de los eventos</h2>

                  <p className="admin-panel-description">
                    Distribución según el estado registrado.
                  </p>

                  <DistributionBar
                    titulo="Publicados"
                    valor={estadisticas.eventos_publicados}
                    total={estadisticas.total_eventos}
                    color="green"
                  />

                  <DistributionBar
                    titulo="Cancelados"
                    valor={estadisticas.eventos_cancelados}
                    total={estadisticas.total_eventos}
                    color="red"
                  />

                  <DistributionBar
                    titulo="Finalizados"
                    valor={estadisticas.eventos_finalizados}
                    total={estadisticas.total_eventos}
                    color="gray"
                  />
                </article>
              </section>

              <section className="admin-panel">
                <h2>Actividad de la plataforma</h2>

                <div className="admin-activity-grid">
                  <div>
                    <span>Entradas activas</span>
                    <strong>{estadisticas.entradas_activas}</strong>
                  </div>

                  <div>
                    <span>Inscripciones canceladas</span>
                    <strong>{estadisticas.inscripciones_canceladas}</strong>
                  </div>

                  <div>
                    <span>Check-ins rechazados</span>
                    <strong>{estadisticas.checkins_rechazados}</strong>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* SECCIÓN USUARIOS */}
          {seccion === "usuarios" && (
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Gestión de usuarios</h2>

                  <p className="admin-panel-description">
                    Consulta los usuarios y administra sus permisos.
                  </p>
                </div>

                <span className="admin-count">
                  {usuariosFiltrados.length} usuarios
                </span>
              </div>

              <div className="admin-filters">
                <div className="admin-search">
                  <Search size={19} />

                  <input
                    type="search"
                    placeholder="Buscar por nombre o correo..."
                    aria-label="Buscar usuario"
                    value={busquedaUsuario}
                    onChange={(e) => setBusquedaUsuario(e.target.value)}
                  />
                </div>

                <select
                  aria-label="Filtrar por rol"
                  value={filtroRol}
                  onChange={(e) => setFiltroRol(e.target.value)}
                >
                  <option value="todos">Todos los roles</option>
                  <option value="participante">Participantes</option>
                  <option value="organizador">Organizadores</option>
                  <option value="admin">Administradores</option>
                </select>
              </div>

              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Usuario</th>
                      <th>Rol actual</th>
                      <th>Fecha de registro</th>
                      <th>Acción</th>
                    </tr>
                  </thead>

                  <tbody>
                    {usuariosFiltrados.map((item) => {
                      const esCuentaPropia =
                        String(item.id_usuario) === String(usuario?.id_usuario);

                      return (
                        <tr key={item.id_usuario}>
                          <td>#{item.id_usuario}</td>

                          <td>
                            <div className="admin-user-cell">
                              <div className="admin-avatar">
                                {item.nombre.charAt(0).toUpperCase()}
                              </div>

                              <div>
                                <strong>{item.nombre}</strong>
                                <small>{item.correo}</small>
                              </div>
                            </div>
                          </td>

                          <td>
                            <span className={`admin-badge role-${item.rol}`}>
                              {nombresRoles[item.rol]}
                            </span>
                          </td>

                          <td>{formatearFecha(item.fecha_registro)}</td>

                          <td>
                            {esCuentaPropia ? (
                              <span className="admin-own-account">
                                Tu cuenta
                              </span>
                            ) : (
                              <select
                                className="admin-role-select"
                                aria-label={`Cambiar rol de ${item.nombre}`}
                                value={item.rol}
                                disabled={procesando}
                                onChange={(e) =>
                                  solicitarCambioRol(item, e.target.value)
                                }
                              >
                                <option value="participante">
                                  Participante
                                </option>

                                <option value="organizador">Organizador</option>

                                <option value="admin">Administrador</option>
                              </select>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {usuariosFiltrados.length === 0 && (
                <div className="admin-empty">No se encontraron usuarios.</div>
              )}
            </section>
          )}

          {/* SECCIÓN EVENTOS */}
          {seccion === "eventos" && (
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>Gestión global de eventos</h2>

                  <p className="admin-panel-description">
                    Administra los eventos de todos los organizadores.
                  </p>
                </div>

                <span className="admin-count">
                  {eventosFiltrados.length} eventos
                </span>
              </div>

              <div className="admin-filters">
                <div className="admin-search">
                  <Search size={19} />

                  <input
                    type="search"
                    placeholder="Buscar evento u organizador..."
                    aria-label="Buscar evento"
                    value={busquedaEvento}
                    onChange={(e) => setBusquedaEvento(e.target.value)}
                  />
                </div>

                <select
                  aria-label="Filtrar por estado"
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <option value="todos">Todos los estados</option>
                  <option value="publicado">Publicados</option>
                  <option value="cancelado">Cancelados</option>
                  <option value="finalizado">Finalizados</option>
                </select>
              </div>

              <div className="admin-events-list">
                {eventosFiltrados.map((evento) => {
                  const inscritos =
                    Number(evento.capacidad_total) -
                    Number(evento.cupos_disponibles);

                  return (
                    <article
                      className="admin-event-card"
                      key={evento.id_evento}
                    >
                      <div className="admin-event-main">
                        <div className="admin-event-tags">
                          <span className="admin-category">
                            {evento.categoria}
                          </span>

                          <span
                            className={`admin-badge event-${evento.estado}`}
                          >
                            {nombresEstados[evento.estado]}
                          </span>
                        </div>

                        <h3>{evento.titulo}</h3>

                        <p>
                          Organizador: <strong>{evento.organizador}</strong>
                        </p>

                        <div className="admin-event-meta">
                          <span>
                            <CalendarDays size={15} />
                            {formatearFecha(evento.fecha_inicio)}
                          </span>

                          <span>
                            <MapPin size={15} />
                            {evento.lugar}
                          </span>

                          <span>
                            <Users size={15} />
                            {inscritos} / {evento.capacidad_total}
                          </span>
                        </div>
                      </div>

                      <div className="admin-event-actions">
                        {evento.estado === "publicado" && (
                          <Link
                            className="btn-outline"
                            to={`/eventos/${evento.id_evento}`}
                          >
                            Ver evento
                          </Link>
                        )}

                        {puedeGestionarse(evento) && (
                          <>
                            <Link
                              className="admin-edit-btn"
                              to={`/organizador/editar/${evento.id_evento}?origen=admin`}
                            >
                              <Pencil size={16} />
                              Editar
                            </Link>

                            <button
                              className="admin-cancel-btn"
                              disabled={procesando}
                              onClick={() => solicitarCancelacion(evento)}
                            >
                              <XCircle size={16} />
                              Cancelar
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {eventosFiltrados.length === 0 && (
                <div className="admin-empty">No se encontraron eventos.</div>
              )}
            </section>
          )}
        </>
      )}

      {/* MODAL DE CONFIRMACIÓN */}
      {confirmacion && (
        <div className="admin-modal-overlay">
          <section
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-modal-title"
          >
            <button
              className="admin-modal-close"
              aria-label="Cerrar confirmación"
              onClick={cerrarConfirmacion}
              disabled={procesando}
            >
              <X size={22} />
            </button>

            <div className="admin-modal-icon">
              <AlertTriangle size={29} />
            </div>

            {confirmacion.tipo === "rol" ? (
              <>
                <h2 id="admin-modal-title">Confirmar cambio de rol</h2>

                <p>Estás modificando los permisos de:</p>

                <strong className="admin-modal-name">
                  {confirmacion.usuario.nombre}
                </strong>

                <div className="admin-role-transition">
                  <span>{nombresRoles[confirmacion.usuario.rol]}</span>

                  <span>→</span>

                  <strong>{nombresRoles[confirmacion.nuevoRol]}</strong>
                </div>

                <p>
                  El usuario tendrá los permisos correspondientes al nuevo rol.
                </p>
              </>
            ) : (
              <>
                <h2 id="admin-modal-title">Cancelar evento</h2>

                <p>Estás a punto de cancelar:</p>

                <strong className="admin-modal-name">
                  {confirmacion.evento.titulo}
                </strong>

                <div className="admin-modal-warning">
                  Se cancelarán las inscripciones confirmadas, se anularán las
                  entradas activas y el evento dejará de aparecer en el catálogo
                  público.
                </div>

                <p>Esta acción no se puede revertir desde el panel.</p>
              </>
            )}

            {errorModal && (
              <div className="auth-error" role="alert">
                {errorModal}
              </div>
            )}

            <div className="admin-modal-actions">
              <button
                className="btn-outline"
                disabled={procesando}
                onClick={cerrarConfirmacion}
              >
                Volver
              </button>

              <button
                className={
                  confirmacion.tipo === "evento" ? "btn-danger" : "btn-primary"
                }
                disabled={procesando}
                onClick={ejecutarAccion}
              >
                {procesando
                  ? "Procesando..."
                  : confirmacion.tipo === "rol"
                    ? "Confirmar cambio"
                    : "Sí, cancelar evento"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
