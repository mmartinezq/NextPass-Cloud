import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const BASE_URL =
    'http://localhost:8081';

const solicitudesExitosas = new Counter('solicitudes_exitosas');
const solicitudesFallidas = new Counter('solicitudes_fallidas');

export const options = {
    scenarios: {
        tolerancia_fallos: {
            executor: 'constant-vus',
            vus: 50,
            duration: '3m',
            gracefulStop: '10s',
        },
    },

    thresholds: {
        checks: ['rate>0.99'],
        http_req_failed: ['rate<0.01'],
        http_req_duration: [
            'p(95)<500',
            'p(99)<1000',
        ],
    },
};

export function setup() {
    console.log('PRUEBA DE TOLERANCIA A FALLOS');
    console.log('Usuarios virtuales: 50');
    console.log('Duracion: 3 minutos');
    console.log('Minuto 1: detener Backend 1');
    console.log('Minuto 2: recuperar Backend 1');
}

function consultar(ruta, nombre) {

    const respuesta = http.get(
        `${BASE_URL}${ruta}`,
        {
            tags: { name: nombre },
            timeout: '10s',
        }
    );

    const correcto = check(respuesta, {
        [`${nombre}: HTTP 200`]: (r) => r.status === 200,
    });

    if (correcto) {
        solicitudesExitosas.add(1);
        solicitudesFallidas.add(0);
    } else {
        solicitudesFallidas.add(1);
        solicitudesExitosas.add(0);
    }
}

export default function () {

    consultar('/api/categorias', 'Categorias');

    consultar('/api/eventos', 'Eventos');

    consultar('/api/eventos/3', 'DetalleEvento');

    sleep(1);
}