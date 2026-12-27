import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken, clearToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [permissoes, setPermissoes] = useState(new Set());
  const [carregando, setCarregando] = useState(true);

  const carregarPermissoes = useCallback(async (perfilId) => {
    try {
      const resp = await api.get(`/perfis/${perfilId}/permissoes`);
      setPermissoes(new Set(resp.permissoes.filter((p) => p.permitido).map((p) => p.chave)));
    } catch {
      setPermissoes(new Set());
    }
  }, []);

  useEffect(() => {
    (async () => {
      if (getToken()) {
        try {
          const { usuario: u } = await api.get('/auth/me');
          setUsuario(u);
          await carregarPermissoes(u.perfil_id);
        } catch {
          clearToken();
          setUsuario(null);
        }
      }
      setCarregando(false);
    })();
  }, [carregarPermissoes]);

  const login = useCallback(
    async (login, senha) => {
      const resp = await api.post('/auth/login', { login, senha });
      setToken(resp.token);
      setUsuario(resp.usuario);
      await carregarPermissoes(resp.usuario.perfil_id);
    },
    [carregarPermissoes]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // mesmo se a chamada falhar, limpamos o estado local
    }
    clearToken();
    setUsuario(null);
    setPermissoes(new Set());
  }, []);

  const temPermissao = useCallback((chave) => permissoes.has(chave), [permissoes]);

  return (
    <AuthContext.Provider value={{ usuario, carregando, login, logout, temPermissao }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return ctx;
}
