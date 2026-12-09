import { Link, NavLink, useNavigate } from "react-router-dom";
import { Ticket, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { usuario, cerrarSesion, verificando } = useAuth();
  const navigate = useNavigate();

  const salir = () => {
    cerrarSesion();
    navigate("/");
  };

  if (verificando) {
    return (
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand">
            <Ticket size={27} />
            <span>NextPass</span>
          </Link>

          <span>Verificando sesión...</span>
        </div>
      </header>
    );
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <Ticket size={27} />
          <span>NextPass</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/" end>
            Explorar eventos
          </NavLink>

          {usuario && <NavLink to="/mis-entradas">Mis entradas</NavLink>}

          {["organizador", "admin"].includes(usuario?.rol) && (
            <NavLink to="/organizador">Organizador</NavLink>
          )}

          {usuario?.rol === "admin" && (
            <NavLink to="/admin" className="nav-admin-link">
              <ShieldCheck size={17} />
              Administración
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {usuario ? (
            <>
              <div className="nav-user-info">
                <span className="user-name">{usuario.nombre}</span>

                <span className={`nav-role nav-role-${usuario.rol}`}>
                  {usuario.rol === "admin"
                    ? "Administrador"
                    : usuario.rol === "organizador"
                      ? "Organizador"
                      : "Participante"}
                </span>
              </div>

              <button onClick={salir} className="btn-outline">
                <LogOut size={16} />
                Salir
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline">
                Iniciar sesión
              </Link>

              <Link to="/registro" className="btn-primary">
                Registrarse
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
