# ShipNow - Pre-entrega Módulo 1

Primera versión de la API de ShipNow, con usuarios y productos, organizada en capas (Controller → Service → Repository).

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
  constants/     roles, estados de producto, categorías
  routes/        solo conectan la URL con el controller
  controllers/   manejan req/res y el status code
  services/      lógica de negocio y validaciones
  repositories/  únicas que usan Mongoose
  models/        schemas
  middlewares/   manejo de errores
  utils/         errores y validaciones comunes
```

## Por qué separé así Service y Repository

El **repository** solo sabe cómo buscar y guardar en MongoDB. Ahí puse lo que tiene que ver con la consulta: qué campos se devuelven en los listados, la paginación, que la password nunca salga (salvo que se pida) y los filtros por defecto, por ejemplo que no aparezcan los productos discontinuados ni los usuarios dados de baja.

El **service** decide las reglas del negocio: valida los datos, revisa que no se repita el email o el código de producto, hashea la password y calcula el estado del producto según el stock (si queda en 0 pasa a `out_of_stock`). También decide que el listado público muestre solo productos con stock.

Así, si mañana cambio de base de datos, solo toco los repositories, y las reglas del negocio quedan en un solo lugar sin mezclarse con Mongoose. El controller no sabe nada de la base: solo llama al service y responde.

## Endpoints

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

Ejemplo de producto:

```json
{ "title": "Caja mediana", "code": "CAJ-002", "price": 1500, "stock": 40, "weightKg": 0.3, "category": "packaging" }
```

Ejemplo de usuario:

```json
{ "first_name": "Ana", "last_name": "García", "email": "ana@mail.com", "password": "secreta123", "role": "user" }
```
