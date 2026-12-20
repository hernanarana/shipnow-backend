import { AppError } from './AppError.js';

// errores del dominio. cada uno usa un codigo del diccionario

export class ValidationError extends AppError {
  constructor(message, details) {
    super('VALIDATION_ERROR', message, details);
  }
}

export class InvalidIdError extends AppError {
  constructor(param, value) {
    super('INVALID_ID', `"${param}" no es un id válido`, { param, value });
  }
}

export class InvalidPaginationError extends AppError {
  constructor(details) {
    super('INVALID_PAGINATION', undefined, details);
  }
}

export class RouteNotFoundError extends AppError {
  constructor(method, url) {
    super('ROUTE_NOT_FOUND', `La ruta ${method} ${url} no existe`);
  }
}

export class UserNotFoundError extends AppError {
  constructor(id) {
    super('USER_NOT_FOUND', `No existe un usuario con id ${id}`);
  }
}

export class ProductNotFoundError extends AppError {
  constructor(id) {
    super('PRODUCT_NOT_FOUND', `No existe un producto con id ${id}`);
  }
}

export class OrderNotFoundError extends AppError {
  constructor(id) {
    super('ORDER_NOT_FOUND', `No existe un pedido con id ${id}`);
  }
}

export class TrackingCodeNotFoundError extends AppError {
  constructor(code) {
    super('ORDER_NOT_FOUND', `No existe un envío con el código ${code}`);
  }
}

export class DuplicateEmailError extends AppError {
  constructor(email) {
    super('DUPLICATE_EMAIL', `Ya existe un usuario con el email ${email}`);
  }
}

export class DuplicateProductCodeError extends AppError {
  constructor(code) {
    super('DUPLICATE_PRODUCT_CODE', `Ya existe un producto con el código ${code}`);
  }
}

export class InvalidStateError extends AppError {
  constructor(message, details) {
    super('INVALID_STATE', message, details);
  }
}

export class InvalidMockQuantityError extends AppError {
  constructor(message, details) {
    super('INVALID_MOCK_QUANTITY', message, details);
  }
}

export class InvalidMockTypeError extends AppError {
  constructor(type, allowed) {
    super('INVALID_MOCK_TYPE', `El tipo "${type}" no existe`, { allowed });
  }
}

export class MockDependencyError extends AppError {
  constructor(message) {
    super('MOCK_MISSING_DEPENDENCIES', message);
  }
}

export class DeliveryNotFoundError extends AppError {
  constructor(id) {
    super('DELIVERY_NOT_FOUND', `No existe una entrega con id ${id}`);
  }
}

export class FileRequiredError extends AppError {
  constructor(field) {
    super('FILE_REQUIRED', `Falta el archivo en el campo "${field}"`, { field });
  }
}

export class UnexpectedFileFieldError extends AppError {
  constructor(received, expected) {
    super('UNEXPECTED_FILE_FIELD', `El archivo vino en el campo "${received}" y se esperaba "${expected}"`, { received, expected });
  }
}

export class InvalidFileTypeError extends AppError {
  constructor(mimeType, allowed) {
    super('INVALID_FILE_TYPE', `El tipo de archivo "${mimeType}" no está permitido`, { received: mimeType, allowed });
  }
}

export class FileTooLargeError extends AppError {
  constructor(maxMb) {
    super('FILE_TOO_LARGE', `El archivo supera el máximo de ${maxMb} MB`, { maxMb });
  }
}

export class InvalidDocumentTypeError extends AppError {
  constructor(value, allowed) {
    super('INVALID_DOCUMENT_TYPE', `El tipo de documento "${value ?? ''}" no es válido`, { received: value ?? null, allowed });
  }
}

export class FileSaveError extends AppError {
  constructor(cause) {
    super('FILE_SAVE_FAILED', undefined, { cause });
  }
}

export class MockInsertError extends AppError {
  constructor(collection, cause) {
    super('MOCK_INSERT_FAILED', `Falló la carga de ${collection} en MongoDB`, { collection, cause });
  }
}
