export const tokenUtils = {
  getToken: (): string | null => localStorage.getItem('token'),
  setToken: (token: string, expiresIn: number) => {
    localStorage.setItem('token', token);
    localStorage.setItem('token_expires_at', String(Date.now() + expiresIn * 1000));
  },
  removeToken: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('token_expires_at');
    localStorage.removeItem('user');
  },
  isTokenExpired: (): boolean => {
    const expiresAt = localStorage.getItem('token_expires_at');
    if (!expiresAt) return true;
    return Date.now() > parseInt(expiresAt) - 60 * 1000;
  },
  isLoggedIn: (): boolean => {
    const token = localStorage.getItem('token');
    return !!token && !tokenUtils.isTokenExpired();
  },
};
