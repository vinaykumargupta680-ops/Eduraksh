import axios from "axios";

const BASE_API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: BASE_API_URL,
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverMessage = error?.response?.data?.message;
    if (serverMessage && typeof serverMessage === "string") {
      error.message = serverMessage;
    } else if (!error?.response) {
      error.message = `Network Error: Cannot connect to Eduraksh API (${BASE_API_URL}). Confirm the backend server is running and connected to MongoDB Atlas.`;
    }
    return Promise.reject(error);
  }
);

export default api;
