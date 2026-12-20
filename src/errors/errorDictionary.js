// todos los errores que puede devolver la API, con su status y mensaje por defecto
export const ERRORS = Object.freeze({
  // 400
  VALIDATION_ERROR: { status: 400, message: 'Los datos enviados no son válidos' },
  INVALID_ID: { status: 400, message: 'El id no tiene un formato válido' },
  INVALID_PAGINATION: { status: 400, message: 'page y limit tienen que ser enteros mayores a 0' },
  INVALID_JSON: { status: 400, message: 'El body no es un JSON válido' },
  INVALID_MOCK_QUANTITY: { status: 400, message: 'La cantidad de mocks pedida no es válida' },
  INVALID_MOCK_TYPE: { status: 400, message: 'El tipo de mock pedido no existe' },
  FILE_REQUIRED: { status: 400, message: 'Falta el archivo' },
  UNEXPECTED_FILE_FIELD: { status: 400, message: 'El archivo tiene que venir en el campo esperado' },
  INVALID_DOCUMENT_TYPE: { status: 400, message: 'El tipo de documento no es válido' },
  MOCK_MISSING_DEPENDENCIES: { status: 400, message: 'Faltan datos previos para generar este mock' },

  // 404
  ROUTE_NOT_FOUND: { status: 404, message: 'La ruta no existe' },
  USER_NOT_FOUND: { status: 404, message: 'El usuario no existe' },
  PRODUCT_NOT_FOUND: { status: 404, message: 'El producto no existe' },
  DELIVERY_NOT_FOUND: { status: 404, message: 'La entrega no existe' },
  ORDER_NOT_FOUND: { status: 404, message: 'El pedido no existe' },

  // 409
  DUPLICATE_EMAIL: { status: 409, message: 'Ya existe un usuario con ese email' },
  DUPLICATE_PRODUCT_CODE: { status: 409, message: 'Ya existe un producto con ese código' },
  DUPLICATE_KEY: { status: 409, message: 'Ya existe un registro con esos datos' },
  INVALID_STATE: { status: 409, message: 'La operación no es válida para el estado actual' },

  // 413 / 415
  PAYLOAD_TOO_LARGE: { status: 413, message: 'El body es demasiado grande' },
  FILE_TOO_LARGE: { status: 413, message: 'El archivo supera el tamaño máximo permitido' },
  INVALID_FILE_TYPE: { status: 415, message: 'El tipo de archivo no está permitido' },

  // 500 / 503
  FILE_SAVE_FAILED: { status: 500, message: 'No se pudo guardar el archivo' },
  MOCK_INSERT_FAILED: { status: 500, message: 'No se pudieron guardar los datos de prueba en la base' },
  DATABASE_UNAVAILABLE: { status: 503, message: 'No hay conexión con la base de datos' },
  INTERNAL_ERROR: { status: 500, message: 'Error interno del servidor' },
});
