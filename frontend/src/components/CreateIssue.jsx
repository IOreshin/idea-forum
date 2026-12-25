import { useEffect, useState } from 'react';
import { Input, Modal, message } from 'antd';
import { api } from '../api';
import { useUser } from '../context/UserContext';

export default function CreateIssue({ open, onClose, onCreated }) {
    const { username } = useUser();
    const [saving, setSaving] = useState(false);
    const [label, setLabel] = useState('');
    const [description, setDescription] = useState('');
    const [labelError, setLabelError] = useState(false);
    const [descriptionError, setDescriptionError] = useState(false);

    // Сбрасываем форму при закрытии
    useEffect(() => {
        if (!open) {
            setLabel('');
            setDescription('');
            setLabelError(false);
            setDescriptionError(false);
        }
    }, [open]);

    const handleOk = async () => {
        const l = label.trim();
        const d = description.trim();
        setLabelError(!l);
        setDescriptionError(!d);
        if (!l || !d) return;

        if (!username) return;

        setSaving(true);
        try {
            await api.createIssue(l, d, username);
            message.success('Идея добавлена');
            onCreated();
            onClose();
        } catch {
            message.error('Не удалось создать идею');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            open={open}
            onCancel={onClose}
            onOk={handleOk}
            confirmLoading={saving}
            className="issues-modal"
            okText="Предложить идею"
            cancelText="Отменить"
            title="Новая идея"
        >
            <h1>Название {labelError && <span className="issues-required">(обязательное поле)</span>}</h1>
            <Input
                placeholder="Кратко опишите идею"
                status={labelError ? 'error' : undefined}
                maxLength={100}
                showCount
                onChange={e => {
                    setLabel(e.target.value);
                    if (e.target.value.trim()) setLabelError(false);
                }}
                value={label}
            />
            <h1>Описание {descriptionError && <span className="issues-required">(обязательное поле)</span>}</h1>
            <Input.TextArea
                placeholder="Расскажите подробнее: какую проблему решает идея и как это должно работать"
                status={descriptionError ? 'error' : undefined}
                maxLength={1000}
                showCount
                onChange={e => {
                    setDescription(e.target.value);
                    if (e.target.value.trim()) setDescriptionError(false);
                }}
                value={description}
                rows={6}
                style={{ marginBottom: '1.25rem' }}
            />
        </Modal>
    );
}
