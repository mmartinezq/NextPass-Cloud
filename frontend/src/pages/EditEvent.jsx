import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowLeft, Pencil, Save, Users } from "lucide-react";

import { apiFetch } from "../services/api";
import { useAuth } from "../context/AuthContext";

const formularioInicial = {
  titulo: "",
  descripcion: "",
  categoria_id: "",
  fecha_inicio: "",
  fecha_fin: "",
  lugar: "",
  capacidad_total: "",
  imagen_url: "",
};

// Convertir fecha UTC a fecha local para el formulario
const convertirFechaLocal = (fecha) => {
  if (!fecha) return "";

  const valor = new Date(fecha);

  if (Number.isNaN(valor.getTime())) return "";

  const local = new Date(valor.getTime() - valor.getTimezoneOffset() * 60000);

  return local.toISOString().slice(0, 16);
};

export default function EditEvent() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario, token } = useAuth();
  const [searchParams] = useSearchParams();

  const vieneDeAdmin =
    usuario?.rol === "admin" && searchParams.get("origen") === "admin";

  const rutaRegreso = vieneDeAdmin ? "/admin" : "/organizador";
  const [formulario, setFormulario] = useState(formularioInicial);
  const [categorias, setCategorias] = useState([]);
  const [inscritos, setInscritos] = useState(0);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [eventoDisponible, setEventoDisponible] = useState(false);
  const [error, setError] = useState("");

  // Cargar evento y categorías
  useEffect(() => {
    let activo = true;

    const cargarDatos = async () => {
      setCargando(true);
      setEventoDisponible(false);
      setError("");

      try {
        const [datosEvento, datosCategorias] = await Promise.all([
          apiFetch(`/eventos/${id}`),
          apiFetch("/categorias"),
        ]);

        if (!activo) return;

        const evento = datosEvento.evento;

        const esAdministrador = usuario?.rol === "admin";

        const esPropietario =
          String(evento.organizador_id) === String(usuario?.id_usuario);

        if (!esAdministrador && !esPropietario) {
          throw new Error("No tienes permiso para editar este evento.");
        }

        const aperturaCheckin =
          new Date(evento.fecha_inicio).getTime() - 60 * 60 * 1000;

        if (evento.estado !== "publicado" || Date.now() >= aperturaCheckin) {
          throw new Error("Este evento ya no se puede editar.");
        }

        setCategorias(datosCategorias.categorias || []);

        setInscritos(
          Number(evento.capacidad_total) - Number(evento.cupos_disponibles),
        );

        setFormulario({
          titulo: evento.titulo || "",
          descripcion: evento.descripcion || "",
          categoria_id: String(evento.categoria_id),
          fecha_inicio: convertirFechaLocal(evento.fecha_inicio),
          fecha_fin: convertirFechaLocal(evento.fecha_fin),
          lugar: evento.lugar || "",
          capacidad_total: String(evento.capacidad_total),
          imagen_url: evento.imagen_url || "",
        });

        setEventoDisponible(true);
      } catch (err) {
        if (activo) {
          setError(err.message);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    cargarDatos();

    return () => {
      activo = false;
    };
  }, [id, usuario?.id_usuario, usuario?.rol]);

  // Actualizar campos del formulario
  const actualizarCampo = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  // Guardar cambios
  const editarEvento = async (e) => {
    e.preventDefault();

    if (guardando || !eventoDisponible) return;

    setError("");

    const inicio = new Date(formulario.fecha_inicio);

    const fin = formulario.fecha_fin ? new Date(formulario.fecha_fin) : null;

    if (
      Number.isNaN(inicio.getTime()) ||
      (fin && Number.isNaN(fin.getTime()))
    ) {
      setError("Ingresa fechas válidas.");
      return;
    }

    if (inicio <= new Date()) {
      setError("La fecha de inicio debe ser futura.");
      return;
    }

    if (fin && fin <= inicio) {
      setError("La fecha de finalización debe ser posterior al inicio.");
      return;
    }

    const capacidad = Number(formulario.capacidad_total);

    if (
      !Number.isSafeInteger(capacidad) ||
      capacidad <= 0 ||
      capacidad > 2147483647
    ) {
      setError("La capacidad debe ser un número entero válido mayor que cero.");
      return;
    }

    if (capacidad < inscritos) {
      setError(
        `La capacidad no puede ser menor a los ${inscritos} inscritos confirmados.`,
      );
      return;
    }

    setGuardando(true);

    try {
      await apiFetch(`/eventos/${id}`, {
        method: "PUT",
        token,
        body: JSON.stringify({
          titulo: formulario.titulo.trim(),
          descripcion: formulario.descripcion.trim(),
          categoria_id: Number(formulario.categoria_id),
          fecha_inicio: inicio.toISOString(),
          fecha_fin: fin ? fin.toISOString() : null,
          lugar: formulario.lugar.trim(),
          capacidad_total: capacidad,
          imagen_url: formulario.imagen_url.trim() || null,
        }),
      });

      navigate(rutaRegreso, {
        state: {
          mensaje: "Evento actualizado correctamente.",
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <main className="page-container">
        <p>Cargando información del evento...</p>
      </main>
    );
  }

  if (!eventoDisponible) {
    return (
      <main className="page-container">
        <Link to={rutaRegreso} className="detail-back">
          <ArrowLeft size={18} />
          Volver al panel
        </Link>

        <p className="auth-error" role="alert">
          {error || "Evento no disponible."}
        </p>
      </main>
    );
  }

  return (
    <main className="page-container">
      <Link to={rutaRegreso} className="detail-back">
        <ArrowLeft size={18} />
        Volver al panel
      </Link>

      <div className="create-event-heading">
        <div className="create-event-icon">
          <Pencil size={28} />
        </div>

        <div>
          <span className="section-eyebrow">ORGANIZACIÓN DE EVENTOS</span>

          <h1>Editar evento</h1>

          <p>Actualiza la información de tu evento en NextPass.</p>
        </div>
      </div>

      <div className="edit-event-notice">
        <Users size={24} />

        <div>
          <strong>{inscritos} participantes inscritos</strong>

          <p>
            Los cambios conservarán las inscripciones existentes. La capacidad
            no puede ser inferior al número de inscritos.
          </p>
        </div>
      </div>

      <form className="create-event-form" onSubmit={editarEvento}>
        <div className="form-section">
          <h2>Información general</h2>

          <div className="form-field">
            <label htmlFor="titulo">Título del evento *</label>

            <input
              id="titulo"
              name="titulo"
              type="text"
              value={formulario.titulo}
              onChange={actualizarCampo}
              maxLength={150}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="descripcion">Descripción</label>

            <textarea
              id="descripcion"
              name="descripcion"
              rows={5}
              value={formulario.descripcion}
              onChange={actualizarCampo}
            />
          </div>

          <div className="form-field">
            <label htmlFor="categoria_id">Categoría *</label>

            <select
              id="categoria_id"
              name="categoria_id"
              value={formulario.categoria_id}
              onChange={actualizarCampo}
              required
            >
              <option value="">Selecciona una categoría</option>

              {categorias.map((categoria) => (
                <option
                  key={categoria.id_categoria}
                  value={categoria.id_categoria}
                >
                  {categoria.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-section">
          <h2>Fecha y ubicación</h2>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="fecha_inicio">Fecha de inicio *</label>

              <input
                id="fecha_inicio"
                name="fecha_inicio"
                type="datetime-local"
                value={formulario.fecha_inicio}
                onChange={actualizarCampo}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="fecha_fin">Fecha de finalización</label>

              <input
                id="fecha_fin"
                name="fecha_fin"
                type="datetime-local"
                value={formulario.fecha_fin}
                onChange={actualizarCampo}
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="lugar">Lugar *</label>

            <input
              id="lugar"
              name="lugar"
              type="text"
              value={formulario.lugar}
              onChange={actualizarCampo}
              maxLength={200}
              required
            />
          </div>
        </div>

        <div className="form-section">
          <h2>Capacidad e imagen</h2>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="capacidad_total">Capacidad máxima *</label>

              <input
                id="capacidad_total"
                name="capacidad_total"
                type="number"
                min={Math.max(1, inscritos)}
                max={2147483647}
                step="1"
                value={formulario.capacidad_total}
                onChange={actualizarCampo}
                required
              />

              <small className="edit-field-help">
                Capacidad mínima: {Math.max(1, inscritos)}
              </small>
            </div>

            <div className="form-field">
              <label htmlFor="imagen_url">URL de imagen (opcional)</label>

              <input
                id="imagen_url"
                name="imagen_url"
                type="url"
                placeholder="https://ejemplo.com/imagen.jpg"
                value={formulario.imagen_url}
                onChange={actualizarCampo}
              />
            </div>
          </div>
        </div>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <div className="create-event-actions">
          <Link to={rutaRegreso} className="btn-outline">
            Volver sin guardar
          </Link>

          <button type="submit" className="btn-primary" disabled={guardando}>
            <Save size={18} />

            {guardando ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </form>
    </main>
  );
}
