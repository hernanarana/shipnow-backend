# ShipNow - Backend

API para una empresa de envíos. Permite manejar usuarios, crear envíos con su número de tracking, ir cambiándoles el estado, asignar entregas a repartidores y subir comprobantes. También tiene un módulo de mocks para generar datos de prueba.

Es la entrega final del curso de Backend.

## Tecnologías

- Node.js 22 + Express 5 (ES modules)
- MongoDB + Mongoose
- Winston para logs
- Swagger (swagger-ui-express)
- Multer para subir archivos
- Faker para los mocks
- Mocha, Chai y Supertest para los tests (con mongodb-memory-server)
- helmet, cors, compression, express-rate-limit, bcryptjs
- Docker y docker compose

## Arquitectura

Usé arquitectura por capas. Cada ruta pasa por Router → Controller → Service → Repository → Model:

- **routes**: solo definen la URL y qué controller la atiende.
- **controllers**: toman los datos del request, llaman al service y responden.
- **services**: toda la lógica de negocio y las validaciones.
- **repositories**: los únicos que hacen consultas a MongoDB (hay un `BaseRepository` con lo común y uno por cada entidad).
- **models**: los schemas de Mongoose.

```
src/
  app.js          config de express
  server.js       conexión a mongo y arranque
  config/         variables de entorno y conexión a la base
  constants/      roles, estados, tarifas, tipos de archivo, etc
  routes/ controllers/ services/ repositories/ models/
  middlewares/    errores, multer, logs de requests, endpoints internos
  mocks/          generadores de datos falsos
  docs/           especificación de swagger
  utils/          logger, errores personalizados y helpers
test/
uploads/
```

### Reglas del negocio

- Estados de un envío: `pending` → `in_transit` → `out_for_delivery` → `delivered`. Desde `pending` se puede cancelar (`cancelled`) y desde `in_transit` u `out_for_delivery` se puede devolver (`returned`). Si una entrega falla, el envío vuelve a `in_transit`. Cualquier otro cambio da 409.
- Un envío solo se puede editar si está en `pending`, y solo se puede borrar si está en `pending` o `cancelled`.
- Al crear el envío se genera el tracking (`SN-AAAAMMDD-XXXXXXXX`), el costo según el servicio y el peso, y la fecha estimada de entrega.
- Para programar una entrega el envío tiene que estar `in_transit` y el usuario asignado tiene que tener rol `courier`. Solo puede haber una entrega programada por envío.
- No se puede borrar un usuario que tiene envíos activos.

## Variables de entorno

Están todas en `src/config/env.js` y de ejemplo en `.env.example`. Hay que copiarlo a `.env`.

| Variable | Default | Para qué es |
|---|---|---|
| `NODE_ENV` | `development` | development / production / test |
| `PORT` | `8080` | puerto |
| `MONGO_URI` | `mongodb://localhost:27017/shipnow` | base de datos |
| `MONGO_URI_TEST` | vacío | base para tests (si está vacía usa mongo en memoria) |
| `LOG_LEVEL` | `debug` en dev, `info` en el resto | nivel mínimo de log |
| `LOG_DIR` | `logs` | carpeta de logs |
| `UPLOAD_DIR` | `uploads` | carpeta de archivos subidos |
| `MAX_FILE_SIZE_MB` | `5` | tamaño máximo por archivo |
| `MAX_FILES_PER_UPLOAD` | `5` | cantidad máxima de archivos por request |
| `JSON_BODY_LIMIT` | `100kb` | tamaño máximo del body |
| `PAGINATION_MAX_LIMIT` | `50` | máximo de resultados por página |
| `MOCKS_MAX_QTY` | `500` | máximo de mocks por pedido |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | `900000` / `300` | rate limit por IP |
| `CORS_ORIGIN` | `*` | orígenes permitidos |
| `BCRYPT_SALT_ROUNDS` | `10` | rondas de bcrypt |
| `ENABLE_SWAGGER` | `true` | activa `/api/docs` |
| `ENABLE_INTERNAL_ENDPOINTS` | `true` (en producción `false`) | activa `/api/mocks` y `/api/loggerTest` |
| `INTERNAL_API_KEY` | vacío | si se completa, esos endpoints piden el header `x-internal-key` |

