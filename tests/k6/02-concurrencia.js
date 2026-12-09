import http from 'k6/http';
import { check } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter } from 'k6/metrics';
import exec from 'k6/execution';

const BASE_URL =
  'http://localhost:8081';

const EVENTO_ID = Number(__ENV.EVENTO_ID);

const usuarios = new SharedArray('usuarios', function () {
  const datos = JSON.parse(open(__ENV.TOKENS_FILE));

  if (datos.eventoId !== EVENTO_ID ||
      datos.usuarios.length !== 100) {
    throw new Error('Archivo de usuarios incorrecto');
  }

  return datos.usuarios;
});

const exitosas = new Counter('inscripciones_exitosas');
const sinCupos = new Counter('rechazos_sin_cupos');
const inesperadas = new Counter('respuestas_inesperadas');

http.setResponseCallback(
  http.expectedStatuses(201, 409)
);

export const options = {
  scenarios: {
    concurrencia: {
      executor: 'per-vu-iterations',
      vus: 100,
      iterations: 1,
      maxDuration: '60s',
    },
  },

  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate==0'],
    http_req_duration: ['p(95)<2000'],
    http_reqs: ['count==100'],
    inscripciones_exitosas: ['count==10'],
    rechazos_sin_cupos: ['count==90'],
    respuestas_inesperadas: ['count==0'],
  },
};

export default function () {
  const usuario = usuarios[exec.vu.idInTest - 1];

  const headers = {
    Authorization: `Bearer ${usuario.token}`,
    'Content-Type': 'application/json',
  };

  const respuesta = http.post(
    `${BASE_URL}/api/inscripciones/eventos/${EVENTO_ID}`,
    JSON.stringify({}),
    {
      headers,
      tags: {
        name: 'Inscripcion concurrente',
      },
    }
  );

  let cuerpo = {};

  try {
    cuerpo = respuesta.json();
  } catch (error) {
    cuerpo = {};
  }

  const inscrito =
    respuesta.status === 201 &&
    cuerpo.inscripcion &&
    cuerpo.entrada &&
    String(cuerpo.inscripcion.usuario_id) ===
      String(usuario.id) &&
    String(cuerpo.inscripcion.evento_id) ===
      String(EVENTO_ID) &&
    cuerpo.inscripcion.estado === 'confirmada' &&
    cuerpo.entrada.estado === 'activa' &&
    Boolean(cuerpo.entrada.codigo_qr);

  const rechazado =
    respuesta.status === 409 &&
    cuerpo.message ===
      'Evento no disponible, finalizado o sin cupos';

  exitosas.add(inscrito ? 1 : 0);
  sinCupos.add(rechazado ? 1 : 0);
  inesperadas.add(inscrito || rechazado ? 0 : 1);

  check(respuesta, {
    'Respuesta de negocio correcta':
      () => Boolean(inscrito || rechazado),
  });
}