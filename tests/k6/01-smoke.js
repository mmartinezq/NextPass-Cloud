import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL =
    'http://localhost:8081';

export const options = {
    vus: 1,
    duration: '60s',

    thresholds: {
        http_req_failed: ['rate<0.01'],
        http_req_duration: ['p(95)<1000'],
        checks: ['rate==1'],
    },
};

export default function () {

    const categorias = http.get(
        `${BASE_URL}/api/categorias`
    );

    check(categorias, {
        'Categorias responde HTTP 200':
            (r) => r.status === 200,
    });

    const eventos = http.get(
        `${BASE_URL}/api/eventos`
    );

    check(eventos, {
        'Eventos responde HTTP 200':
            (r) => r.status === 200,
    });

    sleep(1);
}