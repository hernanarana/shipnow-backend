import fs from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_ROOT } from '../config/multer.js';
import { logger } from '../config/logger.js';
import { FileSaveError } from '../errors/index.js';

// mueve el archivo de uploads/tmp a su carpeta final y devuelve los metadatos que se guardan en la base
export const storeFile = async (file, folder, documentType) => {
  const dir = path.join(UPLOAD_ROOT, folder);
  const finalPath = path.join(dir, file.filename);
  try {
    await fs.mkdir(dir, { recursive: true });
    await fs.rename(file.path, finalPath);
  } catch (err) {
    logger.error(`No se pudo guardar ${file.originalname} en ${folder}: ${err.message}`);
    await removeFile(file.path);
    throw new FileSaveError(err.message);
  }
  return {
    originalName: file.originalname,
    fileName: file.filename,
    path: `${path.basename(UPLOAD_ROOT)}/${folder}/${file.filename}`,
    mimeType: file.mimetype,
    size: file.size,
    documentType,
    uploadedAt: new Date(),
  };
};

// borra un archivo si existe (para no dejar basura cuando algo falla)
export const removeFile = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') logger.warning(`No se pudo borrar ${filePath}: ${err.message}`);
  }
};

// si falla algo despues de recibir el archivo, lo saca de uploads/tmp
export const withUploadCleanup = async (file, fn) => {
  try {
    return await fn();
  } catch (err) {
    if (file) await removeFile(file.path);
    throw err;
  }
};
