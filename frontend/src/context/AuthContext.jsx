import { createContext, useContext, useEffect, useState } from "react";

import { apiFetch } from "../services/api";

const AuthContext = createContext(null);

const CLAVE_SESION = "nextpass_sesion";

function leerSesionGuardada() {
  try {
    const guardada = sessionStorage.getItem(CLAVE_SESION);
    const datos = guardada ? JSON.parse(guardada) : null;

    if (datos && typeof datos.token === "string" && datos.token.length > 0) {
      return { token: datos.token, usuario: null };
    }
  } catch {
    // Ignorar sesiones dañadas.
  }

  return null;
}

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(leerSesionGuardada);
  const [verificando, setVerificando] = useState(true);

  const guardarSesion = (token, usuario) => {
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify({ token }));

    setSesion({ token, usuario });
  };

  const cerrarSesion = () => {
    sessionStorage.removeItem(CLAVE_SESION);
    setSesion(null);
  };

  // Comprobar la sesión guardada al cargar la aplicación.
  useEffect(() => {
    let activo = true;

    async function restaurarSesion() {
      if (!sesion?.token) {
        setVerificando(false);
        return;
      }

      try {
        const datos = await apiFetch("/auth/me", {
          token: sesion.token,
        });

        if (!activo) return;

        const usuario = datos.usuario || datos;

        setSesion((actual) =>
          actual?.token === sesion.token ? { ...actual, usuario } : actual,
        );
      } catch {
        if (!activo) return;

        sessionStorage.removeItem(CLAVE_SESION);
        setSesion(null);
      } finally {
        if (activo) setVerificando(false);
      }
    }

    restaurarSesion();

    return () => {
      activo = false;
    };
    // Solo se verifica al montar el proveedor.
  }, []);

  const iniciarSesion = async (correo, password) => {
    const datos = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ correo, password }),
    });

    const perfil = await apiFetch("/auth/me", {
      token: datos.token,
    });

    guardarSesion(datos.token, perfil.usuario || perfil);

    return datos;
  };

  const registrar = async (nombre, correo, password) => {
    const datos = await apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({ nombre, correo, password }),
    });

    // Si el registro no devuelve token,
    // iniciar sesión con las credenciales recién creadas.
    if (!datos.token) {
      return iniciarSesion(correo, password);
    }

    const perfil = await apiFetch("/auth/me", {
      token: datos.token,
    });

    guardarSesion(datos.token, perfil.usuario || perfil);

    return datos;
  };

  return (
    <AuthContext.Provider
      value={{
        sesion,
        usuario: sesion?.usuario || null,
        token: sesion?.token || null,
        verificando,
        iniciarSesion,
        registrar,
        cerrarSesion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const contexto = useContext(AuthContext);

  if (!contexto) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }

  return contexto;
}
