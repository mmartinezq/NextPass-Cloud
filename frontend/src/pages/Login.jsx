import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, LogIn } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { iniciarSesion } = useAuth();

  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setCargando(true);

    try {
      await iniciarSesion(correo.trim(), password);

      const destino = location.state?.from;

      navigate(destino ? `${destino.pathname}${destino.search || ""}` : "/", {
        replace: true,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-icon">
          <LogIn size={28} />
        </div>

        <h1>Bienvenido de nuevo</h1>
        <p className="auth-subtitle">
          Inicia sesión para gestionar tus eventos y entradas.
        </p>

        <form onSubmit={manejarSubmit} className="auth-form">
          <label htmlFor="correo">Correo electrónico</label>

          <div className="input-group">
            <Mail size={19} />
            <input
              id="correo"
              type="email"
              placeholder="correo@ejemplo.com"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <label htmlFor="password">Contraseña</label>

          <div className="input-group">
            <Lock size={19} />
            <input
              id="password"
              type="password"
              placeholder="Ingresa tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn-primary auth-submit"
            disabled={cargando}
          >
            {cargando ? "Ingresando..." : "Iniciar sesión"}
          </button>
        </form>

        <p className="auth-footer">
          ¿Todavía no tienes cuenta? <Link to="/registro">Regístrate aquí</Link>
        </p>
      </section>
    </main>
  );
}
