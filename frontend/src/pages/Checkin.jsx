import { useState } from "react";
import { Link } from "react-router-dom";
import QRScanner from "../components/QRScanner";
import {
  ArrowLeft,
  ScanLine,
  CheckCircle2,
  XCircle,
  Ticket,
  ShieldCheck,
} from "lucide-react";

import { apiFetch } from "../services/api";
import { useAuth } from "../context/AuthContext";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Checkin() {
  const { token } = useAuth();

  const [codigoQR, setCodigoQR] = useState("");
  const [validando, setValidando] = useState(false);
  const [resultado, setResultado] = useState(null);

  const validarQR = async (e) => {
    e.preventDefault();

    if (validando) return;

    setResultado(null);

    const codigo = codigoQR.trim();

    if (!UUID_REGEX.test(codigo)) {
      setResultado({
        tipo: "error",
        mensaje: "Ingresa un código UUID válido.",
      });
      return;
    }

    setValidando(true);

    try {
      const datos = await apiFetch("/checkins/validar", {
        method: "POST",
        token,
        body: JSON.stringify({
          codigo_qr: codigo,
        }),
      });

      setResultado({
        tipo: "exito",
        mensaje: datos.message,
        evento: datos.evento,
        entradaId: datos.entrada_id,
      });

      setCodigoQR("");
    } catch (error) {
      setResultado({
        tipo: "error",
        mensaje: error.message,
      });
    } finally {
      setValidando(false);
    }
  };

  const procesarQR = async (codigoEscaneado) => {
    if (validando) return;

    const codigo = codigoEscaneado.trim();

    setCodigoQR(codigo);
    setResultado(null);

    if (!UUID_REGEX.test(codigo)) {
      setResultado({
        tipo: "error",
        mensaje: "El QR escaneado no contiene un UUID válido.",
      });
      return;
    }

    setValidando(true);

    try {
      const datos = await apiFetch("/checkins/validar", {
        method: "POST",
        token,
        body: JSON.stringify({
          codigo_qr: codigo,
        }),
      });

      setResultado({
        tipo: "exito",
        mensaje: datos.message,
        evento: datos.evento,
        entradaId: datos.entrada_id,
      });
    } catch (error) {
      setResultado({
        tipo: "error",
        mensaje: error.message,
      });
    } finally {
      setValidando(false);
    }
  };

  return (
    <main className="page-container">
      <Link to="/organizador" className="detail-back">
        <ArrowLeft size={18} />
        Volver al panel
      </Link>

      <div className="checkin-heading">
        <div className="checkin-heading-icon">
          <ScanLine size={30} />
        </div>

        <div>
          <span className="section-eyebrow">CONTROL DE ACCESO</span>
          <h1>Validación de entradas QR</h1>
          <p>
            Verifica las entradas de los participantes antes de permitir su
            ingreso.
          </p>
        </div>
      </div>

      <div className="checkin-layout">
        <section className="checkin-panel">
          <div className="checkin-panel-title">
            <Ticket size={23} />
            <h2>Validar entrada</h2>
          </div>

          <p className="checkin-description">
            Introduce el código UUID que aparece en la entrada digital del
            participante.
          </p>

          <form onSubmit={validarQR}>
            <div className="form-field">
              <label htmlFor="codigo_qr">Código de la entrada</label>

              <input
                id="codigo_qr"
                type="text"
                value={codigoQR}
                onChange={(e) => {
                  setCodigoQR(e.target.value);
                  setResultado(null);
                }}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                autoComplete="off"
                spellCheck="false"
                required
              />
            </div>

            <button
              type="submit"
              className="btn-primary checkin-submit"
              disabled={validando}
            >
              <ScanLine size={19} />
              {validando ? "Validando entrada..." : "Validar entrada"}
            </button>
          </form>
          <div className="checkin-scanner-section">
            <h3>Escanear con cámara</h3>

            <QRScanner onScan={procesarQR} disabled={validando} />
          </div>
          {resultado && (
            <div
              className={
                resultado.tipo === "exito"
                  ? "checkin-result checkin-success"
                  : "checkin-result checkin-error"
              }
              role="status"
              aria-live="polite"
            >
              {resultado.tipo === "exito" ? (
                <CheckCircle2 size={35} />
              ) : (
                <XCircle size={35} />
              )}

              <h3>
                {resultado.tipo === "exito"
                  ? "Ingreso autorizado"
                  : "Ingreso no autorizado"}
              </h3>

              <p>{resultado.mensaje}</p>

              {resultado.evento && (
                <p>
                  <strong>Evento:</strong> {resultado.evento}
                </p>
              )}

              {resultado.entradaId && (
                <p>
                  <strong>Entrada:</strong> {resultado.entradaId}
                </p>
              )}
            </div>
          )}
        </section>

        <aside className="checkin-help">
          <ShieldCheck size={32} />

          <h2>Validación segura</h2>

          <p>NextPass comprueba automáticamente:</p>

          <ul>
            <li>Que el código QR exista.</li>
            <li>Que la entrada esté activa.</li>
            <li>Que la inscripción esté confirmada.</li>
            <li>Que el evento permita el ingreso.</li>
            <li>Que el organizador tenga permiso para validar la entrada.</li>
          </ul>

          <p className="checkin-help-note">
            Cada entrada solo puede utilizarse una vez.
          </p>
        </aside>
      </div>
    </main>
  );
}
