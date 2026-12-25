import { useMemo, useState } from 'react';
import { Avatar, Button, Divider, Empty, Input, Popconfirm, Space, message } from 'antd';
import { DeleteOutlined, MessageOutlined } from '@ant-design/icons';
import { api } from '../api';
import { MAX_COMMENT_LENGTH, MAX_INDENT_DEPTH } from '../config';
import { formatDate } from '../utils';
import { useUser } from '../context/UserContext';

function CommentForm({
    issueID,
    parentId = 0,
    onDone,
    onCancel,
    autoFocus = false,
    placeholder = 'Напишите комментарий...',
    submitText = 'Отправить',
}) {
    const { username } = useUser();
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const trimmed = text.trim();

    const send = async () => {
        if (!trimmed || sending) return;
        
        if (!username) return;

        setSending(true);
        try {
            await api.addComment(Number(issueID), trimmed, parentId, username);
            setText('');
            onDone && onDone();
        } catch {
            message.error('Не удалось отправить комментарий');
        } finally {
            setSending(false);
        }
    };

    const handleKeyDown = e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            send();
        }
    };

    return (
        <div className="comment-form">
            <Input.TextArea
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                autoSize={{ minRows: 2, maxRows: 8 }}
                maxLength={MAX_COMMENT_LENGTH}
                showCount
                autoFocus={autoFocus}
            />
            <div className="comment-form-actions">
                <span className="comment-form-hint">Ctrl + Enter — отправить</span>
                <Space>
                    {onCancel && <Button onClick={onCancel}>Отмена</Button>}
                    <Button type="primary" onClick={send} loading={sending} disabled={!trimmed}>
                        {submitText}
                    </Button>
                </Space>
            </div>
        </div>
    );
}

function CommentItem({ comment, childrenMap, depth, issueID, onChanged }) {
    const { username: currentUser, isAdmin } = useUser();
    const [replying, setReplying] = useState(false);

    const replies = childrenMap[comment.id] || [];
    const canDelete = isAdmin || (!!currentUser && comment.username === currentUser);
    const name = comment.username || '?';

    const handleDelete = async () => {
        try {
            await api.deleteComment(comment.id);
            message.success('Комментарий удалён');
            onChanged();
        } catch {
            message.error('Не удалось удалить комментарий');
        }
    };

    return (
        <div className="comment">
            <div className="comment-main">
                <Avatar size={32} className="comment-avatar">
                    {name.charAt(0).toUpperCase()}
                </Avatar>
                <div className="comment-body">
                    <div className="comment-head">
                        <strong>{name}</strong>
                        <span className="comment-date">{formatDate(comment.created_at)}</span>
                    </div>
                    <div className="comment-text">{comment.text}</div>
                    <div className="comment-actions">
                        <Button type="text" size="small" icon={<MessageOutlined />} onClick={() => setReplying(v => !v)}>
                            Ответить
                        </Button>
                        {canDelete && (
                            <Popconfirm
                                title="Удалить комментарий?"
                                description={replies.length > 0 ? 'Ответы на него тоже будут удалены.' : undefined}
                                okText="Удалить"
                                cancelText="Отмена"
                                onConfirm={handleDelete}
                            >
                                <Button type="text" size="small" danger icon={<DeleteOutlined />}>
                                    Удалить
                                </Button>
                            </Popconfirm>
                        )}
                    </div>
                    {replying && (
                        <CommentForm
                            issueID={issueID}
                            parentId={comment.id}
                            autoFocus
                            placeholder={`Ответ для ${name}...`}
                            onCancel={() => setReplying(false)}
                            onDone={() => {
                                setReplying(false);
                                onChanged();
                            }}
                        />
                    )}
                </div>
            </div>
            {replies.length > 0 && (
                <div className={depth < MAX_INDENT_DEPTH ? 'comment-replies' : 'comment-replies flat'}>
                    {replies.map(reply => (
                        <CommentItem
                            key={reply.id}
                            comment={reply}
                            childrenMap={childrenMap}
                            depth={depth + 1}
                            issueID={issueID}
                            onChanged={onChanged}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function CommentsSection({ issueID, comments, onChanged }) {
    // parent_id пустой (или родитель не найден) — корневой комментарий
    const childrenMap = useMemo(() => {
        const ids = new Set(comments.map(c => c.id));
        const map = {};
        comments.forEach(c => {
            const parent = c.parent_id && ids.has(c.parent_id) ? c.parent_id : 0;
            (map[parent] = map[parent] || []).push(c);
        });
        return map;
    }, [comments]);

    const roots = childrenMap[0] || [];

    return (
        <div className="comments">
            <Divider orientation="left" plain>
                Комментарии ({comments.length})
            </Divider>
            {roots.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Комментариев пока нет. Будьте первым!" />
            ) : (
                <div className="comment-list">
                    {roots.map(comment => (
                        <CommentItem
                            key={comment.id}
                            comment={comment}
                            childrenMap={childrenMap}
                            depth={0}
                            issueID={issueID}
                            onChanged={onChanged}
                        />
                    ))}
                </div>
            )}
            <CommentForm issueID={issueID} onDone={onChanged} />
        </div>
    );
}
