import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Use your machine's LAN IP for physical device testing
// You can find this in the expo start output: exp://192.168.151.96:8081
const API_BASE_URL = 'https://terrarun-backend.onrender.com';

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
    }
});

// Add auth token to requests
api.interceptors.request.use(async (config) => {
    const token = await AsyncStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export const authAPI = {
    signup: async (email, username, password) => {
        const response = await api.post('/api/auth/signup', { email, username, password });
        if (response.data.access_token) {
            await AsyncStorage.setItem('token', response.data.access_token);
        }
        return response;
    },
    login: async (email, password) => {
        const response = await api.post('/api/auth/login', { email, password });
        if (response.data.access_token) {
            await AsyncStorage.setItem('token', response.data.access_token);
        }
        return response;
    },
    googleLogin: async (token) => {
        const response = await api.post('/api/auth/google', { token });
        if (response.data.access_token) {
            await AsyncStorage.setItem('token', response.data.access_token);
        }
        return response;
    },
    me: () => api.get('/api/auth/me'),
    updateProfile: (data) => api.put('/api/users/profile', data),
    logout: async () => {
        await AsyncStorage.removeItem('token');
    },
};

export const runAPI = {
    startRun: () => api.post('/api/runs/start'),
    updateLocation: (runId, coordinate) =>
        api.post(`/api/runs/${runId}/location`, coordinate),
    stopRun: (runId) => api.post(`/api/runs/${runId}/stop`),
    getHistory: () => api.get('/api/runs/history')
};

export const territoryAPI = {
    getMap: (params) => api.get('/api/territory/map', { params }),
    getStats: () => api.get('/api/territory/stats'),
    getTileDetails: (tileId) => api.get(`/api/territory/tile/${tileId}`),
};

export const squadAPI = {
    getSquads: () => api.get('/api/squads'),
    createSquad: (data) => api.post('/api/squads', data),
    joinSquad: (squadId) => api.post(`/api/squads/${squadId}/join`)
};

export default api;
