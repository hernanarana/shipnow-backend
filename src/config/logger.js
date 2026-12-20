import fs from 'node:fs';
import path from 'node:path';
import winston from 'winston';
import { config } from './env.config.js';

const { combine, timestamp, errors, printf, colorize } = winston.format;

// de mas grave (0) a menos grave
const levels = { fatal: 0, error: 1, warning: 2, info: 3, http: 4, debug: 5 };

winston.addColors({
  fatal: 'bold white redBG',
  error: 'red',
  warning: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'cyan',
});

// 2026-08-01 10:12:03 [info]    mensaje
const line = printf(({ timestamp: ts, level, message, stack, ...meta }) => {
  const tag = `[${level}]`;
  const pad = ' '.repeat(Math.max(10 - tag.replace(/\u001b\[\d+(;\d+)*m/g, '').length, 1));
  const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} ${tag}${pad}${message}${extra}${stack ? `\n${stack}` : ''}`;
});

const base = combine(errors({ stack: true }), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }));

const logDir = path.resolve(config.logDir);
if (!config.isTest) fs.mkdirSync(logDir, { recursive: true });

const fileTransports = () => [
  // actividad general: todo lo que pasa desde el nivel configurado; rota a los 10 MB y se guardan los ultimos 5
  new winston.transports.File({
    level: config.logLevel,
    filename: path.join(logDir, 'combined.log'),
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
    tailable: true,
    format: combine(base, line),
  }),

  // solo error y fatal; cuando llega a 5 MB rota y se guardan los ultimos 5
  new winston.transports.File({
    level: 'error',
    filename: path.join(logDir, 'error.log'),
    maxsize: 5 * 1024 * 1024,
    maxFiles: 5,
    tailable: true,
    format: combine(base, line),
  }),
];

// consola solo en desarrollo, con colores; en produccion queda todo en los archivos
const consoleTransport = () => new winston.transports.Console({ level: config.logLevel, format: combine(base, colorize(), line) });

// en los tests no se escribe nada: ni consola ni archivos
const buildTransports = () => {
  if (config.isTest) return [new winston.transports.Console({ silent: true })];
  return config.isDev ? [consoleTransport(), ...fileTransports()] : fileTransports();
};

const transports = buildTransports();

export const logger = winston.createLogger({
  levels,
  level: config.logLevel,
  transports,
  exitOnError: false,
});

// para cortar la app despues de que se escriban los logs pendientes
export const exitAfterLogging = (code = 1) => {
  logger.on('finish', () => process.exit(code));
  logger.end();
  setTimeout(() => process.exit(code), 2000).unref();
};
