import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarPlus, Save } from "lucide-react";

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

export default function CreateEvent() {
  const navigate = useNavigate();
  const { token } = useAuth();

  const [formulario, setFormulario] = useState(formularioInicial);
  const [categorias, setCategorias] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [cargandoCategorias, setCargandoCategorias] = useState(true);

  useEffect(() => {
    apiFetch("/categorias")
      .then((datos) => {
        setCategorias(datos.categorias || []);
      })
      .catch((err) => {
        setError(err.message);
      })
      .finally(() => {
        setCargandoCategorias(false);
      });
  }, []);

  const actualizarCampo = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  const crearEvento = async (e) => {
    e.preventDefault();
    setError("");

    const inicio = new Date(formulario.fecha_inicio);
    const fin = new Date(formulario.fecha_fin);

    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
      setError("Ingresa fechas válidas.");
      return;
    }

    if (inicio <= new Date()) {
      setError("La fecha de inicio debe ser futura.");
      return;
    }

    if (fin <= inicio) {
      setError("La fecha de finalización debe ser posterior al inicio.");
      return;
    }

    const capacidad = Number(formulario.capacidad_total);

    if (!Number.isSafeInteger(capacidad) || capacidad <= 0) {
      setError("La capacidad debe ser un número entero mayor que cero.");
      return;
    }

    setGuardando(true);

    try {
      await apiFetch("/eventos", {
        method: "POST",
        token,
        body: JSON.stringify({
          titulo: formulario.titulo.trim(),
          descripcion: formulario.descripcion.trim(),
          categoria_id: Number(formulario.categoria_id),
          fecha_inicio: inicio.toISOString(),
          fecha_fin: fin.toISOString(),
          lugar: formulario.lugar.trim(),
          capacidad_total: capacidad,
          imagen_url: formulario.imagen_url.trim() || null,
        }),
      });

      navigate("/organizador");
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <main className="page-container">
      <Link to="/organizador" className="detail-back">
        <ArrowLeft size={18} />
        Volver al panel
      </Link>

      <div className="create-event-heading">
        <div className="create-event-icon">
          <CalendarPlus size={28} />
        </div>

        <div>
          <span className="section-eyebrow">ORGANIZACIÓN DE EVENTOS</span>
          <h1>Crear nuevo evento</h1>
          <p>Completa la información para publicar tu evento en NextPass.</p>
        </div>
      </div>

      <form className="create-event-form" onSubmit={crearEvento}>
        <div className="form-section">
          <h2>Información general</h2>

          <div className="form-field">
            <label htmlFor="titulo">Título del evento *</label>
            <input
              id="titulo"
              name="titulo"
              type="text"
              placeholder="Ej. Congreso de Tecnología 2027"
              value={formulario.titulo}
              onChange={actualizarCampo}
              maxLength={150}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="descripcion">Descripción *</label>
            <textarea
              id="descripcion"
              name="descripcion"
              rows={5}
              placeholder="Describe de qué tratará el evento..."
              value={formulario.descripcion}
              onChange={actualizarCampo}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="categoria_id">Categoría *</label>
            <select
              id="categoria_id"
              name="categoria_id"
              value={formulario.categoria_id}
              onChange={actualizarCampo}
              disabled={cargandoCategorias}
              required
            >
              <option value="">
                {cargandoCategorias
                  ? "Cargando categorías..."
                  : "Selecciona una categoría"}
              </option>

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
              <label htmlFor="fecha_fin">Fecha de finalización *</label>
              <input
                id="fecha_fin"
                name="fecha_fin"
                type="datetime-local"
                value={formulario.fecha_fin}
                onChange={actualizarCampo}
                required
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="lugar">Lugar *</label>
            <input
              id="lugar"
              name="lugar"
              type="text"
              placeholder="Ej. Auditorio principal"
              value={formulario.lugar}
              onChange={actualizarCampo}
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
                min="1"
                step="1"
                placeholder="Ej. 100"
                value={formulario.capacidad_total}
                onChange={actualizarCampo}
                required
              />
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
          <Link to="/organizador" className="btn-outline">
            Cancelar
          </Link>

          <button
            type="submit"
            className="btn-primary"
            disabled={guardando || cargandoCategorias}
          >
            <Save size={18} />
            {guardando ? "Publicando..." : "Publicar evento"}
          </button>
        </div>
      </form>
    </main>
  );
}
