import { DOCUMENT_TYPES, FILE_FIELD, UPLOAD_FOLDERS, USER_ROLES } from '../../constants/index.js';
import {
  errorResponse,
  idParam,
  jsonBody,
  multipartBody,
  paginatedResponse,
  paginationParams,
  serverErrors,
  successResponse,
  uploadErrors,
} from '../components.js';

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
  '/api/users/{uid}/documents': {
    parameters: [uid],
    get: {
      tags: ['Users'],
      summary: 'Listar los documentos de un usuario',
      responses: {
        200: successResponse({ type: 'array', items: ref('FileMetadata') }),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['USER_NOT_FOUND']),
        ...serverErrors,
      },
    },
    post: {
      tags: ['Users'],
      summary: 'Subir un documento del usuario',
      description:
        `Se manda como **multipart/form-data**, con el archivo en el campo \`${FILE_FIELD}\` y el campo \`documentType\`.\n\n` +
        `- \`${DOCUMENT_TYPES.IDENTIFICATION}\` y \`${DOCUMENT_TYPES.ADDRESS_PROOF}\` se guardan en \`uploads/${UPLOAD_FOLDERS[DOCUMENT_TYPES.IDENTIFICATION]}\`\n` +
        `- \`${DOCUMENT_TYPES.DRIVER_LICENSE}\` (solo repartidores) se guarda en \`uploads/${UPLOAD_FOLDERS[DOCUMENT_TYPES.DRIVER_LICENSE]}\`\n\n` +
        'En la base solo se guardan los metadatos del archivo, dentro de `documents` del usuario. Devuelve el usuario actualizado.',
      requestBody: multipartBody(
        { documentType: { type: 'string', enum: Object.values(DOCUMENT_TYPES), description: 'Tipo de documento' } },
        ['documentType'],
      ),
      responses: {
        201: successResponse(ref('User'), 'Documento guardado y asociado al usuario'),
        400: errorResponse(
          ['FILE_REQUIRED', 'UNEXPECTED_FILE_FIELD', 'INVALID_DOCUMENT_TYPE', 'INVALID_ID', 'VALIDATION_ERROR'],
          'Falta el archivo, vino en otro campo, el tipo de documento no es válido, id mal formado, o licencia para alguien que no es repartidor',
        ),
        404: errorResponse(['USER_NOT_FOUND']),
        409: errorResponse(['INVALID_STATE'], 'El usuario ya tiene el máximo de documentos permitidos'),
        ...uploadErrors,
        500: errorResponse(['FILE_SAVE_FAILED', 'INTERNAL_ERROR'], 'No se pudo guardar el archivo en el servidor'),
        503: serverErrors[503],
      },
    },
  },
};
