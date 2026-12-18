import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { UPLOAD_SUBDIRS } from '../constants/index.js';
import { logger } from './logger.js';

export const toFileMetadata = (files, category) => {
  const list = Array.isArray(files) ? files : [files];
  return list.filter(Boolean).map((file) => ({
    category,
    originalName: file.originalname,
    fileName: file.filename,
    path: `${UPLOAD_SUBDIRS[category]}/${file.filename}`,
    mimeType: file.mimetype,
    size: file.size,
    uploadedAt: new Date(),
  }));
};

// si algo falla borro lo que ya se subio
export const removeStoredFiles = async (files = []) => {
  const list = (Array.isArray(files) ? files : [files]).filter(Boolean);
  await Promise.all(
    list.map(async (file) => {
      const absolute = file.path && path.isAbsolute(file.path)
        ? file.path
        : path.resolve(env.UPLOAD_DIR, file.path ?? '');
      try {
        await fs.unlink(absolute);
      } catch (err) {
        if (err.code !== 'ENOENT') logger.warning(`No se pudo borrar el archivo ${absolute}: ${err.message}`);
      }
    }),
  );
};
