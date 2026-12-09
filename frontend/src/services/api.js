const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export async function apiFetch(ruta, opciones = {}) {
  const { token, headers, ...resto } = opciones;

  const respuesta = await fetch(`${API_URL}${ruta}`, {
    ...resto,
    headers: {
      ...(resto.body ? { "Content-Type": "application/json" } : {}),
      ...headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    throw new Error(datos.message || `Error HTTP ${respuesta.status}`);
  }

  return datos;
}
