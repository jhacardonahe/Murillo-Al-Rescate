/**
 * API Configuration - Al Rescate
 * Configuración de endpoints y llamadas a n8n Webhooks
 */

// ============================================
// CONFIGURACIÓN DE ENDPOINTS
// ============================================
const API_CONFIG = {
    // Todas las llamadas pasan por el proxy local (auth JWT requerida)
    BASE_URL: '/api',

    ENDPOINTS: {
        REGISTRO:   '/registro',
        ACTUALIZAR: '/actualizar',
        CONSULTA:   '/consulta',
        BUSCAR:     '/buscar',
        FOTOS:      '/fotos',
    },

    BUSQUEDA_AVANZADA_URL: '/api/buscar',

    // Tiempo de espera máximo (ms) - 180 segundos para conexiones lentas (~1 Mbps)
    TIMEOUT: 180000,
    // Timeout específico para subida de registros con fotos (3 imágenes base64)
    UPLOAD_TIMEOUT: 180000,

    // Headers por defecto
    HEADERS: {
        'Content-Type': 'application/json'
    }
};

// ============================================
// CLASE API CLIENT
// ============================================
class APIClient {
    constructor(config) {
        this.config = config;
    }

    /**
     * Construye la URL completa del endpoint
     */
    buildURL(endpoint) {
        return `${this.config.BASE_URL}${endpoint}`;
    }

    /**
     * Realiza una petición HTTP con timeout y reintentos automáticos
     * @param {string} endpoint - Endpoint a llamar
     * @param {Object} options - Opciones de fetch
     * @param {number} retryCount - Número de reintentos restantes
     */
    async request(endpoint, options = {}, retryCount = 3) {
        const url = this.buildURL(endpoint);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.TIMEOUT);

        try {
            const authHeaders = (typeof Auth !== 'undefined') ? Auth.authHeaders() : {};
            const response = await fetch(url, {
                ...options,
                signal: controller.signal,
                headers: {
                    ...this.config.HEADERS,
                    ...authHeaders,
                    ...options.headers
                }
            });

            clearTimeout(timeoutId);

            if (response.status === 401) {
                if (typeof Auth !== 'undefined') Auth.handleExpired();
                throw new Error('Sesión expirada');
            }

            if (!response.ok) {
                throw new Error(`HTTP Error: ${response.status} - ${response.statusText}`);
            }

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }

