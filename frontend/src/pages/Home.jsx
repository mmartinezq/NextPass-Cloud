import { useEffect, useMemo, useState } from "react";
import { Search, CalendarDays, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { apiFetch } from "../services/api";
import EventCard from "../components/EventCard";

export default function Home() {
  const [eventos, setEventos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiFetch("/eventos"), apiFetch("/categorias")])
      .then(([datosEventos, datosCategorias]) => {
        setEventos(datosEventos.eventos || []);
        setCategorias(datosCategorias.categorias || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  const eventosFiltrados = useMemo(() => {
    return eventos.filter((evento) => {
      const texto = busqueda.toLocaleLowerCase("es-PE").trim();

      const coincideBusqueda =
        evento.titulo.toLocaleLowerCase("es-PE").includes(texto) ||
        (evento.descripcion || "").toLocaleLowerCase("es-PE").includes(texto) ||
        (evento.lugar || "").toLocaleLowerCase("es-PE").includes(texto);

      const coincideCategoria =
        categoria === "todas" || evento.categoria === categoria;

      return coincideBusqueda && coincideCategoria;
    });
  }, [eventos, busqueda, categoria]);

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <div className="hero-badge">
            <CalendarDays size={16} />
            Tu próxima experiencia comienza aquí
          </div>

          <h1>
            Descubre eventos que
            <span> te inspiran.</span>
          </h1>

          <p>
            Explora conferencias, talleres y experiencias únicas. Inscríbete
            gratis y lleva tus entradas digitales siempre contigo.
          </p>

          <a href="#explorar" className="hero-button">
            Explorar eventos <ArrowRight size={19} />
          </a>
        </div>

        <div className="hero-decoration">
          <div className="hero-circle hero-circle-one" />
          <div className="hero-circle hero-circle-two" />
          <div className="hero-ticket">
            <CalendarDays size={36} />
            <strong>NextPass</strong>
            <span>Tu entrada a nuevas experiencias</span>
          </div>
        </div>
      </section>

      <main className="page-container" id="explorar">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">EXPLORA Y DESCUBRE</span>
            <h2>Próximos eventos</h2>
            <p>Encuentra una experiencia hecha para ti.</p>
          </div>
        </div>

        <div className="event-filters">
          <div className="search-box">
            <Search size={20} />
            <input
              type="search"
              placeholder="Buscar eventos, lugares..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar eventos"
            />
          </div>

          <select
            className="category-select"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            aria-label="Filtrar por categoría"
          >
            <option value="todas">Todas las categorías</option>

            {categorias.map((item) => (
              <option key={item.id_categoria} value={item.nombre}>
                {item.nombre}
              </option>
            ))}
          </select>
        </div>

        {cargando ? (
          <p className="event-feedback">Cargando eventos...</p>
        ) : error ? (
          <p className="event-feedback auth-error">{error}</p>
        ) : eventosFiltrados.length === 0 ? (
          <p className="event-feedback">
            No encontramos eventos con esos filtros.
          </p>
        ) : (
          <div className="event-grid">
            {eventosFiltrados.map((evento) => (
              <EventCard key={evento.id_evento} evento={evento} />
            ))}
          </div>
        )}

        <div className="home-bottom-banner">
          <div>
            <h3>¿Organizas eventos?</h3>
            <p>Publica tus eventos y gestiona inscripciones desde NextPass.</p>
          </div>

          <Link to="/organizador" className="btn-primary">
            Panel organizador <ArrowRight size={17} />
          </Link>
        </div>
      </main>
    </>
  );
}
