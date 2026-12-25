import { useMemo, useState } from 'react';
import { Button, Checkbox, Dropdown, Input, Space } from 'antd';
import {
    DownOutlined, PlusOutlined, SearchOutlined, SortAscendingOutlined, SortDescendingOutlined,
} from '@ant-design/icons';
import { SEARCH_FIELDS, SORT_OPTIONS, getStatusMeta } from '../constants';
import { toTime } from '../utils';
import IssueColumns from './IssueColumns';

export default function IssuesManager({ issues, onCreate, onOpen }) {
    const [sortAscending, setSortAscending] = useState(false);
    const [sortKey, setSortKey] = useState(SORT_OPTIONS[0].key);
    const [findValue, setFindValue] = useState('');
    const [searchMenuOpen, setSearchMenuOpen] = useState(false);
    const [searchFields, setSearchFields] = useState(SEARCH_FIELDS.map(f => f.key));

    const currentSort = SORT_OPTIONS.find(o => o.key === sortKey) || SORT_OPTIONS[0];

    const toggleField = (key, checked) =>
        setSearchFields(prev => (checked ? [...prev, key] : prev.filter(f => f !== key)));

    const searchItems = SEARCH_FIELDS.map(({ key, label }) => ({
        key,
        label: (
            <Checkbox checked={searchFields.includes(key)} onChange={e => toggleField(key, e.target.checked)}>
                {label}
            </Checkbox>
        ),
    }));

    const processed = useMemo(() => {
        const q = findValue.trim().toLowerCase();

        // Поиск по статусу идёт по русской подписи
        const result = issues
            .map(i => ({ ...i, status_label: getStatusMeta(i.status).label }))
            .filter(i => !q || searchFields.some(f => i[f] && String(i[f]).toLowerCase().includes(q)));

        result.sort((a, b) => {
            const va = sortKey === 'updated_at' ? toTime(a[sortKey]) : a[sortKey] || 0;
            const vb = sortKey === 'updated_at' ? toTime(b[sortKey]) : b[sortKey] || 0;
            return sortAscending ? va - vb : vb - va;
        });
        return result;
    }, [issues, findValue, sortKey, sortAscending, searchFields]);

    return (
        <div className="block">
            <div className="tool-bar">
                <div className="tool-bar-row">
                    <p className="tool-bar-heading"><strong>Идеи</strong></p>
                    <span className="tool-bar-count">{processed.length}</span>
                </div>
                <div className="tool-bar-row">
                    <Dropdown
                        menu={{
                            items: SORT_OPTIONS,
                            selectable: true,
                            selectedKeys: [sortKey],
                            onClick: e => setSortKey(e.key),
                        }}
                    >
                        <a onClick={e => e.preventDefault()}>
                            <Space>{currentSort.label}<DownOutlined /></Space>
                        </a>
                    </Dropdown>
                    <Button
                        onClick={() => setSortAscending(v => !v)}
                        icon={sortAscending ? <SortAscendingOutlined /> : <SortDescendingOutlined />}
                        title={sortAscending ? 'По возрастанию' : 'По убыванию'}
                    />
                    <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
                        Предложить идею
                    </Button>
                </div>
            </div>

            <div className="issues-find-row">
                <Input
                    placeholder="Найти идею..."
                    className="issues-find-input"
                    prefix={<SearchOutlined />}
                    onChange={e => setFindValue(e.target.value)}
                    value={findValue}
                    allowClear
                />
                <Dropdown
                    menu={{ items: searchItems }}
                    trigger={['click']}
                    open={searchMenuOpen}
                    // меню не закрывается при клике по чекбоксам
                    onOpenChange={(next, info) => {
                        if (next || info.source === 'trigger') setSearchMenuOpen(next);
                    }}
                >
                    <a className="issues-find-drop" onClick={e => e.preventDefault()}>
                        <Space>Поля поиска<DownOutlined /></Space>
                    </a>
                </Dropdown>
            </div>

            <IssueColumns issues={processed} onOpen={onOpen} />
        </div>
    );
}
