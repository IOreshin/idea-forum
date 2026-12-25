export const formatDate = value => {
    if (!value) return '—';
    // SQLite func.now() отдаёт UTC без суффикса — считаем время UTC
    const str = typeof value === 'string' && !/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? `${value}Z` : value;
    const d = new Date(str);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleString('ru-RU', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
};

export const toTime = value => {
    if (!value) return 0;
    const str = typeof value === 'string' && !/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? `${value}Z` : value;
    const t = new Date(str).getTime();
    return isNaN(t) ? 0 : t;
};
