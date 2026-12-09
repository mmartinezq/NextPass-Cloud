import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Ticket, ArrowUpRight } from "lucide-react";

export default function EventCard({ evento }) {
  const fecha = new Date(evento.fecha_inicio).toLocaleDateString("es-PE", {
    timeZone: "America/Lima",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const disponible =
    evento.estado === "publicado" &&
    evento.cupos_disponibles > 0 &&
    new Date(evento.fecha_inicio) > new Date();

  return (
    <article className="event-card">
      <div className="event-cover">
        {evento.imagen_url ? (
          <img src={evento.imagen_url} alt={evento.titulo} />
        ) : (
          <div className="event-cover-placeholder">
            <Ticket size={42} />
            <span>NextPass</span>
          </div>
        )}

        <span className="event-category">{evento.categoria}</span>
      </div>

      <div className="event-card-body">
        <div className="event-meta">
          <CalendarDays size={16} />
          <span>{fecha}</span>
        </div>

        <h3>{evento.titulo}</h3>

        <p className="event-description">
          {evento.descripcion || "Descubre este evento en NextPass."}
        </p>

        <div className="event-meta">
          <MapPin size={16} />
          <span>{evento.lugar}</span>
        </div>

        <div className="event-card-footer">
          <span className={disponible ? "event-available" : "event-full"}>
            {disponible
              ? `${evento.cupos_disponibles} cupos disponibles`
              : "No disponible"}
          </span>

          <Link to={`/eventos/${evento.id_evento}`} className="event-view-btn">
            Ver evento <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