## Instalación y ejecución local

Hace falta Node 20 o más y MongoDB (local o Atlas).

```bash
git clone https://github.com/hernanarana/shipnow-backend.git
cd shipnow-backend
npm install
cp .env.example .env
npm run dev
```

`npm run dev` levanta con nodemon y logs en consola. `npm start` levanta normal. Queda en http://localhost:8080.

Para cargar datos de prueba:

```bash
curl -X POST http://localhost:8080/api/mocks/generateData -H "Content-Type: application/json" -d '{"users": 10, "shipments": 30}'
```

Los usuarios que genera tienen la contraseña `coder123`.

## Tests

```bash
npm test
```

Los tests no usan la base de desarrollo: si hay `MONGO_URI_TEST` usan esa (el nombre tiene que tener "test" porque se borra al final), y si no, levantan un MongoDB en memoria (la primera vez se descarga, tarda un poco). Los archivos que se suben en los tests van a una carpeta temporal, así que `uploads/` no se ensucia.

Hay tests de:
- envíos: el flujo completo de crear, editar, despachar y rastrear un envío, cambios de estado válidos e inválidos, listado y borrado
- usuarios: CRUD, email repetido, paginación y errores
- entregas: programar, completar y fallar una entrega
- carga de archivos: archivo faltante, tipo no permitido, tamaño excedido, usuario inexistente
- mocks: que los datos generados sean válidos y las cantidades inválidas
- sistema: health check, swagger, loggerTest y errores generales

También hay un workflow de GitHub Actions (`.github/workflows/ci.yml`) que corre los tests y prueba el docker compose en cada push.

## Swagger

Con la API levantada: http://localhost:8080/api/docs (el JSON está en `/api/docs.json`).

Están documentados todos los endpoints, con los schemas de Envío (`Shipment`), Usuario (`User`), Entrega, archivo, Error y respuesta exitosa, y los errores que puede devolver cada uno.

## Docker

Con docker compose se levantan la API y MongoDB:

```bash
docker compose up --build
# o con la version vieja: docker-compose up --build
```

Mongo tiene un healthcheck y la API espera a que esté listo antes de arrancar (`depends_on` con `service_healthy`). La API queda en http://localhost:8080. Para bajarlo: `docker compose down` (con `-v` borra también los volúmenes).

Se pueden pasar variables al compose, por ejemplo:

```bash
API_PORT=3000 LOG_LEVEL=debug docker compose up --build
```

Las que acepta son `API_PORT`, `NODE_ENV`, `LOG_LEVEL`, `MAX_FILE_SIZE_MB`, `MAX_FILES_PER_UPLOAD`, `PAGINATION_MAX_LIMIT`, `MOCKS_MAX_QTY`, `CORS_ORIGIN`, `ENABLE_SWAGGER`, `ENABLE_INTERNAL_ENDPOINTS` e `INTERNAL_API_KEY`. La `MONGO_URI` ya apunta al contenedor de mongo.

Solo la imagen:

```bash
docker build -t shipnow-api .
docker run -d -p 8080:8080 -e MONGO_URI="mongodb://host.docker.internal:27017/shipnow" shipnow-api
```

El Dockerfile es multi-stage: primero instala las dependencias de producción y después arma la imagen final solo con `node_modules` y `src`. Corre con el usuario `node` y tiene un healthcheck contra `/api/health`.

En el compose dejé habilitados los endpoints internos para poder probarlos. En un deploy real habría que poner `ENABLE_INTERNAL_ENDPOINTS=false` o una `INTERNAL_API_KEY`.

## Logs

El logger está en `src/utils/logger.js`. Usa los niveles `fatal`, `error`, `warning`, `info`, `http` y `debug`.

- `logs/error.log`: solo errores
- `logs/combined.log`: todo desde `LOG_LEVEL`
- la consola se usa solo en desarrollo

Cada request queda logueado con el método, la URL, el status y cuánto tardó. La carpeta `logs/` está en el `.gitignore`, así que no se sube. En Docker los logs van a un volumen. Como en producción no salen por consola, para verlos: `docker compose exec api tail -f logs/combined.log`.

`GET /api/loggerTest` tira un log de cada nivel para probarlo.

## Uploads

