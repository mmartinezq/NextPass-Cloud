import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff } from "lucide-react";

export default function QRScanner({ onScan, disabled = false }) {
  const scannerRef = useRef(null);
  const onScanRef = useRef(onScan);
  const ocupadoRef = useRef(false);

  const [activo, setActivo] = useState(false);
  const [lecturaCompleta, setLecturaCompleta] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;

      if (scanner) {
        scanner
          .stop()
          .catch(() => {})
          .finally(() => scanner.clear().catch(() => {}));
      }
    };
  }, []);

  const iniciarCamara = async () => {
    if (iniciando || activo || disabled) return;

    setError("");
    setIniciando(true);
    ocupadoRef.current = false;
    setLecturaCompleta(false);
    try {
      const scanner = new Html5Qrcode("nextpass-qr-reader");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
        },
        (textoDecodificado) => {
          if (ocupadoRef.current) return;

          ocupadoRef.current = true;
          setLecturaCompleta(true);

          onScanRef.current(textoDecodificado);
        },
        () => {},
      );

      setActivo(true);
    } catch (err) {
      setError(
        "No se pudo iniciar la cámara. Revisa los permisos del navegador.",
      );
      scannerRef.current = null;
    } finally {
      setIniciando(false);
    }
  };

  const detenerCamara = async () => {
    const scanner = scannerRef.current;

    if (!scanner) return;

    try {
      await scanner.stop();
      await scanner.clear();
    } catch (err) {
      console.error("Error al detener la cámara:", err);
    } finally {
      scannerRef.current = null;
      setActivo(false);
      ocupadoRef.current = false;
      setLecturaCompleta(false);
    }
  };
  const escanearSiguiente = () => {
    if (disabled) return;

    ocupadoRef.current = false;
    setLecturaCompleta(false);
  };
  return (
    <div className="qr-scanner">
      <div id="nextpass-qr-reader" />

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      <div className="qr-scanner-actions">
        {!activo ? (
          <button
            type="button"
            className="btn-primary"
            onClick={iniciarCamara}
            disabled={iniciando || disabled}
          >
            <Camera size={18} />
            {iniciando ? "Iniciando..." : "Activar cámara"}
          </button>
        ) : (
          <button type="button" className="btn-outline" onClick={detenerCamara}>
            <CameraOff size={18} />
            Detener cámara
          </button>
        )}
      </div>
      {activo && lecturaCompleta && (
        <div className="qr-scan-completed">
          <p>
            Código QR detectado. Retira la entrada anterior antes de continuar.
          </p>

          <button
            type="button"
            className="btn-primary"
            onClick={escanearSiguiente}
            disabled={disabled}
          >
            Escanear siguiente entrada
          </button>
        </div>
      )}
      <p className="qr-scanner-note">
        Coloca el código QR del participante frente a la cámara.
      </p>
    </div>
  );
}
