import React, { createContext, useContext, useState, type ReactNode } from 'react';
import { globalSocket } from './SafetyContext';

interface User {
  id: string;
  name: string;
  email: string;
  token: string;
  isDriver: boolean;
  isExamRideAccount?: boolean;
}

interface AuthContextType {
  user: User | null;
  login: (userData: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: () => {},
  logout: () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const token = localStorage.getItem('safepath_token');
      const profile = localStorage.getItem('safepath_user');
      if (!token || !profile || token === 'demo-jwt-token') return null;
      return { ...JSON.parse(profile), token };
    } catch { return null; }
  });

  const login = (userData: User) => {
    const { token, ...profile } = userData;
    localStorage.setItem('safepath_token', token);
    localStorage.setItem('safepath_user', JSON.stringify(profile));
    setUser(userData);
  };
  const logout = () => {
    globalSocket.disconnect();
    localStorage.removeItem('safepath_token');
    localStorage.removeItem('safepath_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
