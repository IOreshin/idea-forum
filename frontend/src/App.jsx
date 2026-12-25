import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, ConfigProvider, theme as antTheme } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import { api, UNAUTHORIZED_EVENT } from './api';
import { useQueryParams } from './hooks/useQueryParams';
import { useEmbedResize } from './hooks/useEmbedResize';
import { UserProvider } from './context/UserContext';
import Hero from './components/Hero';
import IssuesManager from './components/IssuesManager';
import CreateIssue from './components/CreateIssue';
import OpenIssue from './components/OpenIssue';

/**
 * Параметры iframe (все необязательные):
 *   ?theme=dark|light   — тема (по умолчанию light)
 *   ?primary=%2314C4B2  — акцентный цвет
 *   ?hero=0             — скрыть верхний баннер
 *   ?issueID=5          — сразу открыть идею
 */
function Board() {
    const [params, setParams] = useQueryParams();
    const [issues, setIssues] = useState([]);
    const [error, setError] = useState('');

    useEmbedResize();

    const loadIssues = useCallback(async () => {
        try {
            setIssues((await api.getIssues()) || []);
            setError('');
        } catch {
            // Уже загруженный список не стираем
            setError(prev => prev || 'Не удалось загрузить идеи');
        }
    }, []);

    useEffect(() => {
        const onUnauthorized = () => setError('Сессия истекла, войдите заново');
        window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
        return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    }, []);

    useEffect(() => { loadIssues(); }, [loadIssues]);

    const issueID = params.get('issueID');
    const createOpen = !!params.get('createIssue');
    const showHero = params.get('hero') !== '0';

    const openIssue = id => setParams({ issueID: id });
    const closeIssue = () => setParams({ issueID: null });
    const openCreate = () => setParams({ createIssue: 1 });
    const closeCreate = () => setParams({ createIssue: null });

    return (
        <div className="container-about">
            {error && (
                <Alert
                    type="warning"
                    showIcon
                    title={error}
                    action={<Button size="small" onClick={() => window.location.reload()}>Обновить страницу</Button>}
                />
            )}
            {showHero && <Hero issuesCount={issues.length} onCreate={openCreate} />}
            <IssuesManager issues={issues} onCreate={openCreate} onOpen={openIssue} />
            <CreateIssue open={createOpen} onClose={closeCreate} onCreated={loadIssues} />
            <OpenIssue issueID={issueID} onClose={closeIssue} onChanged={loadIssues} />
        </div>
    );
}

export default function App() {
    const [params] = useQueryParams();
    const dark = params.get('theme') === 'dark';
    const primary = params.get('primary') || '#14C4B2';

    useEffect(() => {
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    }, [dark]);

    const themeConfig = useMemo(() => ({
        algorithm: dark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: { colorPrimary: primary },
    }), [dark, primary]);

    return (
        <ConfigProvider locale={ruRU} theme={themeConfig}>
            <UserProvider>
                <Board />
            </UserProvider>
        </ConfigProvider>
    );
}
