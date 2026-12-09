import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL =
    'http://localhost:8081';

export const options = {
    stages: [
        { duration: '1m', target: 100 },
        { duration: '1m', target: 100 },

        { duration: '1m', target: 200 },
        { duration: '1m', target: 200 },

        { duration: '1m', target: 300 },
        { duration: '1m', target: 300 },

        { duration: '1m', target: 400 },
        { duration: '1m', target: 400 },

        { duration: '1m', target: 500 },
        { duration: '1m', target: 500 },

        { duration: '1m', target: 0 },
    ],

    thresholds: {
        checks: ['rate>0.99'],

        http_req_failed: [
            'rate<0.01',
            {
                threshold: 'rate<0.10',
                abortOnFail: true,
                delayAbortEval: '30s',
            },
        ],

        http_req_duration: [
            'p(95)<500',
            'p(99)<1000',
        ],

        'http_req_duration{name:Categorias}': [
            'p(95)<500',
        ],

        'http_req_duration{name:Eventos}': [
            'p(95)<500',
        ],

        'http_req_duration{name:DetalleEvento}': [
            'p(95)<500',
        ],
    },
};

export default function () {

    const categorias = http.get(
        `${BASE_URL}/api/categorias`,
        {
            tags: { name: 'Categorias' },
            timeout: '10s',
        }
    );

    check(categorias, {
        'Categorias: HTTP 200':
            (r) => r.status === 200,
    });

    const eventos = http.get(
        `${BASE_URL}/api/eventos`,
        {
            tags: { name: 'Eventos' },
            timeout: '10s',
        }
    );

    check(eventos, {
        'Eventos: HTTP 200':
            (r) => r.status === 200,
    });

    const detalle = http.get(
        `${BASE_URL}/api/eventos/3`,
        {
            tags: { name: 'DetalleEvento' },
            timeout: '10s',
        }
    );

    check(detalle, {
        'Detalle evento: HTTP 200':
            (r) => r.status === 200,
    });

    sleep(1);
}