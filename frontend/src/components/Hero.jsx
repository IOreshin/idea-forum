import { Button } from 'antd';
import { MessageOutlined, PlusOutlined } from '@ant-design/icons';

export default function Hero({ issuesCount, onCreate }) {
    return (
        <div className="hero-section">
            <div className="hero-container">
                <div className="hero-content">
                    <h1 className="hero-title">Ваши идеи — наше развитие</h1>
                    <p className="hero-subtitle">
                        Делитесь своими предложениями, голосуйте за важные улучшения и следите за процессом разработки в реальном времени.
                    </p>
                    <Button
                        type="primary"
                        size="large"
                        icon={<PlusOutlined />}
                        className="hero-cta-btn"
                        onClick={onCreate}
                    >
                        Предложить идею
                    </Button>
                </div>

                <div className="hero-stats">
                    <div className="stat-card">
                        <MessageOutlined className="stat-icon" />
                        <div className="stat-info">
                            <span className="stat-value">{issuesCount || 0}</span>
                            <span className="stat-label">Всего предложений</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
