import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('medislot_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    return localStorage.getItem('medislot_token') || null;
  });

  const role = user?.role || null;

  function login(userData, authToken) {
    setUser(userData);
    setToken(authToken);
    localStorage.setItem('medislot_user', JSON.stringify(userData));
    localStorage.setItem('medislot_token', authToken);
  }

  function logout() {
    setUser(null);
    setToken(null);
    localStorage.removeItem('medislot_user');
    localStorage.removeItem('medislot_token');
  }

  return (
    <AuthContext.Provider value={{ user, token, role, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
