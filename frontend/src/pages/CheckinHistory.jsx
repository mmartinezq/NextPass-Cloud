import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  History,
  ScanLine,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  CalendarDays,
} from "lucide-react";

import { apiFetch } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function CheckinHistory() {
  const { token } = useAuth();

  const [eventos, setEventos] = useState([]);
  const [eventoId, setEventoId] = useState("");
  const [datos, setDatos] = useState(null);

  const [cargandoEventos, setCargandoEventos] = useState(true);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);

  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [actualizacion, setActualizacion] = useState(0);

  // Cargar los eventos del organizador
  useEffect(() => {
    let vigente = true;

    const cargarEventos = async () => {
      setCargandoEventos(true);
      setError("");

      try {
        const respuesta = await apiFetch("/eventos/mis-eventos", { token });

        if (!vigente) return;

        const lista = respuesta.eventos || [];

        setEventos(lista);

        if (lista.length > 0) {
          setEventoId(String(lista[0].id_evento));
        }
      } catch (error) {
        if (vigente) {
          setError(error.message);
        }
      } finally {
        if (vigente) {
          setCargandoEventos(false);
        }
      }
    };

    cargarEventos();

    return () => {
      vigente = false;
    };
  }, [token]);

  // Cargar historial del evento seleccionado
  useEffect(() => {
    if (!eventoId) return;

    let vigente = true;

    const cargarHistorial = async () => {
      setCargandoHistorial(true);
      setError("");
      setDatos(null);

      try {
        const respuesta = await apiFetch(
          `/checkins/eventos/${eventoId}/historial`,
          { token },
        );

        if (vigente) {
          setDatos(respuesta);
        }
      } catch (error) {
        if (vigente) {
          setError(error.message);
        }
      } finally {
        if (vigente) {
          setCargandoHistorial(false);
        }
      }
    };

    cargarHistorial();

    return () => {
      vigente = false;
    };
  }, [eventoId, token, actualizacion]);

  // Filtrar registros por resultado y participante
  const registrosFiltrados = useMemo(() => {
    const historial = datos?.historial || [];
    const texto = busqueda.trim().toLowerCase();

    return historial.filter((registro) => {
      const coincideResultado =
        filtro === "todos" || registro.resultado === filtro;

      const coincideBusqueda =
        registro.participante.toLowerCase().includes(texto) ||
        registro.correo_participante.toLowerCase().includes(texto);

      return coincideResultado && coincideBusqueda;
    });
  }, [datos, filtro, busqueda]);

  const resumen = datos?.resumen || {
    total: 0,
    exitosos: 0,
    rechazados: 0,
  };

  const formatearFecha = (fecha) => {
    return new Date(fecha).toLocaleString("es-PE", {
      timeZone: "America/Lima",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  };

  const cambiarEvento = (e) => {
    setDatos(null);
    setEventoId(e.target.value);
    setFiltro("todos");
    setBusqueda("");
  };

  return (
    <main className="page-container">
      <Link to="/organizador" className="detail-back">
        <ArrowLeft size={18} />
        Volver al panel
      </Link>

      <div className="checkin-heading">
        <div className="checkin-heading-icon">
          <History size={30} />
        </div>

        <div>
          <span className="section-eyebrow">CONTROL DE ACCESO</span>

          <h1>Historial de validaciones</h1>

          <p>Supervisa los ingresos y los intentos de acceso a tus eventos.</p>
        </div>
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      <section className="history-selector">
        <div className="form-field">
          <label htmlFor="evento">
            <CalendarDays size={18} />
            Seleccionar evento
          </label>

          <select
            id="evento"
            value={eventoId}
            onChange={cambiarEvento}
            disabled={cargandoEventos}
          >
            <option value="">
              {cargandoEventos ? "Cargando eventos..." : "Selecciona un evento"}
            </option>

            {eventos.map((evento) => (
              <option key={evento.id_evento} value={evento.id_evento}>
                {evento.titulo}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="btn-outline history-refresh"
          disabled={!eventoId || cargandoHistorial}
          onClick={() => {
            setActualizacion((anterior) => anterior + 1);
          }}
        >
          <RefreshCw size={18} />
          Actualizar
        </button>
      </section>

      {!cargandoEventos && eventos.length === 0 && !error && (
        <div className="history-empty">
          <CalendarDays size={38} />
          <h3>No tienes eventos registrados</h3>
          <p>Crea un evento para consultar sus validaciones.</p>
        </div>
      )}

      {cargandoHistorial && (
        <div className="history-empty">
          <p>Cargando historial de validaciones...</p>
        </div>
      )}

      {datos && !cargandoHistorial && (
        <>
          <section className="history-stats">
            <article className="history-stat history-total">
              <div className="history-stat-icon">
                <ScanLine size={24} />
              </div>

              <span>Total de intentos</span>
              <strong>{resumen.total}</strong>
              <small>Validaciones registradas</small>
            </article>

            <article className="history-stat history-success">
              <div className="history-stat-icon">
                <CheckCircle2 size={24} />
              </div>

              <span>Exitosos</span>
              <strong>{resumen.exitosos}</strong>
              <small>Ingresos autorizados</small>
            </article>

            <article className="history-stat history-rejected">
              <div className="history-stat-icon">
                <XCircle size={24} />
              </div>

              <span>Rechazados</span>
              <strong>{resumen.rechazados}</strong>
              <small>Intentos no autorizados</small>
            </article>
          </section>

          <section className="history-table-panel">
            <div className="history-table-heading">
              <div>
                <h2>Registro de accesos</h2>
                <p>{datos.evento.titulo}</p>
              </div>

              <div className="history-search">
                <Search size={18} />

                <input
                  type="search"
                  placeholder="Buscar participante..."
                  aria-label="Buscar participante"
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value);
                  }}
                />
              </div>
            </div>

            <div className="history-filters">
              <button
                type="button"
                className={
                  filtro === "todos"
                    ? "history-filter active"
                    : "history-filter"
                }
                onClick={() => setFiltro("todos")}
              >
                Todos ({resumen.total})
              </button>

              <button
                type="button"
                className={
                  filtro === "exitoso"
                    ? "history-filter active"
                    : "history-filter"
                }
                onClick={() => setFiltro("exitoso")}
              >
                Exitosos ({resumen.exitosos})
              </button>

              <button
                type="button"
                className={
                  filtro === "rechazado"
                    ? "history-filter active"
                    : "history-filter"
                }
                onClick={() => setFiltro("rechazado")}
              >
                Rechazados ({resumen.rechazados})
              </button>
            </div>

            {registrosFiltrados.length === 0 ? (
              <div className="history-empty">
                <History size={40} />
                <h3>No hay registros para mostrar</h3>
                <p>
                  No se encontraron validaciones que coincidan con la consulta.
                </p>
              </div>
            ) : (
              <div className="history-table-wrapper">
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Participante</th>
                      <th>Entrada</th>
                      <th>Resultado</th>
                      <th>Fecha y hora</th>
                      <th>Validador</th>
                    </tr>
                  </thead>

                  <tbody>
                    {registrosFiltrados.map((registro) => (
                      <tr key={registro.id_checkin}>
                        <td>#{registro.id_checkin}</td>

                        <td>
                          <div className="history-participant">
                            <strong>{registro.participante}</strong>

                            <small>{registro.correo_participante}</small>
                          </div>
                        </td>

                        <td>#{registro.id_entrada}</td>

                        <td>
                          <span
                            className={
                              registro.resultado === "exitoso"
                                ? "history-badge success"
                                : "history-badge rejected"
                            }
                          >
                            {registro.resultado === "exitoso" ? (
                              <CheckCircle2 size={15} />
                            ) : (
                              <XCircle size={15} />
                            )}

                            {registro.resultado === "exitoso"
                              ? "Exitoso"
                              : "Rechazado"}
                          </span>
                        </td>

                        <td>{formatearFecha(registro.fecha_checkin)}</td>

                        <td>{registro.validador}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="history-table-footer">
              Mostrando {registrosFiltrados.length} de {resumen.total} registros
            </div>
          </section>
        </>
      )}
    </main>
  );
}
