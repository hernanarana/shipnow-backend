export class AppError extends Error {
  constructor(message, { statusCode = 500, code = 'INTERNAL_ERROR', details } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Recurso', id) {
    const message = id ? `${resource} con id "${id}" no encontrado` : `${resource} no encontrado`;
    super(message, { statusCode: 404, code: 'NOT_FOUND' });
  }
}

export class RouteNotFoundError extends AppError {
  constructor(method, url) {
    super(`Ruta ${method} ${url} no encontrada`, { statusCode: 404, code: 'ROUTE_NOT_FOUND' });
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Datos inválidos', details) {
    super(message, { statusCode: 400, code: 'VALIDATION_ERROR', details });
  }
}

export class InvalidStateError extends AppError {
  constructor(message = 'La operación no es válida para el estado actual del recurso', details) {
    super(message, { statusCode: 409, code: 'INVALID_STATE', details });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'El recurso ya existe', details) {
    super(message, { statusCode: 409, code: 'CONFLICT', details });
  }
}

export class FileRequiredError extends AppError {
  constructor(field = 'archivo') {
    super(`Se requiere adjuntar al menos un archivo en el campo "${field}"`, {
      statusCode: 400,
      code: 'FILE_REQUIRED',
    });
  }
}

export class InvalidFileTypeError extends AppError {
  constructor(mimeType, allowed = []) {
    super(`Tipo de archivo no permitido: ${mimeType}`, {
      statusCode: 415,
      code: 'INVALID_FILE_TYPE',
      details: { allowed },
    });
  }
}

export class FileTooLargeError extends AppError {
  constructor(maxMb) {
    super(`El archivo supera el tamaño máximo permitido (${maxMb} MB)`, {
      statusCode: 413,
      code: 'FILE_TOO_LARGE',
    });
  }
}

export class InvalidMockQuantityError extends AppError {
  constructor(value, max) {
    super(`Cantidad de mocks inválida: "${value}". Debe ser un entero entre 1 y ${max}`, {
      statusCode: 400,
      code: 'INVALID_MOCK_QUANTITY',
      details: { min: 1, max },
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Acceso denegado') {
    super(message, { statusCode: 403, code: 'FORBIDDEN' });
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = 'El cuerpo de la petición es demasiado grande') {
    super(message, { statusCode: 413, code: 'PAYLOAD_TOO_LARGE' });
  }
}
