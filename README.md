# ShipNow - Pre-entrega Módulo 2

API de ShipNow organizada en capas (Controller → Service → Repository). Tiene usuarios, productos, pedidos y entregas, y en esta entrega le sumé un módulo de mocking para generar datos de prueba sin cargarlos a mano.

## Cómo correrlo

Hace falta Node 20 o más y una base MongoDB (local o Atlas).

```bash
npm install
cp .env.example .env
```

Completar el `.env`:

```
PORT=8080
MONGODB_URI=mongodb://localhost:27017/shipnow
NODE_ENV=development
```

```bash
npm run dev    # con nodemon
npm start      # normal
```

Si falta alguna de las tres variables (o `NODE_ENV`/`PORT` tienen un valor inválido), la app no arranca y muestra cuál falta, por ejemplo:

```
Error: Faltan variables de entorno obligatorias: MONGODB_URI. Copiá .env.example a .env y completalas.
```

## Estructura

```
src/
  config/        env.config.js (lee y valida el .env) y db.js
  constants/     roles, estados de producto, pedido y entrega, prioridades
  routes/        solo conectan la URL con el controller
  controllers/   manejan req/res y el status code
  services/      lógica de negocio y validaciones
  repositories/  únicas que usan Mongoose
  models/        schemas
  mocks/         generadores de datos falsos (usa faker y las constantes)
  middlewares/   manejo de errores
  utils/         errores y validaciones comunes
```

## Por qué separé así Service y Repository

El **repository** solo sabe cómo buscar y guardar en MongoDB. Ahí puse lo que tiene que ver con la consulta: qué campos se devuelven en los listados, la paginación, que la password nunca salga (salvo que se pida) y los filtros por defecto, por ejemplo que no aparezcan los productos discontinuados ni los usuarios dados de baja.

El **service** decide las reglas del negocio: valida los datos, revisa que no se repita el email o el código de producto, hashea la password y calcula el estado del producto según el stock (si queda en 0 pasa a `out_of_stock`). También decide que el listado público muestre solo productos con stock.

Así, si mañana cambio de base de datos, solo toco los repositories, y las reglas del negocio quedan en un solo lugar sin mezclarse con Mongoose. El controller no sabe nada de la base: solo llama al service y responde.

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

`POST /api/mocks/seed?type=...&qty=...` inserta los registros en la base. `qty` va de 1 a 200 (por defecto 10).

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

## Otros endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/products` | productos con stock (`?all=true` para ver todos, `?category=`, `?page=`, `?limit=`) |
| GET | `/api/products/:pid` | un producto |
| POST | `/api/products` | crear producto |
| PUT | `/api/products/:pid` | editar producto |
| DELETE | `/api/products/:pid` | borrar producto |
| GET | `/api/users` | usuarios (`?role=`, `?page=`, `?limit=`) |
| GET | `/api/users/:uid` | un usuario |
| POST | `/api/users` | crear usuario |
| PUT | `/api/users/:uid` | editar usuario |
| DELETE | `/api/users/:uid` | dar de baja (baja lógica) |
| GET | `/api/orders` | pedidos (`?status=`, `?priority=`) |
| GET | `/api/orders/:oid` | un pedido |
| GET | `/api/deliveries` | entregas con su pedido y repartidor (`?status=`) |

Ejemplo de producto:

```json
{ "title": "Caja mediana", "code": "CAJ-002", "price": 1500, "stock": 40, "weightKg": 0.3, "category": "packaging" }
```

Ejemplo de usuario:

```json
{ "first_name": "Ana", "last_name": "García", "email": "ana@mail.com", "password": "secreta123", "role": "user" }
```
