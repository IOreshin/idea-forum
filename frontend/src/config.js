// VITE_API_URL пустой — запросы идут на тот же origin (/api/..., /uploads/...)
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const IS_DEBUG = import.meta.env.VITE_DEBUG === 'true';

export const USER = (import.meta.env.VITE_USER || '');

export const COLUMN_PAGE_SIZE = 4

// Список логинов-админов через запятую (VITE_ADMINS=ivan,petr).
// Авторизации пока нет, поэтому это только UI-флаг — реальная защита должна быть на backend.
export const ADMINS = (import.meta.env.VITE_ADMINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

export const MAX_COMMENT_LENGTH = 2000;
// После этой глубины ответы больше не сдвигаются вправо
export const MAX_INDENT_DEPTH = 3;