Los archivos se guardan en `uploads/documents` (documentos de usuarios), `uploads/receipts` (comprobantes de envíos) y `uploads/proofs` (comprobantes de entrega). Se aceptan PDF, JPG, PNG y WEBP, de hasta 5 MB por defecto. En la base solo se guardan los datos del archivo (nombre, ruta, tipo, tamaño y fecha). Si la operación falla, el archivo se borra.

En el repo solo están las carpetas vacías con un `.gitkeep`; lo que se sube localmente queda ignorado.

## Endpoints

El detalle completo está en Swagger.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | estado de la API y de la base |
| GET | `/api/users` | listar usuarios (`page`, `limit`, `role`) |
| POST | `/api/users` | crear usuario |
| GET | `/api/users/:uid` | ver un usuario |
| PUT | `/api/users/:uid` | editar usuario |
| DELETE | `/api/users/:uid` | borrar usuario |
| POST | `/api/users/:uid/documents` | subir documentos (campo `documents`) |
| GET | `/api/shipments` | listar envíos (`page`, `limit`, `status`, `sender`) |
| POST | `/api/shipments` | crear envío |
| GET | `/api/shipments/:sid` | ver un envío |
| PUT | `/api/shipments/:sid` | editar envío |
| PATCH | `/api/shipments/:sid/status` | cambiar estado |
| DELETE | `/api/shipments/:sid` | borrar envío |
| POST | `/api/shipments/:sid/receipts` | subir comprobante (campo `receipt`) |
| GET | `/api/tracking/:trackingNumber` | seguimiento público |
| GET | `/api/deliveries` | listar entregas (`status`, `courier`) |
| POST | `/api/deliveries` | programar entrega |
| GET | `/api/deliveries/:did` | ver una entrega |
| PATCH | `/api/deliveries/:did/complete` | marcar como entregada |
| PATCH | `/api/deliveries/:did/fail` | marcar como fallida |
| POST | `/api/deliveries/:did/proofs` | subir comprobante de entrega (campo `proof`) |
| GET | `/api/mocks/users?qty=N` | usuarios de prueba (no se guardan) |
| GET | `/api/mocks/shipments?qty=N` | envíos de prueba (no se guardan) |
| POST | `/api/mocks/generateData` | genera y guarda `{ users, shipments }` |
| GET | `/api/loggerTest` | prueba de logs |

### Respuestas y errores

Las respuestas OK vienen como `{ "status": "success", "payload": ... }` (los listados traen además `pagination`).

Los errores pasan todos por un middleware global y vienen así:

```json
{
  "status": "error",
  "error": { "code": "INVALID_STATE", "message": "No se puede pasar un envío de \"pending\" a \"delivered\"" },
  "path": "/api/shipments/.../status",
  "timestamp": "2026-12-18T21:00:00.000Z"
}
```

Códigos que usa:
- `VALIDATION_ERROR` (400): datos inválidos, id mal formado o JSON roto
- `FILE_REQUIRED` (400): no se mandó el archivo
- `INVALID_MOCK_QUANTITY` (400): cantidad de mocks inválida
- `FORBIDDEN` (403): endpoint interno apagado o sin la clave
- `NOT_FOUND` / `ROUTE_NOT_FOUND` (404)
- `INVALID_STATE` (409): la operación no se puede hacer en el estado actual
- `CONFLICT` (409): email repetido
- `FILE_TOO_LARGE` / `PAYLOAD_TOO_LARGE` (413)
- `INVALID_FILE_TYPE` (415)
- `TOO_MANY_REQUESTS` (429)
- `INTERNAL_ERROR` (500): en producción no muestra el detalle

## Producción / performance

- Toda la configuración está centralizada en `env.js` y documentada en `.env.example`.
- Health check en `/api/health` (lo usan Docker y el compose).
- Los listados están paginados con un máximo, no traen campos pesados (historial, comprobantes) y usan `lean()`.
- Hay límites para el body, los archivos y la cantidad de mocks.
- Los endpoints internos se pueden apagar o proteger con clave.
- helmet, cors, compression y rate limit.
- Las contraseñas se guardan con bcrypt y nunca se devuelven.
- El servidor se cierra bien con SIGTERM/SIGINT.
