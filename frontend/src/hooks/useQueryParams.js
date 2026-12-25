import { useCallback, useEffect, useState } from 'react';

// Состояние (открытая идея, окно создания) хранится в query-параметрах —
// так на конкретную идею можно сослаться: <iframe src=".../?issueID=5">.
const EVENT = 'idea-forum:locationchange';

const read = () => new URLSearchParams(window.location.search);

export function useQueryParams() {
    const [params, setParams] = useState(read);

    useEffect(() => {
        const update = () => setParams(read());
        window.addEventListener('popstate', update);
        window.addEventListener(EVENT, update);
        return () => {
            window.removeEventListener('popstate', update);
            window.removeEventListener(EVENT, update);
        };
    }, []);

    // patch: { key: value | null } — null удаляет параметр
    const update = useCallback(patch => {
        const next = read();
        Object.entries(patch).forEach(([k, v]) => {
            if (v === null || v === undefined || v === false) next.delete(k);
            else next.set(k, String(v));
        });
        const qs = next.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
        window.dispatchEvent(new Event(EVENT));
    }, []);

    return [params, update];
}
