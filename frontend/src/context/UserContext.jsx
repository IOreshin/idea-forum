import { createContext, useContext, useEffect, useState } from 'react';
import { API_URL } from '../config';

const UserContext = createContext(null);
const ANONYMOUS = { username: '', isAdmin: false };

export function UserProvider({ children }) {
    const [user, setUser] = useState(ANONYMOUS);

    // Имя и права определяет backend по userinfo; здесь флаг нужен только для интерфейса
    useEffect(() => {
        const loadUser = async () => {
            try {
                const res = await fetch(`${API_URL}/api/me`);
                if (!res.ok) {
                    console.error('Ошибка запроса пользователя:', res.status);
                    return;
                }
                const { username, isAdmin } = await res.json();
                setUser({ username, isAdmin });
            } catch (error) {
                console.error('Не удалось загрузить данные пользователя:', error);
            }
        };
        loadUser();
    }, []);

    return (
        <UserContext.Provider value={user}>
            {children}
        </UserContext.Provider>
    );
}

export const useUser = () => useContext(UserContext);
