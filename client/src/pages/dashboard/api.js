import { api } from '../../lib/api';

export const adminGet = (path) => api(`/admin${path}`);
export const adminSend = (method, path, body) => api(`/admin${path}`, { method, body });
export const adminDelete = (path) => api(`/admin${path}`, { method: 'DELETE' });
