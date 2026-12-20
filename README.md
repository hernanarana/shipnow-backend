# ShipNow API

API backend de **ShipNow**, una empresa de envíos. Permite gestionar clientes y repartidores, productos, **envíos** (los pedidos que se despachan) con sus entregas, cargar documentos y comprobantes, y que cualquiera **siga su envío con un código** (`PED-XXXXXXXX`).

Es el proyecto final del curso de Backend: junta todo lo trabajado en las pre-entregas (arquitectura por capas, mocks, manejo de errores, logs, Swagger, tests, carga de archivos, producción y Docker) en una sola API que se puede ejecutar, probar y entender desde el repositorio.

## Contenido

- [Tecnologías](#tecnologías)
- [Inicio rápido](#inicio-rápido)
- [Arquitectura](#arquitectura)
- [Envíos y seguimiento](#envíos-y-seguimiento)
- [Mocking](#mocking-apimocks)
- [Manejo de errores](#manejo-de-errores)
- [Logs](#logs-winston)
- [Carga de archivos](#carga-de-archivos-multer)
- [Producción y Docker](#producción-y-docker) (variables de entorno, health check, endpoints internos, Docker)
- [Swagger](#documentación-con-swagger)
- [Testing](#testing)
- [Endpoints principales](#endpoints-principales)

## Tecnologías

| | |
|---|---|
| Runtime | Node.js 22 (ES modules) |
| Framework | Express 5 |
| Base de datos | MongoDB con Mongoose |
| Logs | Winston |
| Documentación | Swagger (OpenAPI 3) con swagger-ui-express |
| Archivos | Multer |
| Tests | Mocha, Chai, Supertest y mongodb-memory-server |
| Datos de prueba | Faker |
| Producción | helmet, compression, cors |
| Contenedores | Docker y Docker Compose |

## Inicio rápido

### Con Docker (no hace falta instalar Node ni MongoDB)

```bash
docker compose up --build
```

Levanta MongoDB y la API en **http://localhost:8080**. La API espera a que la base esté lista (healthcheck). Después:

- Swagger: **http://localhost:8080/api/docs**
- Health check: http://localhost:8080/api/health
- Cargar datos de prueba: `curl -X POST http://localhost:8080/api/mocks/seed -H "Content-Type: application/json" -d '{"type":"all","qty":10}'`

Para bajarlo: `docker compose down` (con `-v` también borra los datos). Más detalle en [Docker](#docker).

### Local (sin Docker)

Hace falta Node 20 o más y una base MongoDB (local o Atlas).

```bash
npm install
cp .env.example .env      # completar MONGODB_URI, por ejemplo mongodb://localhost:27017/shipnow
npm run dev               # con nodemon (o npm start)
```

Todas las variables están explicadas en [Variables de entorno](#variables-de-entorno). Si falta alguna obligatoria (o tiene un valor inválido), la app no arranca y avisa cuál es:

```
2026-12-20 18:52:05 [fatal]   Configuración inválida, la app no arranca: Faltan variables de entorno obligatorias: MONGODB_URI. Copiá .env.example a .env y completalas.
```

### Tests

```bash
npm test
```

No necesitan ninguna base: usan una MongoDB en memoria que se crea y se borra sola. Ver [Testing](#testing).

## Arquitectura

Arquitectura por capas. Cada request recorre siempre el mismo camino:

```
request → router → controller → service → repository → model (Mongoose) → MongoDB
                                         ↘ errores → middleware global de errores → respuesta JSON
```

- **router**: solo conecta la URL con el controller (y Multer donde hay archivos).
- **controller**: lee `req`, llama al service y responde con el status code. No sabe nada de la base.
- **service**: reglas del negocio y validaciones. Tira errores personalizados (`ValidationError`, `InvalidStateError`, etc.).
- **repository**: el único lugar que usa Mongoose. Ningún router ni service consulta la base directamente.
- **model**: los schemas.

### Estructura de carpetas


```
src/
  config/        env.config.js (lee y valida el .env), logger.js (Winston), multer.js y db.js
  constants/     roles, estados de producto, pedido y entrega, prioridades
  routes/        solo conectan la URL con el controller
  controllers/   manejan req/res y el status code
  services/      lógica de negocio y validaciones
  repositories/  únicas que usan Mongoose
  models/        schemas
  docs/          documentación Swagger (separada de las rutas)
  mocks/         generadores de datos falsos (usa faker y las constantes)
  errors/        diccionario de errores y errores personalizados
  middlewares/   middleware global de errores y log de cada request
  utils/         validaciones comunes
tests/           tests funcionales (Mocha + Chai + Supertest)
```

## Por qué separé así Service y Repository

El **repository** solo sabe cómo buscar y guardar en MongoDB. Ahí puse lo que tiene que ver con la consulta: qué campos se devuelven en los listados, la paginación, que la password nunca salga (salvo que se pida) y los filtros por defecto, por ejemplo que no aparezcan los productos discontinuados ni los usuarios dados de baja.

El **service** decide las reglas del negocio: valida los datos, revisa que no se repita el email o el código de producto, hashea la password y calcula el estado del producto según el stock (si queda en 0 pasa a `out_of_stock`). También decide que el listado público muestre solo productos con stock.

Así, si mañana cambio de base de datos, solo toco los repositories, y las reglas del negocio quedan en un solo lugar sin mezclarse con Mongoose. El controller no sabe nada de la base: solo llama al service y responde.

## Envíos y seguimiento

Un **envío** es un pedido de un cliente (`/api/orders`): tiene productos, total, prioridad, dirección de entrega, estado y un **código de seguimiento** (`PED-` y 8 letras o números). Al crearlo se descuenta el stock y se crea su **entrega** (`/api/deliveries`), que es la parte del repartidor.

| | Ruta | Regla |
|---|---|---|
| Alta | `POST /api/orders` | el cliente tiene que tener rol `user`; tiene que haber stock |
| Consulta | `GET /api/orders`, `GET /api/orders/:oid` | listado paginado (con filtros por estado y prioridad) y detalle |
| Edición | `PUT /api/orders/:oid` | solo dirección y prioridad, y solo si está `pending` o `preparing` |
| Estado | `PATCH /api/orders/:oid/status` | `pending` → `preparing` → `in_transit` → `delivered` (o `cancelled` antes de salir); la entrega acompaña |
| Baja | `DELETE /api/orders/:oid` | solo `pending` o `cancelled`; si estaba pendiente devuelve el stock |
| Seguimiento | `GET /api/orders/tracking/:code` | público, por código |

Cada cambio de estado queda guardado en el **historial** del envío (`history`), y eso es lo que muestra el seguimiento:

```bash
curl http://localhost:8080/api/orders/tracking/PED-3F9A1C2B
```

```json
{
  "status": "success",
  "payload": {
    "code": "PED-3F9A1C2B",
    "status": "in_transit",
    "priority": "normal",
    "destinationCity": "Rosario",
    "history": [
      { "status": "pending", "at": "2026-12-18T14:02:11.000Z" },
      { "status": "preparing", "at": "2026-12-18T19:40:05.000Z" },
      { "status": "in_transit", "at": "2026-12-19T09:15:30.000Z" }
    ],
    "delivery": { "status": "in_progress", "courier": "Lucía", "scheduledDate": "2026-12-20T00:00:00.000Z", "deliveredAt": null },
    "createdAt": "2026-12-18T14:02:11.000Z",
    "updatedAt": "2026-12-19T09:15:30.000Z"
  }
}
```

El seguimiento no devuelve datos del cliente (ni nombre, ni email, ni dirección exacta, ni lo que compró) y del repartidor solo el nombre, porque cualquiera con el código lo puede consultar. El código no distingue mayúsculas.

## Mocking (`/api/mocks`)

La lógica está separada igual que el resto: el router solo conecta las rutas, el controller responde, el service arma los datos y decide qué insertar, los generadores (`src/mocks/generators.js`) crean cada objeto, y los repositories son los que guardan en Mongo. Todos los roles, estados y prioridades salen de `src/constants`, no hay valores escritos a mano.

### Datos que se pueden generar

- **Usuarios**: nombre, apellido, email y rol (`user` o `admin`).
- **Repartidores**: usuarios con rol `courier`.
- **Pedidos**: código, cliente (un usuario con rol `user`), productos, total calculado, estado (`pending`, `preparing`, `in_transit`, `delivered`, `cancelled`), prioridad (`low`, `normal`, `high`, `urgent`) y dirección de envío.
- **Entregas**: cada una está asociada a un pedido y su estado acompaña al del pedido (por ejemplo, pedido `delivered` → entrega `completed`). Si está `pending` todavía no tiene repartidor; en los demás casos tiene uno con rol `courier`.

### Endpoints que NO guardan nada

| Método | Ruta | Qué devuelve |
|---|---|---|
| GET | `/api/mocks/users?qty=5` | usuarios (con `&role=courier` o `&role=admin` se fuerza el rol) |
| GET | `/api/mocks/couriers?qty=5` | repartidores |
| GET | `/api/mocks/orders?qty=5` | pedidos |
| GET | `/api/mocks/dataset?qty=5` | un set completo y relacionado: clientes, repartidores, pedidos y sus entregas |

Ejemplo:

```bash
curl "http://localhost:8080/api/mocks/users?qty=2"
```

```json
[
  { "_id": "...", "first_name": "Ana", "last_name": "Pérez", "email": "ana.perez1234@test.com", "role": "user", "active": true },
  { "_id": "...", "first_name": "Luis", "last_name": "Gómez", "email": "luis.gomez5678@test.com", "role": "user", "active": true }
]
```

### Carga de datos de prueba en MongoDB

`POST /api/mocks/seed?type=...&qty=...` inserta los registros en la base (también se puede mandar `{ "type": "users", "qty": 10 }` en el body). `qty` va de 1 a 200 (por defecto 10).

| type | Qué inserta |
|---|---|
| `users` (por defecto) | usuarios |
| `couriers` | repartidores |
| `orders` | pedidos con su entrega, usando los usuarios y repartidores que ya están en la base |
| `all` | todo junto: clientes, repartidores, pedidos y entregas relacionados |

Orden recomendado si se carga por partes:

```bash
curl -X POST "http://localhost:8080/api/mocks/seed?type=users&qty=10"
# { "insertados": 10, "coleccion": "users" }

curl -X POST "http://localhost:8080/api/mocks/seed?type=couriers&qty=3"
# { "insertados": 3, "coleccion": "users (couriers)" }

curl -X POST "http://localhost:8080/api/mocks/seed?type=orders&qty=15"
# { "insertados": 15, "coleccion": "orders", "entregas": 15 }
```

O todo de una:

```bash
curl -X POST "http://localhost:8080/api/mocks/seed?type=all&qty=10"
```

Si se piden pedidos sin tener usuarios o repartidores cargados, devuelve un 400 avisando que primero hay que cargarlos. Los usuarios generados tienen la contraseña `coder123` (guardada hasheada).

Para ver lo que se cargó: `GET /api/users`, `GET /api/orders` (filtros `status` y `priority`), `GET /api/orders/:oid` y `GET /api/deliveries` (filtro `status`).

## Manejo de errores

Antes cada parte respondía los errores a su manera. Ahora:

1. **Los services detectan el problema** y lanzan un error del dominio, por ejemplo `UserNotFoundError`, `InvalidStateError` o `InvalidMockQuantityError` (están en `src/errors/customErrors.js`).
2. Cada error usa un código del **diccionario** (`src/errors/errorDictionary.js`), que define su status HTTP y su mensaje por defecto.
3. **El middleware global** (`src/middlewares/errorHandler.js`) es el único que responde al cliente. Además de los errores propios, convierte los de Mongoose (validación, id mal formado, duplicados, sin conexión) y los de Express (JSON roto, body muy grande) al mismo formato. Los controllers y las rutas no arman ninguna respuesta de error.

### Estructura de la respuesta de error

Todos los errores responden igual:

```json
{
  "status": "error",
  "error": {
    "code": "INVALID_MOCK_QUANTITY",
    "message": "qty no puede ser negativo",
    "details": { "value": "-5", "min": 1, "max": 200 }
  },
  "method": "GET",
  "path": "/api/mocks/users?qty=-5",
  "timestamp": "2026-12-19T00:47:20.396Z"
}
```

- `code`: identifica el error (sirve para manejarlo desde el front).
- `message`: explicación para una persona.
- `details`: solo aparece cuando hay info extra (qué campos fallaron, qué valores se aceptan, etc.).

### Códigos

| Código | Status | Cuándo |
|---|---|---|
| `VALIDATION_ERROR` | 400 | datos inválidos en el body o en los filtros |
| `INVALID_ID` | 400 | id con formato incorrecto |
| `INVALID_PAGINATION` | 400 | `page` o `limit` inválidos |
| `INVALID_JSON` | 400 | body que no es JSON |
| `INVALID_MOCK_QUANTITY` | 400 | `qty` negativo, 0, decimal, no numérico o mayor a 200 |
| `INVALID_MOCK_TYPE` | 400 | `type` de seed que no existe |
| `MOCK_MISSING_DEPENDENCIES` | 400 | pedir pedidos sin usuarios o repartidores cargados |
| `ROUTE_NOT_FOUND` | 404 | ruta inexistente |
| `USER_NOT_FOUND` / `PRODUCT_NOT_FOUND` / `ORDER_NOT_FOUND` | 404 | el recurso no existe |
| `DUPLICATE_EMAIL` / `DUPLICATE_PRODUCT_CODE` / `DUPLICATE_KEY` | 409 | dato repetido |
| `INVALID_STATE` | 409 | cambio de estado no permitido (ej. un pedido entregado no puede volver a pending) |
| `PAYLOAD_TOO_LARGE` | 413 | body demasiado grande |
| `MOCK_INSERT_FAILED` | 500 | falló la carga de mocks en MongoDB |
| `DATABASE_UNAVAILABLE` | 503 | no hay conexión con la base |
| `INTERNAL_ERROR` | 500 | error no esperado (en producción no muestra el detalle) |

### Cómo probar los casos inválidos

Con la API levantada:

```bash
# ruta inexistente -> 404 ROUTE_NOT_FOUND
curl -i http://localhost:8080/api/nada

# id mal formado -> 400 INVALID_ID
curl -i http://localhost:8080/api/users/123

# usuario que no existe -> 404 USER_NOT_FOUND
curl -i http://localhost:8080/api/users/665f1c2b9a1e4b0012ab34cd

# datos inválidos -> 400 VALIDATION_ERROR (con el detalle de cada campo)
curl -i -X POST http://localhost:8080/api/users -H "Content-Type: application/json" -d '{"email":"x"}'

# email repetido -> 409 DUPLICATE_EMAIL (crear dos veces el mismo usuario)

# cambio de estado no permitido -> 409 INVALID_STATE
# (tomar un pedido "delivered" de GET /api/orders?status=delivered)
curl -i -X PATCH http://localhost:8080/api/orders/<id>/status -H "Content-Type: application/json" -d '{"status":"pending"}'
```

Módulo de mocks:

```bash
curl -i "http://localhost:8080/api/mocks/users?qty=-5"     # negativo        -> INVALID_MOCK_QUANTITY
curl -i "http://localhost:8080/api/mocks/users?qty=0"      # cero            -> INVALID_MOCK_QUANTITY
curl -i "http://localhost:8080/api/mocks/users?qty=abc"    # no numérico     -> INVALID_MOCK_QUANTITY
curl -i "http://localhost:8080/api/mocks/users?qty=2.5"    # decimal         -> INVALID_MOCK_QUANTITY
curl -i "http://localhost:8080/api/mocks/users?qty=9999"   # mayor al máximo -> INVALID_MOCK_QUANTITY
curl -i "http://localhost:8080/api/mocks/users?role=jefe"  # rol inexistente -> VALIDATION_ERROR
curl -i -X POST "http://localhost:8080/api/mocks/seed?type=gatos"            # tipo inexistente  -> INVALID_MOCK_TYPE
curl -i -X POST "http://localhost:8080/api/mocks/seed?type=orders&qty=5"     # con la base vacía -> MOCK_MISSING_DEPENDENCIES
```

Para probar una **falla durante la carga en MongoDB**: levantar la API, apagar Mongo y llamar a `POST /api/mocks/seed?qty=5`. En vez de colgarse o tirar un error genérico, responde `500 MOCK_INSERT_FAILED` indicando qué colección falló.

## Logs (Winston)

Los `console.log` sueltos se reemplazaron por un logger centralizado con **Winston**, configurado en un solo lugar (`src/config/logger.js`). Desde cualquier archivo se usa igual:

```js
import { logger } from '../config/logger.js';
logger.info('Pedido creado');
```

### Niveles

De más grave a menos grave:

| Nivel | Para qué lo uso |
|---|---|
| `fatal` | la app no puede seguir: configuración inválida, no conecta a MongoDB al arrancar, excepción no capturada |
| `error` | errores inesperados del servidor (500), falla al cargar mocks, base caída |
| `warning` | errores esperados del negocio (datos inválidos, no encontrado, estado inválido, ruta inexistente, cantidad de mocks inválida), pedido sin repartidor, producto sin stock |
| `info` | servidor iniciado, conexión a MongoDB, usuarios/productos/pedidos creados, cambios de estado, carga de mocks |
| `http` | cada request: método, ruta, status y cuánto tardó |
| `debug` | detalle para desarrollo (por ejemplo, mocks generados sin guardar) |

El formato es siempre `fecha hora [nivel] mensaje`:

```
2026-12-19 18:52:05 [info]    Servidor ShipNow escuchando en el puerto 8080 [development]
2026-12-19 18:52:05 [info]    Conexión a MongoDB establecida (base: shipnow)
2026-12-19 18:53:10 [info]    Pedido PED-3F9A1C2B creado para ana@mail.com (total $4500, prioridad normal)
2026-12-19 18:53:10 [warning] Pedido PED-3F9A1C2B sin repartidor asignado
2026-12-19 18:54:02 [warning] ORDER_NOT_FOUND en GET /api/orders/665f...: No existe un pedido con id 665f...
```

### Integración con el manejo de errores

El middleware global de errores (`src/middlewares/errorHandler.js`) sigue respondiendo igual al cliente, pero ahora además registra cada error: los esperados como `warning` y los inesperados como `error` con el stack. Las fallas al arrancar (configuración o MongoDB) se registran como `fatal`.

### Según el entorno

| | development | production |
|---|---|---|
| Nivel mínimo | `debug` (se ve todo) | `info` (no se registran `http` ni `debug`) |
| Consola | sí, con colores | no (todo queda en los archivos) |
| Archivos | `combined.log` y `error.log` | `combined.log` y `error.log` |

En los tests (`NODE_ENV=test`) no se escribe nada, ni en consola ni en archivos.

Única excepción: si la app no puede arrancar (configuración inválida o MongoDB caído), además del `fatal` en los archivos se muestra el motivo por la salida de error, para que se vea por qué no levantó (por ejemplo con `docker logs`).

Se puede cambiar con `LOG_LEVEL` en el `.env`.

### Archivos y rotación

Se guardan en la carpeta `logs/` (o la que diga `LOG_DIR`):

- `logs/error.log`: **solo `error` y `fatal`**. Cuando llega a 5 MB rota y se guardan los últimos 5 archivos.
- `logs/combined.log`: **toda la actividad** desde el nivel activo. Cuando llega a 10 MB rota y se guardan los últimos 5 archivos.

### Qué se ignora en Git

En el `.gitignore` están `logs/*` y `*.log`: los archivos que genera la app no se suben. Solo se versiona `logs/.gitkeep` para que la carpeta exista.

### Probar el logger

```bash
curl http://localhost:8080/api/loggerTest
```

Es un endpoint interno (no es parte del negocio) que tira un log de cada nivel. Después se puede ver:

- en la consola, los 6 niveles (en development);
- en `logs/error.log`, solo las líneas `error` y `fatal`;
- en `logs/combined.log`, todas.

Para ver los otros logs en acción: crear un pedido, llamar a `/api/mocks/users?qty=-1`, pedir una ruta que no existe, o arrancar sin `MONGODB_URI`.

## Carga de archivos (Multer)

Se pueden subir **documentos de usuarios** y **comprobantes de entrega**. Cada archivo queda guardado en una carpeta del servidor y asociado a su entidad: en MongoDB se guardan solo sus datos, no el archivo.

### Configuración

Toda la configuración de Multer está en `src/config/multer.js` (los routers solo usan `uploadSingleFile`):

- **Dónde:** el archivo entra primero a `uploads/tmp/`. Cuando el service valida todo (que la entidad exista, el tipo de documento, etc.), lo mueve a su carpeta final. Si algo falla, lo borra, así no quedan archivos sueltos.
- **Nombre:** se genera uno nuevo (`fecha-aleatorio.ext`); nunca se usa el nombre que manda el cliente.
- **Tipos aceptados:** PDF, JPG y PNG. Se valida el mimetype y que la extensión coincida.
- **Tamaño máximo:** 5 MB por defecto (`UPLOAD_MAX_MB`).
- **Un solo archivo** por request, en el campo `file`.

### Carpetas

```
uploads/
  user-documents/      DNI y comprobantes de domicilio
  licenses/            licencias de conducir de repartidores
  delivery-receipts/   comprobantes de entrega
  tmp/                 temporal mientras se valida
```

La carpeta `uploads/` está en el `.gitignore`: los archivos subidos no van al repositorio. Se crea sola la primera vez que se sube algo. Con `UPLOAD_DIR` se puede cambiar de lugar.

### Endpoints

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/users/:uid/documents` | sube un documento del usuario (campos `file` y `documentType`) |
| GET | `/api/users/:uid/documents` | lista los documentos del usuario |
| POST | `/api/deliveries/:did/receipts` | sube un comprobante de entrega (campo `file`) |
| GET | `/api/deliveries/:did` | ve la entrega con sus comprobantes |

`documentType` puede ser `identification`, `address_proof` o `driver_license` (este último solo para repartidores). Los comprobantes se pueden subir cuando la entrega está `in_progress` o `completed`.

Ejemplo con curl:

```bash
curl -X POST http://localhost:8080/api/users/<id>/documents \
  -F "documentType=identification" \
  -F "file=@./dni.pdf"
```

Respuesta (el usuario actualizado):

```json
{
  "status": "success",
  "payload": {
    "_id": "...",
    "email": "ana@mail.com",
    "documents": [
      {
        "originalName": "dni.pdf",
        "fileName": "1766242697000-a1b2c3d4e5f6.pdf",
        "path": "uploads/user-documents/1766242697000-a1b2c3d4e5f6.pdf",
        "mimeType": "application/pdf",
        "size": 52344,
        "documentType": "identification",
        "uploadedAt": "2026-12-20T15:18:17.000Z"
      }
    ]
  }
}
```

### Errores

Responden con el mismo formato que el resto de la API:

| Código | Status | Cuándo |
|---|---|---|
| `FILE_REQUIRED` | 400 | no se mandó el archivo |
| `UNEXPECTED_FILE_FIELD` | 400 | el archivo vino en otro campo que no es `file` |
| `INVALID_DOCUMENT_TYPE` | 400 | falta `documentType` o no es uno de los permitidos |
| `INVALID_FILE_TYPE` | 415 | tipo de archivo no permitido |
| `FILE_TOO_LARGE` | 413 | supera el tamaño máximo |
| `USER_NOT_FOUND` / `DELIVERY_NOT_FOUND` | 404 | la entidad no existe |
| `INVALID_STATE` | 409 | comprobante para una entrega que todavía no salió |
| `FILE_SAVE_FAILED` | 500 | no se pudo guardar el archivo en el servidor |

### Logs

Se registran: carga exitosa de un documento (`info`), comprobante asociado a una entrega (`info`), intento de subir un tipo no permitido (`warning`), errores de validación (`warning`) y fallas al guardar (`error`).

En Swagger (`/api/docs`) los endpoints están documentados como `multipart/form-data`, y se pueden probar desde ahí eligiendo el archivo.

## Producción y Docker

### Variables de entorno

Hay un archivo de ejemplo por entorno. Los valores reales nunca van en el código ni en el repo.

| Entorno | Archivo | Se sube al repo |
|---|---|---|
| desarrollo | `.env` (copiar de `.env.example`) | no |
| testing | `.env.test` | sí (no tiene datos reales) |
| producción | `.env.production` (copiar de `.env.production.example`) o las variables del servidor | no |

| Variable | Obligatoria | Default | Para qué |
|---|---|---|---|
| `PORT` | sí | - | puerto de la API |
| `MONGODB_URI` | sí | - | conexión a MongoDB |
| `NODE_ENV` | sí | - | `development`, `production` o `test` |
| `LOG_LEVEL` | no | `debug` en dev, `info` en prod | nivel mínimo de log |
| `LOG_DIR` | no | `logs` | carpeta de logs |
| `UPLOAD_DIR` | no | `uploads` | carpeta de archivos subidos |
| `UPLOAD_MAX_MB` | no | `5` | tamaño máximo por archivo |
| `PUBLIC_URL` | no | `http://localhost:PORT` | URL pública de la API (servicio externo que se muestra en Swagger) |
| `CORS_ORIGIN` | no | `*` | orígenes permitidos, separados por coma |
| `ENABLE_INTERNAL_ENDPOINTS` | no | `true` en dev, `false` en prod | mocks y loggerTest |
| `ENABLE_SWAGGER` | no | `true` | documentación en `/api/docs` |

Esta versión no tiene autenticación, así que no usa secreto de JWT.

**La app valida las variables al arrancar:** si falta `PORT`, `MONGODB_URI` o `NODE_ENV`, o alguna tiene un valor inválido (por ejemplo `LOG_LEVEL=mucho` o `PUBLIC_URL=algo`), no arranca y registra un `fatal` con el detalle:

```
2026-12-20 12:30:00 [fatal]   Configuración inválida, la app no arranca: Faltan variables de entorno obligatorias: MONGODB_URI. ...
```

### Health check

`GET /api/health` responde el estado de la API, sin datos sensibles (ni URIs, ni versiones, ni variables):

```json
{ "status": "ok", "environment": "production", "uptimeSeconds": 3600, "timestamp": "2026-12-20T15:00:00.000Z", "database": "connected" }
```

Devuelve **200** si todo funciona y **503** con `"status": "degraded"` si la base no está conectada. Docker lo usa para saber si el contenedor está sano.

### Criterio con los endpoints internos

| Endpoint | Desarrollo | Producción | Por qué |
|---|---|---|---|
| `/api/mocks/*` | prendido | **apagado** | inserta datos falsos en la base; en producción sería peligroso |
| `/api/loggerTest` | prendido | **apagado** | escribe errores falsos en los logs reales |
| `/api/docs` (Swagger) | prendido | **prendido** | no expone datos ni modifica nada, y sirve para que quien use la API sepa cómo hacerlo |

Cuando están apagados, las rutas directamente no se montan: responden `404 ROUTE_NOT_FOUND` como cualquier ruta inexistente y desaparecen de Swagger. Se controla con `ENABLE_INTERNAL_ENDPOINTS` y `ENABLE_SWAGGER`, por si hiciera falta prenderlos un momento o apagar Swagger.

### Performance

- **Listados con límite:** usuarios, productos, pedidos y entregas están paginados (`page`, `limit`) y nunca devuelven más de 50 por página, aunque se pida más. Tienen filtros (rol, estado, prioridad, categoría) y usan `lean()`.
- **Respuestas livianas:** los listados no traen campos pesados (documentos, comprobantes, items); se ven en el detalle. Las respuestas se comprimen con gzip (`compression`).
- **Body acotado:** máximo 100 KB de JSON.
- **Archivos acotados:** 5 MB por archivo, solo PDF/JPG/PNG, un archivo por request, como máximo 10 documentos por usuario y 5 comprobantes por entrega. `uploads/` no se sube al repo.
- **Mocks limitados:** hasta 200 registros por pedido.
- **Logs medidos:** en producción no se registran `http` ni `debug`, y los archivos rotan (por día y por tamaño).
- **Sin bloquear el event loop:** lectura y escritura de archivos y hash de contraseñas asincrónicos. Lo único sincrónico es la preparación inicial al arrancar (crear la carpeta de logs).
- **Índices** en los campos por los que se filtra (rol, estado del pedido, cliente, repartidor).
- **Seguridad básica:** `helmet` (headers), CORS configurable y sin el header `x-powered-by`.

### Correr la API localmente (sin Docker)

```bash
npm install
cp .env.example .env   # completar MONGODB_URI
npm run dev
```

### Correr los tests

```bash
npm test
```

(ver la sección [Testing](#testing))

### Swagger

`http://localhost:8080/api/docs`

### Docker

El `Dockerfile` es **multi-stage**:

1. `deps`: parte de `node:22-alpine` e instala solo las dependencias de producción (`npm ci --omit=dev`).
2. `runtime`: imagen final limpia que copia de la etapa anterior únicamente `node_modules`, más `package.json` y `src/`. No lleva tests, ni `.env`, ni la caché de npm, ni las herramientas de la instalación.

La imagen final corre con el usuario `node` (no root), usa `NODE_ENV=production`, expone el puerto **8080** y tiene un `HEALTHCHECK` que consulta `/api/health`.

**Construir la imagen:**

```bash
docker build -t shipnow-api .
```

**Ejecutar el contenedor** pasando las variables desde un archivo:

```bash
cp .env.production.example .env.production   # completar MONGODB_URI (por ejemplo, Atlas)
docker run -d --name shipnow -p 8080:8080 --env-file .env.production shipnow-api
```

Si MongoDB corre en la misma compu (fuera de Docker), en `MONGODB_URI` usar `host.docker.internal` en lugar de `localhost`.

**O todo junto con docker compose** (API + MongoDB, sin instalar nada más):

```bash
docker compose up --build
```

El compose levanta un MongoDB con healthcheck y la API espera a que esté listo. Deja prendidos los mocks para poder cargar datos de prueba; para apagarlos: `ENABLE_INTERNAL_ENDPOINTS=false docker compose up --build`.

**Probar que funciona:**

```bash
curl http://localhost:8080/api/health
# Swagger: http://localhost:8080/api/docs
curl -X POST http://localhost:8080/api/mocks/seed -H "Content-Type: application/json" -d '{"type":"all","qty":10}'
curl "http://localhost:8080/api/orders?limit=5"
```

Para ver los logs: `docker exec shipnow tail -n 50 logs/combined.log` (o `docker compose exec api tail -n 50 logs/combined.log`). `docker logs` solo muestra algo si la app no pudo arrancar.

**Scripts de npm** para no acordarse los comandos: `npm run docker:build`, `npm run docker:up` y `npm run docker:down`.

### Logs y uploads en Docker

- Los logs se escriben en `/app/logs` (`combined.log` y `error.log`). En producción no salen por consola, así que se leen del volumen: `docker compose exec api tail -f logs/combined.log`. En el compose están en un volumen (`api-logs`) para que no se pierdan al recrear el contenedor.
- Los archivos subidos van a `/app/uploads`, también en un volumen (`api-uploads`). Para un deploy real conviene un almacenamiento externo (por ejemplo S3); por eso hay límites de cantidad y tamaño.

### Qué no se sube al repo

`node_modules/`, `.env`, `.env.production`, `logs/` (salvo `.gitkeep`), `uploads/`, `.tmp-test-uploads/` y `*.log` están en el `.gitignore`. Además el `.dockerignore` deja fuera de la imagen `node_modules`, los `.env`, `.git`, logs, uploads, coverage, temporales y los tests.

## Documentación con Swagger

Con el servidor levantado (`npm run dev`), la documentación está en:

- **http://localhost:8080/api/docs**: Swagger UI, para leer y probar cada endpoint desde el navegador ("Try it out").
- **http://localhost:8080/api/docs.json**: la especificación OpenAPI en JSON (sirve para importarla en Postman, por ejemplo).

Si se cambia `PORT` en el `.env`, cambia también el puerto de estas URLs.

### Cómo está organizada

La configuración de Swagger está separada de las rutas, en `src/docs/`:

```
src/docs/
  swagger.js       info general, servidor, tags y montaje en /api/docs
  components.js    schemas reutilizables y helpers para respuestas
  paths/           un archivo por módulo: users, products, orders (envíos), deliveries, health, mocks, logger
```

En `app.js` solo se llama a `setupSwagger(app)`. Los valores permitidos (roles, estados, prioridades, códigos de error) salen de las mismas constantes y del mismo diccionario de errores que usa la API, así la documentación no queda desactualizada.

### Qué está documentado

| Tag | Endpoints |
|---|---|
| **Users** | listar, crear, ver, editar y dar de baja usuarios; subir y listar documentos |
| **Products** | listar, crear, ver, editar y borrar productos |
| **Envíos** | CRUD de envíos (listar, crear, ver, editar, borrar), cambio de estado y **seguimiento por código** |
| **Deliveries** | listar y ver entregas; subir comprobantes |
| **Health** | health check (200 y 503) |
| **Mocks** | usuarios, repartidores, envíos y dataset simulados; carga de datos de prueba (`/seed`) |
| **Logger** | `/api/loggerTest`, aclarado como herramienta interna de validación, no como funcionalidad del negocio |

Cada endpoint tiene método, ruta, descripción, parámetros, body (si lleva), la respuesta exitosa y cada error que puede devolver, con un ejemplo por código. Los endpoints con archivos (documentos y comprobantes) están documentados como `multipart/form-data`, así se pueden probar desde Swagger.

Schemas principales: **`Envio`** (con su historial), **`Tracking`**, **`User`**, **`Error`** (formato de todos los errores) y **`SuccessResponse`** / `PaginatedResponse` (respuestas exitosas). Además `Product`, `Delivery`, `FileMetadata`, `Health`, los de entrada (`EnvioInput`, `EnvioUpdate`, `UserInput`, etc.) y los de mocks y logger.

En producción, Mocks y Logger desaparecen de la documentación porque esas rutas no se montan.

### Aclaraciones para probar

- La API no tiene autenticación por ahora, así que no hay que mandar ningún token.
- Para tener datos con los que probar: en **Mocks**, ejecutar `POST /api/mocks/seed` con `{ "type": "all", "qty": 10 }`. Después, en **Users** y **Products** se pueden copiar ids para crear envíos, y en **Envíos** copiar un `code` para probar el seguimiento.
- Para crear un pedido hace falta un usuario con rol `user` y productos con stock.
- `POST /api/mocks/seed` acepta `type` y `qty` en el body o como query.
- Cualquier ruta que no exista responde `404 ROUTE_NOT_FOUND`.

## Testing

### Herramientas

- **Mocha**: organiza y ejecuta los tests.
- **Chai**: las validaciones (`expect`).
- **Supertest**: hace las peticiones HTTP directamente contra la app de Express, sin levantar el servidor ni abrir un puerto. Por eso la app (`src/app.js`) está separada del arranque (`src/server.js`).
- **mongodb-memory-server**: levanta un MongoDB en memoria para los tests si no se configura otra base.

### Cómo ejecutarlos

```bash
npm install
npm test
```

No hace falta levantar el servidor ni tener Mongo instalado. La primera vez tarda un poco más porque descarga MongoDB para la base en memoria.

### Entorno y base de datos de testing

`npm test` corre con `NODE_ENV=test` y lee las variables de **`.env.test`**, no las de `.env`, así que nunca toca la base de desarrollo.

| Variable (`.env.test`) | Valor | Para qué |
|---|---|---|
| `NODE_ENV` | `test` | activa el modo test (lo pone el script) |
| `PORT` | `8081` | solo se usa para la URL de Swagger |
| `UPLOAD_DIR` | `.tmp-test-uploads` | los archivos que suben los tests van a una carpeta aparte que se borra al terminar |
| `UPLOAD_MAX_MB` | `1` | tamaño máximo en los tests (para probar el error de archivo grande sin subir 5 MB) |
| `MONGODB_URI` | vacío | si está vacía se usa un **MongoDB en memoria**; si se completa (ej. `mongodb://localhost:27017/shipnow_test`), el nombre de la base tiene que tener `test`, porque se borra al terminar |

En modo test el logger no escribe nada (ni consola ni archivos), para que la salida de Mocha quede limpia.

### Datos de prueba y limpieza

- Los datos se crean dentro de cada test con helpers (`tests/helpers.js`): por ejemplo, para probar un pedido primero se crea un usuario y un producto válidos. También se usan los mocks. Nunca se usan datos cargados a mano.
- **Antes de cada test** se vacían todas las colecciones (`beforeEach(clearDatabase)`), así ningún test depende de otro ni del orden en que corren.
- Al terminar toda la suite se borra la base de prueba (`afterAll` en `tests/setup.js`).
- La suite se puede correr varias veces seguidas sin borrar nada a mano.

### Qué está cubierto

Los tests están en `tests/`, uno por módulo:

| Archivo | Cubre |
|---|---|
| `users.test.js` | listar (con filtros y paginación), crear, ver, editar y dar de baja usuarios |
| `products.test.js` | listar, crear, ver, editar y borrar productos |
| `shipments.test.js` | **flujo principal de un envío** (alta → edición → estados hasta entregado → seguimiento con todo el recorrido), edición y borrado (con sus reglas de estado y devolución de stock), seguimiento por código (sin datos del cliente, código inválido o inexistente) y el historial de los envíos generados con mocks |
| `orders.test.js` | crear pedidos (total, stock, entrega pendiente), listar, ver por id y cambiar estados (ciclo completo y cambios no permitidos) |
| `deliveries.test.js` | listar entregas con su pedido y repartidor, filtros |
| `mocks.test.js` | todos los endpoints de mocks, relaciones entre los datos generados y carga en la base |
| `uploads.test.js` | carga de documentos y comprobantes: éxito, falta el archivo, tipo de documento inválido, tipo de archivo no permitido, archivo grande, campo equivocado, entidad inexistente, estado inválido, y que no queden archivos sueltos |
| `production.test.js` | health check (y que no exponga datos sensibles), endpoints internos apagados en producción, Swagger apagado, compresión y headers, límite de listados, límite de archivos por usuario, y que la app no arranque sin `MONGODB_URI` |
| `system.test.js` | endpoint del logger, Swagger (UI, especificación y que cada ruta documentada exista), ruta inexistente y errores con MongoDB caído |

Cada test valida el status HTTP **y** la estructura del body. En los errores se valida el formato del módulo de errores: `status: "error"`, `error.code`, `error.message`, `method`, `path` y `timestamp`.

Casos de error cubiertos: datos incompletos (`VALIDATION_ERROR`), id mal formado (`INVALID_ID`), recurso inexistente (`USER_NOT_FOUND`, `PRODUCT_NOT_FOUND`, `ORDER_NOT_FOUND`), duplicados (`DUPLICATE_EMAIL`, `DUPLICATE_PRODUCT_CODE`), estado inválido y falta de stock (`INVALID_STATE`), cantidades de mocks inválidas (negativa, cero, decimal, no numérica, mayor al máximo), tipo de mock inexistente, mocks sin datos previos, ruta inexistente (`ROUTE_NOT_FOUND`), JSON mal formado, y base caída (`DATABASE_UNAVAILABLE`, `MOCK_INSERT_FAILED`).

**Coherencia con Swagger:** cada código de error documentado en `/api/docs` tiene al menos un test que lo comprueba (salvo `INTERNAL_ERROR`, que es para fallas inesperadas y no se puede provocar sin romper el código a propósito), y hay un test que recorre la especificación y verifica que cada ruta documentada exista.

## Endpoints principales

Todo está documentado (con ejemplos y errores) en **Swagger: `/api/docs`**. Resumen:

**Envíos**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/orders` | envíos (`?status=`, `?priority=`, `?page=`, `?limit=`) |
| POST | `/api/orders` | crear envío (descuenta stock y crea la entrega pendiente) |
| GET | `/api/orders/:oid` | un envío, con items e historial |
| PUT | `/api/orders/:oid` | editar dirección y/o prioridad (solo `pending` o `preparing`) |
| PATCH | `/api/orders/:oid/status` | cambiar el estado (`{ "status": "preparing" }`); solo los pasos válidos |
| DELETE | `/api/orders/:oid` | borrar (solo `pending` o `cancelled`) |
| GET | `/api/orders/tracking/:code` | seguimiento público por código |

**Entregas**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/deliveries` | entregas con su envío y repartidor (`?status=`) |
| GET | `/api/deliveries/:did` | una entrega con sus comprobantes |
| POST | `/api/deliveries/:did/receipts` | subir comprobante de entrega (form-data, campo `file`) |

**Usuarios y productos**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/users` | usuarios (`?role=`, `?page=`, `?limit=`) |
| GET | `/api/users/:uid` | un usuario |
| POST | `/api/users` | crear usuario |
| PUT | `/api/users/:uid` | editar usuario |
| DELETE | `/api/users/:uid` | dar de baja (baja lógica) |
| POST | `/api/users/:uid/documents` | subir documento (form-data: `file` y `documentType`) |
| GET | `/api/users/:uid/documents` | documentos del usuario |
| GET | `/api/products` | productos con stock (`?all=true` para ver todos, `?category=`) |
| GET | `/api/products/:pid` | un producto |
| POST | `/api/products` | crear producto |
| PUT | `/api/products/:pid` | editar producto |
| DELETE | `/api/products/:pid` | borrar producto |

**Sistema e internos**

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | health check |
| GET | `/api/docs` | documentación Swagger (`/api/docs.json` la especificación) |
| GET | `/api/mocks/users` · `couriers` · `orders` · `dataset` | datos simulados, sin guardar (interno) |
| POST | `/api/mocks/seed` | carga datos simulados en la base (interno) |
| GET | `/api/loggerTest` | prueba de todos los niveles de log (interno) |

Los internos están apagados en producción (ver [Criterio con los endpoints internos](#criterio-con-los-endpoints-internos)).

Ejemplo de producto:

```json
{ "title": "Caja mediana", "code": "CAJ-002", "price": 1500, "stock": 40, "weightKg": 0.3, "category": "packaging" }
```

Ejemplo de envío (el cliente tiene que tener rol `user`):

```json
{
  "customerId": "<id de usuario>",
  "items": [{ "productId": "<id de producto>", "quantity": 2 }],
  "priority": "high",
  "shippingAddress": { "street": "Av. Siempreviva 742", "city": "Rosario", "postalCode": "2000" }
}
```

Ejemplo de usuario:

```json
{ "first_name": "Ana", "last_name": "García", "email": "ana@mail.com", "password": "secreta123", "role": "user" }
```
