import { BrowserRouter, Routes, Route } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";

import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import EventDetail from "./pages/EventDetail";
import MyTickets from "./pages/MyTickets";
import OrganizerDashboard from "./pages/OrganizerDashboard";
import CreateEvent from "./pages/CreateEvent";
import EditEvent from "./pages/EditEvent";
import Checkin from "./pages/Checkin";
import CheckinHistory from "./pages/CheckinHistory";
import AdminDashboard from "./pages/AdminDashboard";

import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />

        <Routes>
          {/* RUTAS PÚBLICAS */}
          <Route path="/" element={<Home />} />

          <Route path="/login" element={<Login />} />

          <Route path="/registro" element={<Register />} />

          <Route path="/eventos/:id" element={<EventDetail />} />

          {/* RUTAS DE USUARIOS AUTENTICADOS */}
          <Route
            path="/mis-entradas"
            element={
              <ProtectedRoute>
                <MyTickets />
              </ProtectedRoute>
            }
          />

          {/* RUTAS DEL ORGANIZADOR */}
          <Route
            path="/organizador"
            element={
              <ProtectedRoute roles={["organizador", "admin"]}>
                <OrganizerDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/organizador/crear"
            element={
              <ProtectedRoute roles={["organizador", "admin"]}>
                <CreateEvent />
              </ProtectedRoute>
            }
          />

          <Route
            path="/organizador/editar/:id"
            element={
              <ProtectedRoute roles={["organizador", "admin"]}>
                <EditEvent />
              </ProtectedRoute>
            }
          />

          <Route
            path="/checkin"
            element={
              <ProtectedRoute roles={["organizador", "admin"]}>
                <Checkin />
              </ProtectedRoute>
            }
          />

          <Route
            path="/organizador/historial"
            element={
              <ProtectedRoute roles={["organizador", "admin"]}>
                <CheckinHistory />
              </ProtectedRoute>
            }
          />

          {/* RUTA EXCLUSIVA DEL ADMINISTRADOR */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* PÁGINA NO ENCONTRADA */}
          <Route
            path="*"
            element={
              <main className="page-container">
                <h1>404</h1>
                <p>Página no encontrada.</p>
              </main>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