            return await response.text();

        } catch (error) {
            clearTimeout(timeoutId);

            // Errores que ameritan reintento
            const isRetryable = error.name === 'AbortError' ||
                               error.message.includes('network') ||
                               error.message.includes('fetch') ||
                               error.name === 'TypeError';

            if (isRetryable && retryCount > 0) {
                // Backoff exponencial: 1s, 2s, 4s
                const delay = Math.pow(2, 3 - retryCount) * 1000;
                console.log(`Reintentando en ${delay/1000}s... (${retryCount} intentos restantes)`);

                // Notificar al usuario del reintento
                if (window.showToast) {
                    showToast(`Conexión lenta, reintentando... (${retryCount} intentos restantes)`, 'warning', 2000);
                }

                await this.sleep(delay);
                return this.request(endpoint, options, retryCount - 1);
            }

            if (error.name === 'AbortError') {
                throw new Error('La solicitud ha excedido el tiempo de espera. Por favor intente de nuevo.');
            }

            throw error;
        }
    }

    /**
     * Función auxiliar para esperar
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Realiza un POST con seguimiento real de progreso de subida (upload).
     * Necesario porque fetch() no expone ProgressEvent en el upload.
     * @param {string} endpoint
     * @param {Object} body - se serializa con JSON.stringify
     * @param {(info:{percent:number,loaded:number,total:number,elapsedMs:number})=>void} onProgress
     */
    requestWithUploadProgress(endpoint, body, onProgress) {
        return new Promise((resolve, reject) => {
            const url = this.buildURL(endpoint);
            const xhr = new XMLHttpRequest();
            const start = Date.now();
            const payload = JSON.stringify(body);
            const totalBytes = (typeof Blob !== 'undefined') ? new Blob([payload]).size : payload.length;

            xhr.open('POST', url, true);
            xhr.timeout = this.config.UPLOAD_TIMEOUT;
            xhr.setRequestHeader('Content-Type', 'application/json');

            const authHeaders = (typeof Auth !== 'undefined') ? Auth.authHeaders() : {};
            Object.entries(authHeaders).forEach(([k, v]) => xhr.setRequestHeader(k, v));

            // Reportar inicio
            if (typeof onProgress === 'function') {
                onProgress({ percent: 0, loaded: 0, total: totalBytes, elapsedMs: 0 });
            }

            xhr.upload.onprogress = (ev) => {
                if (typeof onProgress !== 'function') return;
                const total = ev.lengthComputable ? ev.total : totalBytes;
                const loaded = ev.loaded || 0;
                const percent = total > 0 ? Math.min(100, Math.round((loaded * 100) / total)) : 0;
                onProgress({ percent, loaded, total, elapsedMs: Date.now() - start });
            };

            xhr.upload.onload = () => {
                if (typeof onProgress === 'function') {
                    onProgress({ percent: 100, loaded: totalBytes, total: totalBytes, elapsedMs: Date.now() - start, waiting: true });
                }
            };

            xhr.onload = () => {
                if (xhr.status === 401) {
                    if (typeof Auth !== 'undefined') Auth.handleExpired();
                    return reject(new Error('Sesión expirada'));
                }
                if (xhr.status < 200 || xhr.status >= 300) {
                    return reject(new Error(`HTTP Error: ${xhr.status} - ${xhr.statusText}`));
                }
                const ct = xhr.getResponseHeader('content-type') || '';
                if (ct.includes('application/json')) {
                    try { resolve(JSON.parse(xhr.responseText || 'null')); }
                    catch (e) { reject(new Error('Respuesta JSON inválida')); }
                } else {
                    resolve(xhr.responseText);
                }
            };

            xhr.onerror   = () => reject(new Error('Error de red durante la subida'));
            xhr.ontimeout = () => reject(new Error(`La subida excedió el tiempo límite (${this.config.UPLOAD_TIMEOUT / 1000}s)`));
            xhr.onabort   = () => reject(new Error('Subida cancelada'));

            xhr.send(payload);
        });
    }

    /**
     * POST - Registrar nueva mascota
     * @param {Object} data
     * @param {Function} [onProgress] - callback de progreso de subida
     */
    async registrarMascota(data, onProgress) {
        if (typeof onProgress === 'function') {
            return this.requestWithUploadProgress(this.config.ENDPOINTS.REGISTRO, data, onProgress);
        }
        return this.request(this.config.ENDPOINTS.REGISTRO, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * POST - Actualizar mascota existente (via proxy con auth)
     * @param {Object} data
     * @param {Function} [onProgress] - callback de progreso de subida
     */
    async actualizarMascota(data, onProgress) {
        if (typeof onProgress === 'function') {
            return this.requestWithUploadProgress(this.config.ENDPOINTS.ACTUALIZAR, data, onProgress);
        }
        return this.request(this.config.ENDPOINTS.ACTUALIZAR, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * POST - Actualizar solo las fotos de una mascota (via proxy con auth)
     * @param {Object} data - { id, fotos: {...} }
     */
    async actualizarFotos(data) {
        return this.request(this.config.ENDPOINTS.FOTOS, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * GET - Obtener lista de mascotas
     */
    async listarMascotas() {
        return this.request(this.config.ENDPOINTS.CONSULTA, {
            method: 'GET'
        });
    }

    /**
     * GET - Buscar mascota por término
     */
    async buscarMascota(termino) {
        const params = new URLSearchParams({ q: termino });
        return this.request(`${this.config.ENDPOINTS.BUSCAR}?${params}`, {
            method: 'GET'
        });
    }

    /**
     * POST - Búsqueda avanzada con filtros
     * Usa un webhook separado para búsquedas complejas
     */
    async busquedaAvanzada(filtros) {
        const url = this.config.BUSQUEDA_AVANZADA_URL;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.TIMEOUT);

        // Filtrar solo campos con valor (no vacíos)
        const filtrosLimpios = Object.fromEntries(
            Object.entries(filtros).filter(([_, v]) => v !== '' && v !== null && v !== undefined)
        );
        console.log('Filtros limpios enviados:', filtrosLimpios);

        const authHeaders = (typeof Auth !== 'undefined') ? Auth.authHeaders() : {};
        try {
            const response = await fetch(url, {
                method: 'POST',
                signal: controller.signal,
                headers: { ...this.config.HEADERS, ...authHeaders },
                body: JSON.stringify(filtrosLimpios)
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP Error: ${response.status} - ${response.statusText}`);
            }

            const data = await response.json();
            console.log('Respuesta cruda del servidor:', data);
            // Si es array, devolverlo; si es objeto único, envolverlo en array
            if (Array.isArray(data)) {
                return data;
            } else if (data && typeof data === 'object' && data.ID) {
                return [data]; // Envolver objeto único en array
            } else if (data && data.data) {
                return Array.isArray(data.data) ? data.data : [data.data];
            }
            return [];

        } catch (error) {
            clearTimeout(timeoutId);

            if (error.name === 'AbortError') {
                throw new Error('La solicitud ha excedido el tiempo de espera');
            }

            throw error;
        }
    }
}

// ============================================
// INSTANCIA GLOBAL DEL API CLIENT
// ============================================
const api = new APIClient(API_CONFIG);

// ============================================
// FUNCIONES DE UTILIDAD PARA IMÁGENES
// ============================================

/**
 * Comprime una imagen antes de enviarla
 * @param {File} file - Archivo de imagen
 * @param {Object} options - Opciones de compresión
 * @returns {Promise<string>} - Imagen en base64 comprimida
 */
async function compressImage(file, options = {}) {
    const {
        maxWidth = 800,
        maxHeight = 800,
        quality = 0.7,
        type = 'image/jpeg'
    } = options;

    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            const img = new Image();

            img.onload = () => {
                // Calcular dimensiones manteniendo proporción
                let { width, height } = img;

                if (width > maxWidth) {
                    height = (height * maxWidth) / width;
                    width = maxWidth;
                }

                if (height > maxHeight) {
                    width = (width * maxHeight) / height;
                    height = maxHeight;
                }

                // Crear canvas para redimensionar
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Convertir a base64
                const base64 = canvas.toDataURL(type, quality);
                resolve(base64);
            };

            img.onerror = () => reject(new Error('Error al cargar la imagen'));
            img.src = event.target.result;
        };

        reader.onerror = () => reject(new Error('Error al leer el archivo'));
        reader.readAsDataURL(file);
    });
}

/**
 * Comprime una imagen y la convierte a base64 JPEG
 * @param {File|null|undefined} file - Archivo de imagen del input
 * @param {number} maxWidth - Ancho máximo (default: 800)
 * @param {number} quality - Calidad JPEG de 0 a 1 (default: 0.75)
 * @returns {Promise<string|null>} - Base64 string o null si no hay archivo
 */
async function comprimirImagen(file, maxWidth = 800, quality = 0.75) {
    // Si file es null o undefined, retorna null sin error
    if (!file) {
        return null;
    }

    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            const img = new Image();

            img.onload = () => {
                // Calcular nuevas dimensiones manteniendo proporción
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                // Crear canvas para redimensionar y comprimir
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Convertir a base64 JPEG con la calidad indicada
                const base64 = canvas.toDataURL('image/jpeg', quality);
                resolve(base64);
            };

            img.onerror = () => reject(new Error('Error al cargar la imagen'));
            img.src = event.target.result;
        };

        reader.onerror = () => reject(new Error('Error al leer el archivo'));
        reader.readAsDataURL(file);
    });
}

/**
 * Valida el tamaño máximo del archivo
 * @param {File} file - Archivo a validar
 * @param {number} maxSizeMB - Tamaño máximo en MB
 * @returns {boolean}
 */
function validateFileSize(file, maxSizeMB = 5) {
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    return file.size <= maxSizeBytes;
}

/**
 * Valida el tipo de archivo
 * @param {File} file - Archivo a validar
 * @returns {boolean}
 */
function validateFileType(file) {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    return validTypes.includes(file.type);
}

// ============================================
// FUNCIONES DE NOTIFICACIÓN (TOAST)
// ============================================

/**
 * Muestra una notificación toast
 * @param {string} message - Mensaje a mostrar
 * @param {string} type - Tipo: 'success', 'error', 'warning', 'info'
 * @param {number} duration - Duración en ms
 */
function showToast(message, type = 'info', duration = 4000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');

    const colors = {
        success: '#10b981',
        error: '#ef4444',
        warning: '#f59e0b',
        info: '#3b82f6'
    };

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    toast.style.cssText = `
        background-color: ${colors[type]};
        color: white;
        padding: 12px 16px;
        border-radius: 8px;
        box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
        display: flex;
        align-items: center;
        gap: 12px;
        font-weight: 500;
    `;
    toast.className = 'toast';
    toast.innerHTML = `
        <span style="font-size: 1.25rem;">${icons[type]}</span>
        <span>${message}</span>
    `;

    container.appendChild(toast);

    // Auto-eliminar
    setTimeout(() => {
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// ============================================
// FUNCIONES DE ESTADO DE BOTONES
// ============================================

/**
 * Establece un botón en estado de carga
 * @param {string} buttonId - ID del botón
 * @param {boolean} loading - Estado de carga
 * @param {string} originalText - Texto original del botón
 */
function setButtonLoading(buttonId, loading, originalText = '') {
    const button = document.getElementById(buttonId);
    if (!button) return;

    if (loading) {
        button.classList.add('loading');
        button.disabled = true;
        button.dataset.originalText = button.innerHTML;
    } else {
        button.classList.remove('loading');
        button.disabled = false;
        if (button.dataset.originalText) {
            button.innerHTML = button.dataset.originalText;
        }
    }
}

// Exportar para uso global
window.API_CONFIG = API_CONFIG;
window.api = api;
window.compressImage = compressImage;
window.comprimirImagen = comprimirImagen;
window.validateFileSize = validateFileSize;
window.validateFileType = validateFileType;
window.showToast = showToast;
window.setButtonLoading = setButtonLoading;
