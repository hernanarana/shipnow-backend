import { USER_ROLES } from '../../constants/index.js';
import { errorResponse, idParam, jsonBody, paginatedResponse, paginationParams, serverErrors, successResponse } from '../components.js';

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const uid = idParam('uid', 'Id del usuario');

export const usersPaths = {
  '/api/users': {
    get: {
      tags: ['Users'],
      summary: 'Listar usuarios',
      description: 'Devuelve los usuarios activos (los dados de baja no aparecen), paginados y del más nuevo al más viejo.',
      parameters: [...paginationParams, { name: 'role', in: 'query', description: 'Filtrar por rol', schema: { type: 'string', enum: Object.values(USER_ROLES) } }],
      responses: {
        200: paginatedResponse(ref('User')),
        400: errorResponse(['INVALID_PAGINATION', 'VALIDATION_ERROR'], 'Paginación inválida o rol inexistente'),
        ...serverErrors,
      },
    },
    post: {
      tags: ['Users'],
      summary: 'Crear usuario',
      description: 'La contraseña se guarda hasheada y nunca se devuelve.',
      requestBody: jsonBody(ref('UserInput')),
      responses: {
        201: successResponse(ref('User'), 'Usuario creado'),
        400: errorResponse(['VALIDATION_ERROR', 'INVALID_JSON'], 'Datos inválidos (en details viene qué campo falló)'),
        409: errorResponse(['DUPLICATE_EMAIL'], 'Ya existe un usuario con ese email'),
        ...serverErrors,
      },
    },
  },
  '/api/users/{uid}': {
    parameters: [uid],
    get: {
      tags: ['Users'],
      summary: 'Obtener un usuario',
      responses: {
        200: successResponse(ref('User')),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['USER_NOT_FOUND']),
        ...serverErrors,
      },
    },
    put: {
      tags: ['Users'],
      summary: 'Editar un usuario',
      description: 'Se puede mandar cualquier combinación de los campos editables. Si cambia la contraseña, se vuelve a hashear.',
      requestBody: jsonBody(ref('UserUpdate'), { first_name: 'Lucía', role: 'admin' }),
      responses: {
        200: successResponse(ref('User'), 'Usuario actualizado'),
        400: errorResponse(['INVALID_ID', 'VALIDATION_ERROR', 'INVALID_JSON']),
        404: errorResponse(['USER_NOT_FOUND']),
        409: errorResponse(['DUPLICATE_EMAIL']),
        ...serverErrors,
      },
    },
    delete: {
      tags: ['Users'],
      summary: 'Dar de baja un usuario',
      description: 'Es una baja lógica: el usuario queda con `active: false` y deja de aparecer en la API.',
      responses: {
        200: successResponse(
          { type: 'object', properties: { _id: { type: 'string' }, active: { type: 'boolean', example: false } } },
          'Usuario dado de baja',
        ),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['USER_NOT_FOUND']),
        ...serverErrors,
      },
    },
  },
};
