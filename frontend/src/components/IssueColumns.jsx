import { useMemo, useState } from 'react';
import { Card, Empty, Pagination, Space } from 'antd';
import { CommentOutlined, LikeOutlined } from '@ant-design/icons';
import { STATUSES, getStatusMeta } from '../constants';
import { COLUMN_PAGE_SIZE } from '../config';

function IssueColumn({ meta, issues, onOpen }) {
    const [page, setPage] = useState(1);

    // Если после поиска, удаления или смены статуса страниц стало меньше, возвращаемся на последнюю
    const totalPages = Math.max(1, Math.ceil(issues.length / COLUMN_PAGE_SIZE));
    const current = Math.min(page, totalPages);
    const visible = issues.slice((current - 1) * COLUMN_PAGE_SIZE, current * COLUMN_PAGE_SIZE);

    return (
        <div className="issue-column" style={{ '--accent': meta.accent }}>
            <div className="issue-column-header">
                <Space>
                    <span className="issue-column-icon">{meta.icon}</span>
                    <span className="issue-column-title">{meta.label}</span>
                </Space>
                <span className="issue-column-count">{issues.length}</span>
            </div>
            <div className="issue-column-container">
                {issues.length === 0 && (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Пока пусто" />
                )}
                {visible.map(issue => (
                    <Card
                        key={issue.id}
                        className="issue-card"
                        size="small"
                        onClick={() => onOpen(issue.id)}
                        hoverable
                        variant="outlined"
                    >
                        <div className="issue-button">
                            <p className="issue-card-title">{issue.label}</p>
                            {issue.description && (
                                <p className="issue-card-desc">{issue.description}</p>
                            )}
                            <div className="issue-card-footer">
                                <span className="issue-card-author">{issue.created_by}</span>
                                <Space className="issue-button-tracker" size="middle">
                                    <Space size={4}><LikeOutlined />{issue.votes_count}</Space>
                                    <Space size={4}><CommentOutlined />{issue.comments_count}</Space>
                                </Space>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>
            {issues.length > COLUMN_PAGE_SIZE && (
                <div className="issue-column-pagination">
                    <Pagination
                        simple
                        size="small"
                        current={current}
                        total={issues.length}
                        pageSize={COLUMN_PAGE_SIZE}
                        showSizeChanger={false}
                        onChange={setPage}
                    />
                </div>
            )}
        </div>
    );
}

export default function IssueColumns({ issues, onOpen }) {
    const grouped = useMemo(() => {
        const groups = Object.fromEntries(STATUSES.map(s => [s.key, []]));
        issues.forEach(issue => groups[getStatusMeta(issue.status).key].push(issue));
        return groups;
    }, [issues]);

    return (
        <div className="issue-columns">
            {STATUSES.map(meta => (
                <IssueColumn key={meta.key} meta={meta} issues={grouped[meta.key]} onOpen={onOpen} />
            ))}
        </div>
    );
}