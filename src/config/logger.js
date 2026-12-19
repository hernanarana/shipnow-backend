import fs from 'node:fs';
import path from 'node:path';
import winston from 'winston';
import 'winston-daily-rotate-file';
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

const fullTransports = () => [
  // consola: en desarrollo con colores y todo el detalle
  new winston.transports.Console({
    level: config.logLevel,
    format: config.isProd ? combine(base, line) : combine(base, colorize(), line),
  }),

  // todo lo que pasa, un archivo por dia; se guardan 14 dias y ninguno pasa de 10 MB
  new winston.transports.DailyRotateFile({
    level: config.logLevel,
    dirname: logDir,
    filename: 'combined-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    maxSize: '10m',
    maxFiles: '14d',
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

// en los tests no se escribe nada: ni consola ni archivos
const transports = config.isTest ? [new winston.transports.Console({ silent: true })] : fullTransports();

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
