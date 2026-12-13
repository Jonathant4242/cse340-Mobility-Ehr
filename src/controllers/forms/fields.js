import { httpError } from '../../middleware/global.js';

const MAX_POSTGRES_INTEGER = 2147483647;

export const readPositiveInteger = (value) => {
  const number = Number(value);
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || number > MAX_POSTGRES_INTEGER) {
    throw httpError(400, 'Invalid ID or version');
  }
  return number;
};

export const cleanText = (value) => {
  return typeof value === 'string' && !value.includes('\0') ? value.trim() : '';
};
