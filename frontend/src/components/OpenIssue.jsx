import { useCallback, useEffect, useState } from 'react';
import {
    Button, Carousel, Divider, Image, Modal, Popconfirm, Result, Select, Skeleton, Tag, Upload, message,
} from 'antd';
import { DeleteOutlined, LikeFilled, LikeOutlined, UploadOutlined } from '@ant-design/icons';
import { api, attachmentUrl } from '../api';
import { STATUSES, getStatusMeta } from '../constants';
import { formatDate } from '../utils';
import { useUser } from '../context/UserContext';
import CommentsSection from './Comments';

export default function OpenIssue({ issueID, onClose, onChanged }) {
    const { username, isAdmin } = useUser();

    const [details, setDetails] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [voting, setVoting] = useState(false);

    const loadDetails = useCallback(async () => {
        if (!issueID) return;
        try {
            const res = await api.getIssueDetails(issueID, username);
            setDetails(res);
            setLoadError(false);
        } catch {
            setLoadError(true);
        }
    }, [issueID, username]);

    useEffect(() => {
        setDetails(null);
        setLoadError(false);
        loadDetails();
    }, [loadDetails]);

    // Обновить и окно, и счётчики в колонках
    const refresh = () => {
        loadDetails();
        onChanged();
    };

    const handleDeleteIssue = async () => {
        try {
            await api.deleteIssue(details.id);
            onClose();
            onChanged();
        } catch {
            message.error('Не удалось удалить идею');
        }
    };

    const handleStatusUpdate = async status => {
        try {
            await api.updateStatus(issueID, status);
            refresh();
        } catch {
            message.error('Не удалось изменить статус');
        }
    };

    const handleVote = async () => {
        if (voting || !details) return;

        setVoting(true);
        try {
            if (details.voted_by_user) await api.deleteVote(Number(issueID), username);
            else await api.addVote(Number(issueID), username);
            refresh();
        } catch {
            message.error('Не удалось сохранить голос');
        } finally {
            setVoting(false);
        }
    };

    const handleAddAttachment = async file => {
        try {
            await api.addAttachment(details.id, file);
            message.success('Изображение загружено');
            refresh();
        } catch (e) {
            message.error(`Не удалось загрузить изображение: ${e.message}`);
        }
    };

    const handleDeleteAttachment = async id => {
        try {
            await api.deleteAttachment(details.id, id);
            refresh();
        } catch {
            message.error('Не удалось удалить файл');
        }
    };

    const statusMeta = details ? getStatusMeta(details.status) : null;
    const attachments = details?.attachments || [];
    const canUpload = !!details && (isAdmin || (!!username && details.created_by === username));

    return (
        <Modal open={!!issueID} onCancel={onClose} footer={null} width={720} className="open-issue-modal">
            {loadError ? (
                <Result
                    status="warning"
                    title="Не удалось загрузить идею"
                    extra={<Button onClick={loadDetails}>Повторить</Button>}
                />
            ) : !details ? (
                <Skeleton active paragraph={{ rows: 6 }} />
            ) : (
                <div>
                    <div className="open-issue-topbar">
                        <Tag color={statusMeta.color} icon={statusMeta.icon}>{statusMeta.label}</Tag>
                        <Button
                            type={details.voted_by_user ? 'primary' : 'default'}
                            icon={details.voted_by_user ? <LikeFilled /> : <LikeOutlined />}
                            loading={voting}
                            onClick={handleVote}
                        >
                            {details.votes_count ?? 0}
                        </Button>
                    </div>

                    <h2 className="open-issue-title">{details.label}</h2>
                    <div className="open-issue-meta">
                        <span>#{details.id}</span>
                        <span>Автор: {details.created_by}</span>
                        <span>Создано: {formatDate(details.created_at)}</span>
                        <span>Обновлено: {formatDate(details.updated_at)}</span>
                    </div>

                    <div className="open-issue-desc">{details.description}</div>

                    <div className="open-issue-actions">
                        <div className="open-issue-status">
                            <span>Статус</span>
                            {isAdmin ? (
                                <Select
                                    value={statusMeta.key}
                                    onChange={handleStatusUpdate}
                                    style={{ minWidth: 180 }}
                                    options={STATUSES.map(s => ({ value: s.key, label: s.label }))}
                                />
                            ) : (
                                <Tag color={statusMeta.color} icon={statusMeta.icon}>{statusMeta.label}</Tag>
                            )}
                        </div>
                        {canUpload && (
                            <Upload
                                accept=".png,.jpg,.jpeg,.gif,.webp"
                                showUploadList={false}
                                beforeUpload={file => {
                                    handleAddAttachment(file);
                                    return Upload.LIST_IGNORE;
                                }}
                            >
                                <Button icon={<UploadOutlined />}>Загрузить изображение</Button>
                            </Upload>
                        )}
                    </div>

                    {isAdmin && (
                        <div className="open-issue-status">
                            <span>Удалить?</span>
                            <Popconfirm
                                title="Удалить запись?"
                                description="Идея будет удалена без возможности восстановления!"
                                okText="Удалить"
                                cancelText="Отмена"
                                onConfirm={handleDeleteIssue}
                            >
                                <Button type="text" size="small" danger icon={<DeleteOutlined />}>
                                    Удалить
                                </Button>
                            </Popconfirm>
                        </div>
                    )}

                    {attachments.length > 0 && (
                        <div>
                            <Divider orientation="left" plain>
                                Прикреплённые файлы ({attachments.length})
                            </Divider>
                            <Carousel arrows className="attachments-carousel">
                                {attachments.map(att => (
                                    <div key={att.id}>
                                        <div className="attachment-slide">
                                            <Image
                                                src={attachmentUrl(att.filename)}
                                                alt={att.filename}
                                                className="attachment-image"
                                                rootClassName="attachment-image-root"
                                            />
                                            {isAdmin && (
                                                <Popconfirm
                                                    title="Удалить?"
                                                    description="Файл будет удалён без возможности восстановления!"
                                                    okText="Удалить"
                                                    cancelText="Отмена"
                                                    onConfirm={() => handleDeleteAttachment(att.id)}
                                                >
                                                    <Button size="small" danger icon={<DeleteOutlined />} className="image-button">
                                                        Удалить
                                                    </Button>
                                                </Popconfirm>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </Carousel>
                        </div>
                    )}

                    <CommentsSection issueID={issueID} comments={details.comments || []} onChanged={refresh} />
                </div>
            )}
        </Modal>
    );
}
