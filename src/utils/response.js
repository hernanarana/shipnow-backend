export const sendSuccess = (res, payload, statusCode = 200, extra = {}) =>
  res.status(statusCode).json({ status: 'success', ...extra, payload });

export const sendPaginated = (res, { docs, ...pagination }) =>
  res.status(200).json({ status: 'success', payload: docs, pagination });
