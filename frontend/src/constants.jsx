import {
    InfoCircleOutlined, PlayCircleOutlined, CloseCircleOutlined, CheckCircleOutlined,
} from '@ant-design/icons';

// key — значение, которое хранится в БД и уходит на backend
export const STATUSES = [
    { key: 'open', label: 'Открыто', color: 'blue', accent: '#1677ff', icon: <InfoCircleOutlined /> },
    { key: 'in_progress', label: 'В процессе', color: 'gold', accent: '#faad14', icon: <PlayCircleOutlined /> },
    { key: 'rejected', label: 'Отклонено', color: 'red', accent: '#ff4d4f', icon: <CloseCircleOutlined /> },
    { key: 'closed', label: 'Закрыто', color: 'green', accent: '#52c41a', icon: <CheckCircleOutlined /> },
];

const byKey = Object.fromEntries(STATUSES.map(s => [s.key, s]));
const byLabel = Object.fromEntries(STATUSES.map(s => [s.label, s]));

// Принимает и ключ ("open"), и русскую подпись ("Открыто") — на случай старых данных
export const getStatusMeta = value => byKey[value] || byLabel[value] || STATUSES[0];

export const SORT_OPTIONS = [
    { key: 'votes_count', label: 'Количество голосов' },
    { key: 'updated_at', label: 'Дата обновления' },
];

export const SEARCH_FIELDS = [
    { key: 'label', label: 'Название' },
    { key: 'description', label: 'Описание' },
    { key: 'status_label', label: 'Статус' },
    { key: 'created_by', label: 'Автор' },
];
