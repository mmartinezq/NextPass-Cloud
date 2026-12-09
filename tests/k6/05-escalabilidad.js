import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL =
    'http://localhost:8081';

const REPLICAS = __ENV.REPLICAS || '2';
const VUS = Number(__ENV.VUS || 200);
const DURACION = __ENV.DURACION || '60s';

export const options = {
    scenarios: {
        escalabilidad: {
            executor: 'constant-vus',
            vus: VUS,
            duration: DURACION,
            gracefulStop: '10s',
        },
    },

    tags: {
        prueba: 'escalabilidad',
        replicas: REPLICAS,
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
    console.log('PRUEBA DE ESCALABILIDAD');
    console.log('Replicas configuradas: ' + REPLICAS);
    console.log('Usuarios virtuales: ' + VUS);
    console.log('Duracion: ' + DURACION);
}

export default function () {

    const categorias = http.get(
        `${BASE_URL}/api/categorias`,
        { tags: { name: 'Categorias' } }
    );

    check(categorias, {
        'Categorias: HTTP 200': (r) => r.status === 200,
    });

    const eventos = http.get(
        `${BASE_URL}/api/eventos`,
        { tags: { name: 'Eventos' } }
    );

    check(eventos, {
        'Eventos: HTTP 200': (r) => r.status === 200,
    });

    const detalle = http.get(
        `${BASE_URL}/api/eventos/3`,
        { tags: { name: 'DetalleEvento' } }
    );

    check(detalle, {
        'Detalle evento: HTTP 200': (r) => r.status === 200,
    });

    sleep(1);
}