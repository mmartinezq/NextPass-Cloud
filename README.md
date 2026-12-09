# NextPass Cloud

## Arquitectura escalable para la gestion de eventos

Proyecto final del curso Servicios Cloud de la Universidad Tecnologica del Peru (UTP), carrera de Ingenieria de Sistemas.

## Descripcion

NextPass Cloud es una plataforma web para la publicacion y gestion de eventos gratuitos con cupos limitados. Permite realizar inscripciones concurrentes, generar entradas digitales con codigo QR y validar el acceso de los participantes.

El proyecto implementa una arquitectura contenedorizada desplegada en Microsoft Azure, incorporando balanceo de carga, escalabilidad horizontal, monitoreo y mecanismos de tolerancia a fallos.

## Funcionalidades

- Registro e inicio de sesion.
- Gestion de usuarios y roles.
- Publicacion y administracion de eventos.
- Inscripciones con control de cupos.
- Generacion de entradas digitales con codigo QR.
- Cancelacion de inscripciones.
- Validacion de entradas mediante check-in.
- Panel de administracion.
- Registro de auditoria.

## Tecnologias utilizadas

| Componente | Tecnologia |
|---|---|
| Frontend | React y Vite |
| Backend | Node.js y Express |
| Base de datos | PostgreSQL |
| Autenticacion | JWT y bcrypt |
| Contenedores | Docker |
| Orquestacion | Docker Compose |
| Proxy inverso | Nginx |
| Balanceo de carga | Nginx |
| Infraestructura Cloud | Microsoft Azure |
| Monitoreo | Prometheus y Grafana |
| Metricas de infraestructura | cAdvisor y Node Exporter |
| Pruebas de carga | Grafana k6 |
| Seguridad HTTPS | Let's Encrypt y Certbot |

## Arquitectura

La infraestructura utiliza una maquina virtual Ubuntu en Microsoft Azure bajo el modelo IaaS.

Los servicios se ejecutan mediante Docker Compose, con dos replicas del backend, redes internas y volumenes persistentes.

Nginx distribuye las solicitudes entre las replicas del backend. PostgreSQL utiliza transacciones y bloqueos para mantener la integridad de las inscripciones concurrentes.

Prometheus recopila metricas de la aplicacion y de la infraestructura, mientras que Grafana permite visualizar su comportamiento.

## Estructura del repositorio

- backend/: Codigo fuente de la API REST.
- frontend/: Codigo fuente de la interfaz web.
- database/: Scripts SQL de inicializacion.
- nginx/: Configuraciones de proxy inverso y balanceo.
- monitoring/: Configuraciones de monitoreo.
- tests/k6/: Scripts de pruebas de carga.
- docker-compose.yml: Orquestacion de servicios.
- .env.example: Plantilla de variables de entorno.
- .gitignore: Exclusiones de archivos privados.

## Requisitos

- Docker Engine o Docker Desktop.
- Docker Compose.
- Git.
- Grafana k6 para las pruebas de carga.

## Instalacion y ejecucion

1. Clonar el repositorio.
2. Crear un archivo .env a partir de .env.example.
3. Configurar contrasenas y claves propias.
4. Revisar las configuraciones de dominio y URL del entorno.
5. Construir e iniciar los servicios:

    docker compose up -d --build

6. Verificar el estado de los contenedores:

    docker compose ps

El frontend utiliza el puerto local 8081.

La configuracion de produccion requiere un dominio, Nginx externo y certificados HTTPS propios.

## Escalabilidad horizontal

El numero de replicas del backend puede modificarse mediante Docker Compose:

    docker compose up -d --no-deps --scale backend=2 backend

La arquitectura permite distribuir las solicitudes entre las instancias disponibles.

## Pruebas del sistema

Se contemplan los siguientes escenarios:

1. Disponibilidad de los servicios.
2. Inscripciones concurrentes.
3. Rendimiento.
4. Saturacion.
5. Escalabilidad horizontal.
6. Tolerancia a fallos.
7. Respaldo y recuperacion de la base de datos.

Los scripts k6 se encuentran en tests/k6.

Las pruebas deben ejecutarse exclusivamente sobre entornos autorizados y controlados.

## Resultados destacados

- Control de cupos bajo 100 solicitudes concurrentes.
- 10 inscripciones confirmadas para un evento de 10 cupos.
- Ausencia de sobreasignacion de cupos en la prueba realizada.
- Pruebas de rendimiento con hasta 100 usuarios virtuales.
- Pruebas de saturacion con hasta 500 usuarios virtuales.
- Evaluacion de escalabilidad con una, dos y tres replicas.
- Monitoreo de recursos y servicios mediante Grafana.

## Seguridad

Por motivos de seguridad, este repositorio no incluye:

- Contrasenas reales.
- Claves privadas SSH.
- Secretos JWT.
- Tokens de autenticacion.
- Credenciales de Grafana.
- Respaldos con informacion de usuarios.
- Certificados privados.

Cada instalacion debe generar sus propias credenciales.

## Limitaciones

La infraestructura actual utiliza una unica maquina virtual. La redundancia de las replicas del backend proporciona tolerancia a fallos individuales de contenedores, pero no elimina el punto unico de fallo de la maquina virtual.

## Contexto academico

Universidad Tecnologica del Peru (UTP).

Carrera: Ingenieria de Sistemas.

Curso: Servicios Cloud.

Proyecto: NextPass Cloud.

Periodo academico: 2026.

Repositorio desarrollado con fines academicos.
