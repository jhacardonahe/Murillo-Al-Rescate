/**
 * Forms Handler - Al Rescate
 * Lógica de formularios, navegación y manejo de datos
 */

// ============================================
// HELPERS DE IMAGEN
// ============================================

/**
 * Convierte una URL de Google Drive a una URL utilizable como src de <img>.
 * Acepta formatos como:
 *   https://drive.google.com/file/d/FILE_ID/view?usp=drive_link
 *   https://drive.google.com/open?id=FILE_ID
 *   https://drive.google.com/uc?id=FILE_ID
 * Si no es una URL de Drive, devuelve el valor tal cual.
 */
// Cache-buster que se incrementa al actualizar fotos para que el navegador
// no muestre la imagen anterior en cache cuando la URL de Drive no cambia.
let fotosVersion = 0;

function resolverUrlFoto(url) {
    if (!url || typeof url !== 'string') return '';

    let resolved = url;
    if (url.includes('drive.google.com')) {
        let id = '';
        const matchFile = url.match(/\/file\/d\/([^/?#]+)/);
        if (matchFile) {
            id = matchFile[1];
        } else {
            const matchId = url.match(/[?&]id=([^&]+)/);
            if (matchId) id = matchId[1];
        }
        if (id) resolved = `https://drive.google.com/thumbnail?id=${id}&sz=w1000`;
    }

    if (fotosVersion > 0) {
        resolved += (resolved.includes('?') ? '&' : '?') + `_v=${fotosVersion}`;
    }
    return resolved;
}

// ============================================
// GENERADOR DE ID
// ============================================

/**
 * Genera un ID único para la mascota
 * Formato: MAR-P-20240408-0731 (P para perro, G para gato)
 * @param {string} especie - 'perro' o 'gato'
 * @returns {string} - ID generado
 */
function generarID(especie) {
    const prefijo = 'MAR';
    const tipoEspecie = especie === 'perro' ? 'P' : 'G';

    // Fecha actual en formato YYYYMMDD
    const fecha = new Date();
    const año = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    const fechaFormato = `${año}${mes}${dia}`;

    // Sufijo aleatorio de 4 dígitos
    const sufijo = String(Math.floor(Math.random() * 10000)).padStart(4, '0');

    return `${prefijo}-${tipoEspecie}-${fechaFormato}-${sufijo}`;
}

// ============================================
// INICIALIZACIÓN
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initializeForms();
    setTodayDate();
});

/**
 * Inicializa los event listeners de los formularios
 */
function initializeForms() {
    // Formulario de registro
    const formRegistro = document.getElementById('form-registro');
    if (formRegistro) {
        formRegistro.addEventListener('submit', handleRegistro);
    }

    // Formulario de actualización
    const formActualizar = document.getElementById('form-actualizar');
    if (formActualizar) {
        formActualizar.addEventListener('submit', handleActualizacion);
    }

    // Búsqueda con Enter
    const inputBuscar = document.getElementById('buscar-termino');
    if (inputBuscar) {
        inputBuscar.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                buscarMascota();
            }
        });
    }
}

/**
 * Establece la fecha actual en el campo de fecha
 */
function setTodayDate() {
    const fechaInput = document.getElementById('fecha');
    if (fechaInput) {
        const today = new Date().toISOString().split('T')[0];
        fechaInput.value = today;
    }
}

// ============================================
// NAVEGACIÓN ENTRE MÓDULOS
// ============================================

/**
 * Muestra un módulo y oculta los demás
 * @param {string} moduleName - Nombre del módulo
 */
function showModule(moduleName) {
    // Ocultar todos los módulos
    document.querySelectorAll('.module-section').forEach(section => {
        section.classList.add('hidden');
    });

    // Mostrar el módulo seleccionado
    const module = document.getElementById(`modulo-${moduleName}`);
    if (module) {
        module.classList.remove('hidden');
    }

    // Actualizar navegación activa
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    const activeBtn = document.getElementById(`nav-${moduleName}`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }

    // Cerrar menú móvil
    const mobileMenu = document.getElementById('mobile-menu');
    if (mobileMenu) {
        mobileMenu.classList.add('hidden');
    }

    // El módulo de consulta ahora es el buscador avanzado
    // No se cargan datos automáticamente
}

/**
 * Toggle del menú móvil
 */
function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu');
    if (menu) {
        menu.classList.toggle('hidden');
    }
}

// ============================================
// TOGGLE CAMPOS DEL TUTOR
// ============================================

/**
 * Muestra u oculta los campos del tutor según la situación de la mascota
 */
function toggleCamposTutor() {
    const situacion = document.getElementById('situacion_mascota').value;
    const seccionTutor = document.getElementById('seccion-tutor');
    const tutorNombre = document.getElementById('tutor_nombre');
    const tutorTelefono = document.getElementById('tutor_telefono');

    // Mostrar datos del tutor si es hogar de paso o hogar permanente
    if (situacion === 'hogar_de_paso' || situacion === 'hogar_permanente') {
        // Mostrar sección y hacer campos requeridos
        seccionTutor.classList.remove('hidden');
        if (tutorNombre) tutorNombre.setAttribute('required', '');
        if (tutorTelefono) tutorTelefono.setAttribute('required', '');
    } else {
        // Ocultar sección y quitar required
        seccionTutor.classList.add('hidden');
        if (tutorNombre) {
            tutorNombre.removeAttribute('required');
            tutorNombre.value = '';
        }
        if (tutorTelefono) {
            tutorTelefono.removeAttribute('required');
            tutorTelefono.value = '';
        }
        // Limpiar ubicación también
        const tutorUbicacion = document.getElementById('tutor_ubicacion');
        if (tutorUbicacion) tutorUbicacion.value = '';
    }
}

/**
 * Resetea los campos del tutor al estado inicial
 */
function resetCamposTutor() {
    const seccionTutor = document.getElementById('seccion-tutor');
    const tutorNombre = document.getElementById('tutor_nombre');
    const tutorTelefono = document.getElementById('tutor_telefono');
    const tutorUbicacion = document.getElementById('tutor_ubicacion');

    // Ocultar sección
    if (seccionTutor) seccionTutor.classList.add('hidden');

    // Limpiar valores y quitar required
    if (tutorNombre) {
        tutorNombre.value = '';
        tutorNombre.removeAttribute('required');
    }
    if (tutorTelefono) {
        tutorTelefono.value = '';
        tutorTelefono.removeAttribute('required');
    }
    if (tutorUbicacion) tutorUbicacion.value = '';
}

// ============================================
// MÓDULO 1: REGISTRO
// ============================================

/**
 * Muestra mensaje de progreso durante el registro
 */
function showProgress(message) {
    const progressEl = document.getElementById('registro-progress');
    if (progressEl) {
        const textEl = progressEl.querySelector('span');
        if (textEl) {
            textEl.textContent = message;
        }
        progressEl.classList.remove('hidden');
    }
}

/**
 * Oculta el mensaje de progreso
 */
function hideProgress() {
    const progressEl = document.getElementById('registro-progress');
    if (progressEl) {
        progressEl.classList.add('hidden');
    }
}

/**
 * Maneja el envío del formulario de registro
 */
async function handleRegistro(e) {
    e.preventDefault();

    const form = e.target;
    const submitBtn = document.getElementById('btn-registrar');

    // Validar formulario
    if (!validateForm(form)) {
        showToast('Por favor complete todos los campos obligatorios', 'warning');
        return;
    }

    setButtonLoading('btn-registrar', true);

    try {
        // Paso 1: Preparar datos
        showProgress('Preparando datos del formulario...');
        await new Promise(r => setTimeout(r, 300));

        // Obtener especie seleccionada
        const especie = document.getElementById('especie').value;

        // Generar ID único
        const mascotaID = generarID(especie);

        // Paso 2: Procesar imágenes si existen
        const tieneImagenes = ['foto_frontal', 'foto_lateral', 'foto_superior'].some(id => {
            const input = document.getElementById(id);
            return input && input.files.length > 0;
        });
        if (tieneImagenes) {
            showProgress('Procesando imágenes... (esto puede tomar unos segundos)');
        }

        // Recopilar datos del formulario
        const formData = await collectFormData(form);

        // Agregar el ID generado a los datos
        formData.id = mascotaID;

        // Paso 3: Enviar al servidor (con progreso real de upload)
        showProgress('Conectando con el servidor...');

        const fmtMB = (b) => (b / (1024 * 1024)).toFixed(2);
        const onProgress = (info) => {
            const elapsed = Math.round(info.elapsedMs / 1000);
            if (info.waiting) {
                showProgress(`Subida completa (${fmtMB(info.total)} MB en ${elapsed}s). Esperando confirmación del servidor...`);
            } else {
                showProgress(`Subiendo fotos: ${info.percent}% — ${fmtMB(info.loaded)} / ${fmtMB(info.total)} MB · ${elapsed}s`);
            }
        };

        // Enviar al webhook con seguimiento de subida
        const response = await api.registrarMascota(formData, onProgress);

        hideProgress();
        showToast('¡Mascota registrada exitosamente!', 'success');
        form.reset();
        setTodayDate();
        resetImagePreview();
        resetVacunas();
        resetDesparasitaciones();
        resetMordeduras();
        resetCamposTutor();

    } catch (error) {
        console.error('Error al registrar:', error);
        hideProgress();
        showToast(`Error de conexión: ${error.message}`, 'error');
    } finally {
        hideProgress();
        setButtonLoading('btn-registrar', false);
    }
}

/**
 * Recopila los datos del formulario incluyendo la imagen comprimida
 */
async function collectFormData(form) {
    const formData = new FormData(form);
    const data = {};

    // Campos de texto (excluir fotos)
    const fotoFields = ['foto_frontal', 'foto_lateral', 'foto_superior'];
    for (let [key, value] of formData.entries()) {
        if (!fotoFields.includes(key)) {
            data[key] = value;
        }
    }

    // Obtener esterilización
    const esterilizacion = form.querySelector('input[name="esterilizacion"]:checked');
    data.esterilizacion = esterilizacion ? esterilizacion.value : '';

    // Obtener apto para adopción
    const aptoAdopcion = form.querySelector('input[name="apto_adopcion"]:checked');
    data.apto_adopcion = aptoAdopcion ? aptoAdopcion.value : '';

    // Para cada foto: si ya fue subida individualmente, reutilizar ese resultado.
    // Si no, comprimirla ahora para enviarla con el registro.
    const subidas = window.fotosSubidas || {};
    const obtenerFoto = async (tipo) => {
        if (subidas[tipo]) {
            // Preferir URL devuelta por n8n; fallback a base64 comprimido
            return subidas[tipo].url || subidas[tipo].foto_general || subidas[tipo].base64 || null;
        }
        const file = document.getElementById(`foto_${tipo}`).files[0];
        return comprimirImagen(file);
    };

    const [fotoF, fotoL, fotoS] = await Promise.all([
        obtenerFoto('frontal'),
        obtenerFoto('lateral'),
        obtenerFoto('superior'),
    ]);

    // Asignar fotos al objeto data
    data.fotos = {};
    if (fotoF) data.fotos.frontal = fotoF;
    if (fotoL) data.fotos.lateral = fotoL;
    if (fotoS) data.fotos.superior = fotoS;

    // Mantener compatibilidad: usar foto frontal como foto principal
    if (data.fotos.frontal) {
        data.foto = data.fotos.frontal;
    }

    // Obtener vacunas
    data.vacunas = getVacunasData();

    // Obtener desparasitaciones
    data.desparasitaciones = getDesparasitacionesData();

    // Obtener mordeduras
    data.mordeduras = getMordedurasData();

    // Añadir timestamp
    data.timestamp = new Date().toISOString();

    return data;
}

/**
 * Valida que los campos obligatorios estén completos
 */
function validateForm(form) {
    const requiredFields = form.querySelectorAll('[required]');
    let isValid = true;

    requiredFields.forEach(field => {
        if (!field.value.trim()) {
            field.classList.add('border-red-500');
            isValid = false;
        } else {
            field.classList.remove('border-red-500');
        }
    });

    // Validar radio buttons de esterilización
    const esterilizacion = form.querySelector('input[name="esterilizacion"]:checked');
    if (!esterilizacion && form.querySelector('input[name="esterilizacion"]')) {
        isValid = false;
    }

    return isValid;
}

// ============================================
// PREVIEW DE IMÁGENES
// ============================================

// Estado de fotos subidas individualmente: { frontal: {url, id, nombre}, ... }
window.fotosSubidas = window.fotosSubidas || {};

/**
 * Muestra vista previa de la imagen seleccionada
 * @param {HTMLInputElement} input - El input de archivo
 * @param {string} tipo - Tipo de foto: 'frontal', 'lateral', 'superior'
 */
function previewImage(input, tipo) {
    const preview = document.getElementById(`preview-image-${tipo}`);
    const placeholder = document.getElementById(`preview-placeholder-${tipo}`);

    if (!preview || !placeholder) {
        console.error(`Elementos de preview para ${tipo} no encontrados`);
        return;
    }

    if (input.files && input.files[0]) {
        const file = input.files[0];

        // Validar
        if (!validateFileType(file)) {
            showToast('Tipo de archivo no válido', 'error');
            input.value = '';
            return;
        }

        if (!validateFileSize(file, 5)) {
            showToast('Archivo muy grande. Máximo 5MB', 'error');
            input.value = '';
            return;
        }

        const reader = new FileReader();

        reader.onload = (e) => {
            preview.src = e.target.result;
            preview.classList.remove('hidden');
            placeholder.classList.add('hidden');
        };

        reader.readAsDataURL(file);

        // Nueva selección → limpiar estado de subida previa y habilitar botón "Cargar"
        delete window.fotosSubidas[tipo];
        const btn = document.getElementById(`btn-cargar-${tipo}`);
        const btnText = document.getElementById(`btn-cargar-${tipo}-text`);
        if (btn) btn.disabled = false;
        if (btnText) btnText.textContent = '⬆ Cargar';
        resetProgressBar(tipo);
    }
}

/**
 * Resetea la barra de progreso de una foto
 */
function resetProgressBar(tipo) {
    const container = document.getElementById(`progress-${tipo}`);
    const bar = document.getElementById(`progress-bar-${tipo}`);
    const text = document.getElementById(`progress-text-${tipo}`);
    if (container) container.classList.add('hidden');
    if (bar) bar.style.width = '0%';
    if (text) text.textContent = '0%';
}

/**
 * Procesa (comprime) una foto individual y la deja lista en memoria para
 * enviarse junto al registro cuando se pulse "Registrar Mascota".
 * Muestra barra de progreso durante la compresión. No hace peticiones de red.
 * @param {string} tipo - 'frontal' | 'lateral' | 'superior'
 */
async function subirFotoIndividual(tipo) {
    const input = document.getElementById(`foto_${tipo}`);
    const btn = document.getElementById(`btn-cargar-${tipo}`);
    const btnText = document.getElementById(`btn-cargar-${tipo}-text`);
    const progressContainer = document.getElementById(`progress-${tipo}`);
    const progressBar = document.getElementById(`progress-bar-${tipo}`);
    const progressText = document.getElementById(`progress-text-${tipo}`);

    if (!input || !input.files || !input.files[0]) {
        showToast(`Seleccione primero la foto ${tipo}`, 'warning');
        return;
    }

    const file = input.files[0];

    // Animación de progreso durante la compresión (feedback visual)
    let progreso = 0;
    progressContainer.classList.remove('hidden');
    progressBar.style.width = '0%';
    progressText.textContent = '0%';
    btn.disabled = true;
    btnText.textContent = 'Procesando...';

    const tickMs = Math.max(40, Math.round(file.size / (1024 * 1024) * 120));
    const interval = setInterval(() => {
        if (progreso >= 90) return;
        progreso += 5;
        progressBar.style.width = `${progreso}%`;
        progressText.textContent = `${progreso}%`;
    }, tickMs);

    try {
        const base64 = await comprimirImagen(file);
        if (!base64) throw new Error('No se pudo comprimir la imagen');

        clearInterval(interval);
        progressBar.style.width = '100%';
        progressText.textContent = '100% - Lista ✓';
        btnText.textContent = '✓ Lista';

        // Guardar en memoria para usarla al registrar
        window.fotosSubidas[tipo] = {
            base64,
            nombre_archivo: file.name,
            tamano: file.size
        };

        showToast(`Foto ${tipo} lista. Se enviará al registrar.`, 'success', 2500);

    } catch (error) {
        clearInterval(interval);
        console.error(`Error procesando foto ${tipo}:`, error);
        showToast(`Error al procesar foto ${tipo}: ${error.message}`, 'error');
        btn.disabled = false;
        btnText.textContent = '⬆ Reintentar';
        progressBar.style.width = '0%';
        progressText.textContent = 'Error';
    }
}

/**
 * Resetea la vista previa de una imagen específica
 * @param {string} tipo - Tipo de foto: 'frontal', 'lateral', 'superior'
 */
function resetSingleImagePreview(tipo) {
    const preview = document.getElementById(`preview-image-${tipo}`);
    const placeholder = document.getElementById(`preview-placeholder-${tipo}`);
    const input = document.getElementById(`foto_${tipo}`);

    if (preview) {
        preview.src = '';
        preview.classList.add('hidden');
    }
    if (placeholder) {
        placeholder.classList.remove('hidden');
    }
    if (input) {
        input.value = '';
    }

    // Reset del botón Cargar, barra y estado de subida individual
    const btn = document.getElementById(`btn-cargar-${tipo}`);
    const btnText = document.getElementById(`btn-cargar-${tipo}-text`);
    if (btn) btn.disabled = true;
    if (btnText) btnText.textContent = '⬆ Cargar';
    resetProgressBar(tipo);
    if (window.fotosSubidas) delete window.fotosSubidas[tipo];
}

/**
 * Resetea todas las vistas previas de imágenes
 */
function resetImagePreview() {
    const tipos = ['frontal', 'lateral', 'superior'];
    tipos.forEach(tipo => resetSingleImagePreview(tipo));
}

// ============================================
// MÓDULO 2: ACTUALIZAR
// ============================================

/**
 * Busca mascotas por nombre o teléfono
 */
function irABuscar() {
    showModule('consulta');
}

async function buscarMascota() {
    const termino = document.getElementById('buscar-termino').value.trim();

    if (!termino) {
        showToast('Ingrese un término de búsqueda', 'warning');
        return;
    }

    setButtonLoading('btn-buscar', true);

    try {
        const resultados = await api.buscarMascota(termino);
        mostrarResultadosBusqueda(resultados);
    } catch (error) {
        console.error('Error en búsqueda:', error);
        showToast(`Error al buscar: ${error.message}`, 'error');
        mostrarResultadosBusqueda([]);
    } finally {
        setButtonLoading('btn-buscar', false);
    }
}

/**
 * Muestra los resultados de búsqueda
 */
function mostrarResultadosBusqueda(resultados) {
    const container = document.getElementById('resultados-busqueda');
    const lista = document.getElementById('lista-resultados');

    if (!resultados || resultados.length === 0) {
        container.classList.add('hidden');
        showToast('No se encontraron resultados', 'info');
        return;
    }

    container.classList.remove('hidden');
    lista.innerHTML = '';

    resultados.forEach(mascota => {
        const card = document.createElement('div');
        card.className = 'search-result-card border rounded-lg p-4 flex items-center space-x-4';
        card.onclick = () => seleccionarMascota(mascota);

        const emoji = mascota.especie === 'perro' ? '🐕' : '🐈';

        card.innerHTML = `
            <div class="text-4xl">${emoji}</div>
            <div class="flex-1">
                <h4 class="font-semibold text-gray-800">${mascota.nombre || 'Sin nombre'}</h4>
                <p class="text-sm text-gray-500">${mascota.raza || 'Sin raza'}</p>
                <p class="text-sm text-gray-400">Tutor: ${mascota.tutor_nombre || 'N/A'}</p>
            </div>
            <div class="text-emerald-500">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                </svg>
            </div>
        `;

        lista.appendChild(card);
    });
}

/**
 * Selecciona una mascota para editar
 */
/**
 * Normaliza los datos que vienen del webhook a la estructura esperada por el formulario.
 * El webhook devuelve campos como vacunas_json (string JSON), edad, esterilizado, tutor, etc.
 */
function normalizarMascota(m) {
    if (!m) return {};

    const parseJSON = (v) => {
        if (!v) return [];
        if (Array.isArray(v)) return v;
        try { return JSON.parse(v) || []; } catch { return []; }
    };

    const vacunasRaw = parseJSON(m.vacunas_json ?? m.vacunas);
    const vacunas = vacunasRaw.map(v => ({
        nombre: v.nombre ?? v.n ?? '',
        fecha: v.fecha ?? v.f ?? ''
    }));

    const despaRaw = parseJSON(m.despa_json ?? m.desparasitaciones);
    const desparasitaciones = despaRaw.map(d => ({
        producto: d.producto ?? d.prod ?? '',
        fecha: d.fecha ?? d.f ?? ''
    }));

    const mordedurasRaw = parseJSON(m.mordeduras_json ?? m.mordeduras);
    const mordeduras = mordedurasRaw.map(x => ({
        fecha: x.fecha ?? x.f ?? '',
        gravedad: x.gravedad ?? x.grav ?? '',
        descripcion: x.descripcion ?? x.desc ?? ''
    }));

    const fotos = m.fotos || {
        frontal: m.foto_frontal ?? m.foton_frontal ?? '',
        lateral: m.foto_lateral ?? '',
        superior: m.foto_superior ?? ''
    };

    return {
        id: m.id ?? m.ID ?? '',
        fecha: m.fecha ?? m.fecha_registro ?? '',
        especie: m.especie ?? '',
        nombre: m.nombre ?? '',
        raza: m.raza ?? '',
        sexo: m.sexo ?? '',
        edad_aproximada: m.edad_aproximada ?? m.edad ?? '',
        descripcion: m.descripcion ?? '',
        enfermedad: m.enfermedad ?? '',
        esterilizacion: m.esterilizacion ?? m.esterilizado ?? '',
        vacunas,
        desparasitaciones,
        conducta: m.conducta ?? '',
        mordeduras,
        latitud: m.latitud ?? '',
        longitud: m.longitud ?? '',
        situacion_mascota: m.situacion_mascota ?? '',
        tutor_nombre: m.tutor_nombre ?? m.tutor ?? '',
        tutor_telefono: m.tutor_telefono ?? m.telefono ?? '',
        tutor_ubicacion: m.tutor_ubicacion ?? m.ubicacion ?? '',
        estado_tenencia: m.estado_tenencia ?? m.estado_de_tenencia ?? '',
        apto_adopcion: m.apto_adopcion ?? '',
        fotos
    };
}

function seleccionarMascota(mascotaRaw) {
    const mascota = normalizarMascota(mascotaRaw);
    const formContainer = document.getElementById('form-edicion-container');
    formContainer.classList.remove('hidden');

    // Resetear secciones dinámicas y fotos antes de poblar
    resetVacunasEdit();
    resetDesparasitacionesEdit();
    resetMordedurasEdit();
    // Campos básicos
    document.getElementById('edit-id').value = mascota.id || '';
    document.getElementById('edit-fecha').value = mascota.fecha || '';
    document.getElementById('edit-especie').value = mascota.especie || '';
    document.getElementById('edit-nombre').value = mascota.nombre || '';
    document.getElementById('edit-raza').value = mascota.raza || '';
    document.getElementById('edit-sexo').value = mascota.sexo || '';
    document.getElementById('edit-edad_aproximada').value = mascota.edad_aproximada || '';
    document.getElementById('edit-descripcion').value = mascota.descripcion || '';
    document.getElementById('edit-enfermedad').value = mascota.enfermedad || '';
    document.getElementById('edit-conducta').value = mascota.conducta || '';
    document.getElementById('edit-latitud').value = mascota.latitud || '';
    document.getElementById('edit-longitud').value = mascota.longitud || '';
    document.getElementById('edit-tutor_nombre').value = mascota.tutor_nombre || '';
    document.getElementById('edit-tutor_telefono').value = mascota.tutor_telefono || '';
    document.getElementById('edit-tutor_ubicacion').value = mascota.tutor_ubicacion || '';
    document.getElementById('edit-estado_tenencia').value = mascota.estado_tenencia || '';
    document.getElementById('edit-situacion_mascota').value = mascota.situacion_mascota || '';

    // Mostrar coordenadas si existen
    if (mascota.latitud && mascota.longitud) {
        document.getElementById('edit-coordenadas-display').classList.remove('hidden');
    }

    // Esterilización (radio)
    const esterilizacionRadio = document.querySelector(`#form-actualizar input[name="esterilizacion"][value="${mascota.esterilizacion}"]`);
    if (esterilizacionRadio) esterilizacionRadio.checked = true;

    // Apto adopción (radio)
    const aptoRadio = document.querySelector(`#form-actualizar input[name="apto_adopcion"][value="${mascota.apto_adopcion}"]`);
    if (aptoRadio) aptoRadio.checked = true;

    // Actualizar visibilidad de sección del tutor
    toggleCamposTutorEdit();

    // Poblar vacunas dinámicas
    if (Array.isArray(mascota.vacunas) && mascota.vacunas.length > 0) {
        document.getElementById('edit-vacunas-container').classList.remove('hidden');
        document.getElementById('edit-vacunas-icon').textContent = '−';
        mascota.vacunas.forEach((v) => {
            agregarVacunaEdit();
            const items = document.querySelectorAll('.vacuna-item-edit');
            const last = items[items.length - 1];
            if (last) {
                last.querySelector('input[type="text"]').value = v.nombre || '';
                last.querySelector('input[type="date"]').value = v.fecha || '';
            }
        });
    }

    // Poblar desparasitaciones dinámicas
    if (Array.isArray(mascota.desparasitaciones) && mascota.desparasitaciones.length > 0) {
        document.getElementById('edit-desparasitaciones-container').classList.remove('hidden');
        document.getElementById('edit-desparasitaciones-icon').textContent = '−';
        mascota.desparasitaciones.forEach((d) => {
            agregarDesparasitacionEdit();
            const items = document.querySelectorAll('.desparasitacion-item-edit');
            const last = items[items.length - 1];
            if (last) {
                last.querySelector('input[type="text"]').value = d.producto || '';
                last.querySelector('input[type="date"]').value = d.fecha || '';
            }
        });
    }

    // Poblar mordeduras dinámicas
    if (Array.isArray(mascota.mordeduras) && mascota.mordeduras.length > 0) {
        document.getElementById('edit-mordeduras-container').classList.remove('hidden');
        document.getElementById('edit-mordeduras-icon').textContent = '−';
        mascota.mordeduras.forEach((m) => {
            agregarMordeduraEdit();
            const items = document.querySelectorAll('.mordedura-item-edit');
            const last = items[items.length - 1];
            if (last) {
                last.querySelector('input[type="date"]').value = m.fecha || '';
                last.querySelector('select').value = m.gravedad || '';
                last.querySelector('textarea').value = m.descripcion || '';
            }
        });
    }

    // Scroll al formulario
    formContainer.scrollIntoView({ behavior: 'smooth' });

    // Marcar card seleccionada
    document.querySelectorAll('.search-result-card').forEach(card => {
        card.classList.remove('selected');
    });
    if (typeof event !== 'undefined' && event && event.currentTarget) {
        event.currentTarget.classList.add('selected');
    }
}

/**
 * Cancela la edición
 */
function cancelarEdicion() {
    const formContainer = document.getElementById('form-edicion-container');
    formContainer.classList.add('hidden');
    document.getElementById('form-actualizar').reset();
    resetVacunasEdit();
    resetDesparasitacionesEdit();
    resetMordedurasEdit();
    const seccionTutor = document.getElementById('edit-seccion-tutor');
    if (seccionTutor) seccionTutor.classList.add('hidden');
    const coords = document.getElementById('edit-coordenadas-display');
    if (coords) coords.classList.add('hidden');
}

/**
 * Controla visibilidad de la sección de tutor en el módulo actualizar
 */
function toggleCamposTutorEdit() {
    const situacion = document.getElementById('edit-situacion_mascota').value;
    const seccionTutor = document.getElementById('edit-seccion-tutor');
    const tutorNombre = document.getElementById('edit-tutor_nombre');
    const tutorTelefono = document.getElementById('edit-tutor_telefono');

    if (situacion === 'hogar_de_paso' || situacion === 'hogar_permanente') {
        seccionTutor.classList.remove('hidden');
        if (tutorNombre) tutorNombre.setAttribute('required', '');
        if (tutorTelefono) tutorTelefono.setAttribute('required', '');
    } else {
        seccionTutor.classList.add('hidden');
        if (tutorNombre) tutorNombre.removeAttribute('required');
        if (tutorTelefono) tutorTelefono.removeAttribute('required');
    }
}

// ============================================
// VACUNAS (módulo actualizar)
// ============================================
let vacunasEditCount = 0;

function toggleVacunasEdit() {
    const container = document.getElementById('edit-vacunas-container');
    const icon = document.getElementById('edit-vacunas-icon');
    if (!container || !icon) return;
    if (container.classList.contains('hidden')) {
        container.classList.remove('hidden');
        icon.textContent = '−';
        if (vacunasEditCount === 0) agregarVacunaEdit();
    } else {
        container.classList.add('hidden');
        icon.textContent = '+';
    }
}

function agregarVacunaEdit() {
    if (vacunasEditCount >= MAX_VACUNAS) return;
    const list = document.getElementById('edit-vacunas-list');
    if (!list) return;
    vacunasEditCount++;
    const vacunaDiv = document.createElement('div');
    vacunaDiv.className = 'vacuna-item-edit flex items-center space-x-2 p-3 bg-gray-50 rounded-lg';
    vacunaDiv.id = `edit-vacuna-${vacunasEditCount}`;
    vacunaDiv.innerHTML = `
        <div class="flex-1 grid grid-cols-2 gap-2">
            <input type="text" name="edit_vacuna_nombre_${vacunasEditCount}" placeholder="Nombre de vacuna"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500">
            <input type="date" name="edit_vacuna_fecha_${vacunasEditCount}"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500">
        </div>
        <button type="button" onclick="eliminarVacunaEdit(${vacunasEditCount})"
            class="text-red-500 hover:text-red-700 p-1">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
        </button>
    `;
    list.appendChild(vacunaDiv);
    actualizarBotonVacunasEdit();
}

function eliminarVacunaEdit(id) {
    const vacuna = document.getElementById(`edit-vacuna-${id}`);
    if (vacuna) {
        vacuna.remove();
        vacunasEditCount--;
        actualizarBotonVacunasEdit();
    }
}

function actualizarBotonVacunasEdit() {
    const btn = document.getElementById('edit-btn-agregar-vacuna');
    const limit = document.getElementById('edit-vacunas-limit');
    const currentCount = document.querySelectorAll('.vacuna-item-edit').length;
    if (btn && limit) {
        if (currentCount >= MAX_VACUNAS) {
            btn.classList.add('hidden');
            limit.classList.remove('hidden');
        } else {
            btn.classList.remove('hidden');
            limit.classList.add('hidden');
        }
    }
}

function getVacunasEditData() {
    const vacunas = [];
    document.querySelectorAll('.vacuna-item-edit').forEach((item) => {
        const nombre = item.querySelector('input[type="text"]').value;
        const fecha = item.querySelector('input[type="date"]').value;
        if (nombre || fecha) vacunas.push({ nombre, fecha });
    });
    return vacunas;
}

function resetVacunasEdit() {
    const list = document.getElementById('edit-vacunas-list');
    const container = document.getElementById('edit-vacunas-container');
    const icon = document.getElementById('edit-vacunas-icon');
    if (list) list.innerHTML = '';
    if (container) container.classList.add('hidden');
    if (icon) icon.textContent = '+';
    vacunasEditCount = 0;
    actualizarBotonVacunasEdit();
}

// ============================================
// DESPARASITACIONES (módulo actualizar)
// ============================================
let desparasitacionesEditCount = 0;

function toggleDesparasitacionesEdit() {
    const container = document.getElementById('edit-desparasitaciones-container');
    const icon = document.getElementById('edit-desparasitaciones-icon');
    if (!container || !icon) return;
    if (container.classList.contains('hidden')) {
        container.classList.remove('hidden');
        icon.textContent = '−';
        if (desparasitacionesEditCount === 0) agregarDesparasitacionEdit();
    } else {
        container.classList.add('hidden');
        icon.textContent = '+';
    }
}

function agregarDesparasitacionEdit() {
    if (desparasitacionesEditCount >= MAX_DESPARASITACIONES) return;
    const list = document.getElementById('edit-desparasitaciones-list');
    if (!list) return;
    desparasitacionesEditCount++;
    const despDiv = document.createElement('div');
    despDiv.className = 'desparasitacion-item-edit flex items-center space-x-2 p-3 bg-gray-50 rounded-lg';
    despDiv.id = `edit-desparasitacion-${desparasitacionesEditCount}`;
    despDiv.innerHTML = `
        <div class="flex-1 grid grid-cols-2 gap-2">
            <input type="text" name="edit_desp_producto_${desparasitacionesEditCount}" placeholder="Producto"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500">
            <input type="date" name="edit_desp_fecha_${desparasitacionesEditCount}"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500">
        </div>
        <button type="button" onclick="eliminarDesparasitacionEdit(${desparasitacionesEditCount})"
            class="text-red-500 hover:text-red-700 p-1">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
        </button>
    `;
    list.appendChild(despDiv);
    actualizarBotonDesparasitacionesEdit();
}

function eliminarDesparasitacionEdit(id) {
    const desp = document.getElementById(`edit-desparasitacion-${id}`);
    if (desp) {
        desp.remove();
        desparasitacionesEditCount--;
        actualizarBotonDesparasitacionesEdit();
    }
}

function actualizarBotonDesparasitacionesEdit() {
    const btn = document.getElementById('edit-btn-agregar-desparasitacion');
    const limit = document.getElementById('edit-desparasitaciones-limit');
    const currentCount = document.querySelectorAll('.desparasitacion-item-edit').length;
    if (btn && limit) {
        if (currentCount >= MAX_DESPARASITACIONES) {
            btn.classList.add('hidden');
            limit.classList.remove('hidden');
        } else {
            btn.classList.remove('hidden');
            limit.classList.add('hidden');
        }
    }
}

function getDesparasitacionesEditData() {
    const desparasitaciones = [];
    document.querySelectorAll('.desparasitacion-item-edit').forEach((item) => {
        const producto = item.querySelector('input[type="text"]').value;
        const fecha = item.querySelector('input[type="date"]').value;
        if (producto || fecha) desparasitaciones.push({ producto, fecha });
    });
    return desparasitaciones;
}

function resetDesparasitacionesEdit() {
    const list = document.getElementById('edit-desparasitaciones-list');
    const container = document.getElementById('edit-desparasitaciones-container');
    const icon = document.getElementById('edit-desparasitaciones-icon');
    if (list) list.innerHTML = '';
    if (container) container.classList.add('hidden');
    if (icon) icon.textContent = '+';
    desparasitacionesEditCount = 0;
    actualizarBotonDesparasitacionesEdit();
}

// ============================================
// MORDEDURAS (módulo actualizar)
// ============================================
let mordedurasEditCount = 0;

function toggleMordedurasEdit() {
    const container = document.getElementById('edit-mordeduras-container');
    const icon = document.getElementById('edit-mordeduras-icon');
    if (!container || !icon) return;
    if (container.classList.contains('hidden')) {
        container.classList.remove('hidden');
        icon.textContent = '−';
        if (mordedurasEditCount === 0) agregarMordeduraEdit();
    } else {
        container.classList.add('hidden');
        icon.textContent = '+';
    }
}

function agregarMordeduraEdit() {
    if (mordedurasEditCount >= MAX_MORDEDURAS) return;
    const list = document.getElementById('edit-mordeduras-list');
    if (!list) return;
    mordedurasEditCount++;
    const mordeduraDiv = document.createElement('div');
    mordeduraDiv.className = 'mordedura-item-edit flex flex-col space-y-2 p-3 bg-red-50 rounded-lg border border-red-200';
    mordeduraDiv.id = `edit-mordedura-${mordedurasEditCount}`;
    mordeduraDiv.innerHTML = `
        <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-red-700">Incidente #${mordedurasEditCount}</span>
            <button type="button" onclick="eliminarMordeduraEdit(${mordedurasEditCount})"
                class="text-red-500 hover:text-red-700 p-1">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
            </button>
        </div>
        <div class="grid grid-cols-1 gap-2">
            <div>
                <label class="block text-xs text-gray-600 mb-1">Fecha del incidente</label>
                <input type="date" name="edit_mordedura_fecha_${mordedurasEditCount}"
                    class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500">
            </div>
            <div>
                <label class="block text-xs text-gray-600 mb-1">Gravedad</label>
                <select name="edit_mordedura_gravedad_${mordedurasEditCount}"
                    class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500">
                    <option value="">Seleccione...</option>
                    <option value="leve">Leve - Sin herida visible</option>
                    <option value="moderada">Moderada - Herida superficial</option>
                    <option value="grave">Grave - Herida profunda/sutura</option>
                    <option value="muy_grave">Muy grave - Hospitalización</option>
                </select>
            </div>
            <div>
                <label class="block text-xs text-gray-600 mb-1">Descripción del incidente</label>
                <textarea name="edit_mordedura_descripcion_${mordedurasEditCount}" rows="2"
                    placeholder="Describa las circunstancias, qué provocó la mordedura, a quién mordió..."
                    class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500"></textarea>
            </div>
        </div>
    `;
    list.appendChild(mordeduraDiv);
    actualizarBotonMordedurasEdit();
}

function eliminarMordeduraEdit(id) {
    const mordedura = document.getElementById(`edit-mordedura-${id}`);
    if (mordedura) {
        mordedura.remove();
        mordedurasEditCount--;
        actualizarBotonMordedurasEdit();
    }
}

function actualizarBotonMordedurasEdit() {
    const btn = document.getElementById('edit-btn-agregar-mordedura');
    const limit = document.getElementById('edit-mordeduras-limit');
    const currentCount = document.querySelectorAll('.mordedura-item-edit').length;
    if (btn && limit) {
        if (currentCount >= MAX_MORDEDURAS) {
            btn.classList.add('hidden');
            limit.classList.remove('hidden');
        } else {
            btn.classList.remove('hidden');
            limit.classList.add('hidden');
        }
    }
}

function getMordedurasEditData() {
    const mordeduras = [];
    document.querySelectorAll('.mordedura-item-edit').forEach((item) => {
        const fecha = item.querySelector('input[type="date"]').value;
        const gravedad = item.querySelector('select').value;
        const descripcion = item.querySelector('textarea').value;
        if (fecha || gravedad || descripcion) mordeduras.push({ fecha, gravedad, descripcion });
    });
    return mordeduras;
}

function resetMordedurasEdit() {
    const list = document.getElementById('edit-mordeduras-list');
    const container = document.getElementById('edit-mordeduras-container');
    const icon = document.getElementById('edit-mordeduras-icon');
    if (list) list.innerHTML = '';
    if (container) container.classList.add('hidden');
    if (icon) icon.textContent = '+';
    mordedurasEditCount = 0;
    actualizarBotonMordedurasEdit();
}

/**
 * Maneja la actualización de mascota
 */
async function handleActualizacion(e) {
    e.preventDefault();

    const form = e.target;

    setButtonLoading('btn-actualizar', true);

    try {
        const data = {
            id: document.getElementById('edit-id').value,
            fecha: document.getElementById('edit-fecha').value,
            especie: document.getElementById('edit-especie').value,
            nombre: document.getElementById('edit-nombre').value,
            raza: document.getElementById('edit-raza').value,
            sexo: document.getElementById('edit-sexo').value,
            edad_aproximada: document.getElementById('edit-edad_aproximada').value,
            descripcion: document.getElementById('edit-descripcion').value,
            enfermedad: document.getElementById('edit-enfermedad').value,
            esterilizacion: form.querySelector('input[name="esterilizacion"]:checked')?.value || '',
            vacunas: getVacunasEditData(),
            desparasitaciones: getDesparasitacionesEditData(),
            conducta: document.getElementById('edit-conducta').value,
            mordeduras: getMordedurasEditData(),
            latitud: document.getElementById('edit-latitud').value,
            longitud: document.getElementById('edit-longitud').value,
            situacion_mascota: document.getElementById('edit-situacion_mascota').value,
            tutor_nombre: document.getElementById('edit-tutor_nombre').value,
            tutor_telefono: document.getElementById('edit-tutor_telefono').value,
            tutor_ubicacion: document.getElementById('edit-tutor_ubicacion').value,
            estado_tenencia: document.getElementById('edit-estado_tenencia').value,
            apto_adopcion: form.querySelector('input[name="apto_adopcion"]:checked')?.value || '',
            updated_at: new Date().toISOString()
        };

        const fmtMBup = (b) => (b / (1024 * 1024)).toFixed(2);
        const btnAct = document.getElementById('btn-actualizar');
        const onProgressUp = (info) => {
            if (!btnAct) return;
            const elapsed = Math.round(info.elapsedMs / 1000);
            btnAct.innerHTML = info.waiting
                ? `Esperando servidor... (${elapsed}s)`
                : `Subiendo: ${info.percent}% (${fmtMBup(info.loaded)} / ${fmtMBup(info.total)} MB · ${elapsed}s)`;
        };
        await api.actualizarMascota(data, onProgressUp);

        showToast('¡Mascota actualizada exitosamente!', 'success');
        cancelarEdicion();
        document.getElementById('resultados-busqueda').classList.add('hidden');
        document.getElementById('buscar-termino').value = '';

    } catch (error) {
        console.error('Error al actualizar:', error);
        showToast(`Error al actualizar: ${error.message}`, 'error');
    } finally {
        setButtonLoading('btn-actualizar', false);
    }
}

// ============================================
// MÓDULO 3: CONSULTA
// ============================================

let currentView = 'cards';
let mascotasData = [];

/**
 * Carga la lista de mascotas desde el webhook
 */
async function cargarMascotas() {
    const loadingEl = document.getElementById('loading-consulta');
    const emptyEl = document.getElementById('empty-state');
    const cardsContainer = document.getElementById('vista-cards');
    const tableBody = document.getElementById('tabla-body');

    // Mostrar loading
    loadingEl.classList.remove('hidden');
    emptyEl.classList.add('hidden');
    cardsContainer.innerHTML = '';
    tableBody.innerHTML = '';

    try {
        const data = await api.listarMascotas();
        mascotasData = Array.isArray(data) ? data : [];

        loadingEl.classList.add('hidden');

        if (mascotasData.length === 0) {
            emptyEl.classList.remove('hidden');
            return;
        }

        renderMascotas();

    } catch (error) {
        console.error('Error al cargar mascotas:', error);
        loadingEl.classList.add('hidden');
        showToast(`Error al cargar datos: ${error.message}`, 'error');
    }
}

/**
 * Renderiza las mascotas en la vista actual
 */
function renderMascotas() {
    if (currentView === 'cards') {
        renderCards();
    } else {
        renderTable();
    }
}

/**
 * Renderiza las mascotas en vista de cards
 */
function renderCards() {
    const container = document.getElementById('vista-cards');
    container.innerHTML = '';

    mascotasData.forEach(mascota => {
        const emoji = mascota.especie === 'perro' ? '🐕' : '🐈';
        const badgeClass = mascota.especie === 'perro' ? 'badge-perro' : 'badge-gato';

        const card = document.createElement('div');
        card.className = 'pet-card bg-white rounded-xl overflow-hidden';

        const imageContent = mascota.foto
            ? `<img src="${mascota.foto}" alt="${mascota.nombre}" class="pet-image">`
            : `<div class="pet-image-placeholder">${emoji}</div>`;

        card.innerHTML = `
            ${imageContent}
            <div class="p-4">
                <div class="flex items-center justify-between mb-2">
                    <h3 class="text-lg font-bold text-gray-800">${mascota.nombre || 'Sin nombre'}</h3>
                    <span class="text-xs px-2 py-1 rounded-full ${badgeClass}">${mascota.especie || 'N/A'}</span>
                </div>
                <p class="text-gray-600 text-sm mb-2">${mascota.raza || 'Raza no especificada'}</p>
                <div class="border-t pt-3 mt-3 space-y-1">
                    <p class="text-sm text-gray-500 flex items-center">
                        <span class="mr-2">👤</span> ${mascota.tutor_nombre || 'N/A'}
                    </p>
                    <p class="text-sm text-gray-500 flex items-center">
                        <span class="mr-2">📞</span> ${mascota.tutor_telefono || 'N/A'}
                    </p>
                    <p class="text-sm text-gray-400 flex items-center">
                        <span class="mr-2">📅</span> ${mascota.fecha || 'N/A'}
                    </p>
                </div>
            </div>
        `;

        container.appendChild(card);
    });
}

/**
 * Renderiza las mascotas en vista de tabla
 */
function renderTable() {
    const tbody = document.getElementById('tabla-body');
    tbody.innerHTML = '';

    mascotasData.forEach((mascota, index) => {
        const emoji = mascota.especie === 'perro' ? '🐕' : '🐈';
        const rowClass = index % 2 === 0 ? 'bg-white' : 'bg-gray-50';

        const row = document.createElement('tr');
        row.className = `${rowClass} hover:bg-emerald-50 transition-colors`;

        const imageContent = mascota.foto
            ? `<img src="${mascota.foto}" alt="${mascota.nombre}" class="w-10 h-10 rounded-full object-cover">`
            : `<span class="text-2xl">${emoji}</span>`;

        row.innerHTML = `
            <td class="px-4 py-3">${imageContent}</td>
            <td class="px-4 py-3 font-medium">${mascota.nombre || 'N/A'}</td>
            <td class="px-4 py-3">${mascota.especie || 'N/A'}</td>
            <td class="px-4 py-3">${mascota.raza || 'N/A'}</td>
            <td class="px-4 py-3">${mascota.tutor_nombre || 'N/A'}</td>
            <td class="px-4 py-3">${mascota.tutor_telefono || 'N/A'}</td>
            <td class="px-4 py-3">${mascota.fecha || 'N/A'}</td>
        `;

        tbody.appendChild(row);
    });
}

/**
 * Cambia entre vista de cards y tabla
 */
function toggleView(view) {
    currentView = view;

    const cardsContainer = document.getElementById('vista-cards');
    const tableContainer = document.getElementById('vista-tabla');
    const btnCards = document.getElementById('view-cards');
    const btnTable = document.getElementById('view-table');

    if (view === 'cards') {
        cardsContainer.classList.remove('hidden');
        tableContainer.classList.add('hidden');
        btnCards.classList.add('active', 'bg-emerald-100', 'text-emerald-700');
        btnCards.classList.remove('bg-gray-100', 'text-gray-600');
        btnTable.classList.remove('active', 'bg-emerald-100', 'text-emerald-700');
        btnTable.classList.add('bg-gray-100', 'text-gray-600');
    } else {
        cardsContainer.classList.add('hidden');
        tableContainer.classList.remove('hidden');
        btnTable.classList.add('active', 'bg-emerald-100', 'text-emerald-700');
        btnTable.classList.remove('bg-gray-100', 'text-gray-600');
        btnCards.classList.remove('active', 'bg-emerald-100', 'text-emerald-700');
        btnCards.classList.add('bg-gray-100', 'text-gray-600');
    }

    renderMascotas();
}

// ============================================
// MÓDULO DE VACUNAS
// ============================================
let vacunasCount = 0;
const MAX_VACUNAS = 10;

/**
 * Muestra/oculta el contenedor de vacunas
 */
function toggleVacunas() {
    const container = document.getElementById('vacunas-container');
    const icon = document.getElementById('vacunas-icon');

    if (!container || !icon) {
        console.error('Elementos de vacunas no encontrados');
        return;
    }

    if (container.classList.contains('hidden')) {
        container.classList.remove('hidden');
        icon.textContent = '−';
        if (vacunasCount === 0) {
            agregarVacuna();
        }
    } else {
        container.classList.add('hidden');
        icon.textContent = '+';
    }
}

/**
 * Agrega un nuevo campo de vacuna
 */
function agregarVacuna() {
    if (vacunasCount >= MAX_VACUNAS) {
        return;
    }

    const list = document.getElementById('vacunas-list');
    if (!list) {
        console.error('Lista de vacunas no encontrada');
        return;
    }

    vacunasCount++;

    const vacunaDiv = document.createElement('div');
    vacunaDiv.className = 'vacuna-item flex items-center space-x-2 p-3 bg-gray-50 rounded-lg';
    vacunaDiv.id = `vacuna-${vacunasCount}`;

    vacunaDiv.innerHTML = `
        <div class="flex-1 grid grid-cols-2 gap-2">
            <input type="text" name="vacuna_nombre_${vacunasCount}" placeholder="Nombre de vacuna"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500">
            <input type="date" name="vacuna_fecha_${vacunasCount}"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500">
        </div>
        <button type="button" onclick="eliminarVacuna(${vacunasCount})"
            class="text-red-500 hover:text-red-700 p-1">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
        </button>
    `;

    list.appendChild(vacunaDiv);
    actualizarBotonVacunas();
}

/**
 * Elimina un campo de vacuna
 */
function eliminarVacuna(id) {
    const vacuna = document.getElementById(`vacuna-${id}`);
    if (vacuna) {
        vacuna.remove();
        vacunasCount--;
        actualizarBotonVacunas();
    }
}

/**
 * Actualiza el estado del botón de agregar vacunas
 */
function actualizarBotonVacunas() {
    const btn = document.getElementById('btn-agregar-vacuna');
    const limit = document.getElementById('vacunas-limit');
    const currentCount = document.querySelectorAll('.vacuna-item').length;

    if (btn && limit) {
        if (currentCount >= MAX_VACUNAS) {
            btn.classList.add('hidden');
            limit.classList.remove('hidden');
        } else {
            btn.classList.remove('hidden');
            limit.classList.add('hidden');
        }
    }
}

/**
 * Obtiene los datos de vacunas del formulario
 */
function getVacunasData() {
    const vacunas = [];
    document.querySelectorAll('.vacuna-item').forEach((item, index) => {
        const nombre = item.querySelector('input[type="text"]').value;
        const fecha = item.querySelector('input[type="date"]').value;
        if (nombre || fecha) {
            vacunas.push({ nombre, fecha });
        }
    });
    return vacunas;
}

/**
 * Resetea el módulo de vacunas
 */
function resetVacunas() {
    const list = document.getElementById('vacunas-list');
    const container = document.getElementById('vacunas-container');
    const icon = document.getElementById('vacunas-icon');

    if (list) list.innerHTML = '';
    if (container) container.classList.add('hidden');
    if (icon) icon.textContent = '+';
    vacunasCount = 0;
    actualizarBotonVacunas();
}

// ============================================
// MÓDULO DE DESPARASITACIONES
// ============================================
let desparasitacionesCount = 0;
const MAX_DESPARASITACIONES = 10;

/**
 * Muestra/oculta el contenedor de desparasitaciones
 */
function toggleDesparasitaciones() {
    const container = document.getElementById('desparasitaciones-container');
    const icon = document.getElementById('desparasitaciones-icon');

    if (!container || !icon) {
        console.error('Elementos de desparasitaciones no encontrados');
        return;
    }

    if (container.classList.contains('hidden')) {
        container.classList.remove('hidden');
        icon.textContent = '−';
        if (desparasitacionesCount === 0) {
            agregarDesparasitacion();
        }
    } else {
        container.classList.add('hidden');
        icon.textContent = '+';
    }
}

/**
 * Agrega un nuevo campo de desparasitación
 */
function agregarDesparasitacion() {
    if (desparasitacionesCount >= MAX_DESPARASITACIONES) {
        return;
    }

    const list = document.getElementById('desparasitaciones-list');
    if (!list) {
        console.error('Lista de desparasitaciones no encontrada');
        return;
    }

    desparasitacionesCount++;

    const despDiv = document.createElement('div');
    despDiv.className = 'desparasitacion-item flex items-center space-x-2 p-3 bg-gray-50 rounded-lg';
    despDiv.id = `desparasitacion-${desparasitacionesCount}`;

    despDiv.innerHTML = `
        <div class="flex-1 grid grid-cols-2 gap-2">
            <input type="text" name="desp_producto_${desparasitacionesCount}" placeholder="Producto"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500">
            <input type="date" name="desp_fecha_${desparasitacionesCount}"
                class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500">
        </div>
        <button type="button" onclick="eliminarDesparasitacion(${desparasitacionesCount})"
            class="text-red-500 hover:text-red-700 p-1">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
        </button>
    `;

    list.appendChild(despDiv);
    actualizarBotonDesparasitaciones();
}

/**
 * Elimina un campo de desparasitación
 */
function eliminarDesparasitacion(id) {
    const desp = document.getElementById(`desparasitacion-${id}`);
    if (desp) {
        desp.remove();
        desparasitacionesCount--;
        actualizarBotonDesparasitaciones();
    }
}

/**
 * Actualiza el estado del botón de agregar desparasitaciones
 */
function actualizarBotonDesparasitaciones() {
    const btn = document.getElementById('btn-agregar-desparasitacion');
    const limit = document.getElementById('desparasitaciones-limit');
    const currentCount = document.querySelectorAll('.desparasitacion-item').length;

    if (btn && limit) {
        if (currentCount >= MAX_DESPARASITACIONES) {
            btn.classList.add('hidden');
            limit.classList.remove('hidden');
        } else {
            btn.classList.remove('hidden');
            limit.classList.add('hidden');
        }
    }
}

/**
 * Obtiene los datos de desparasitaciones del formulario
 */
function getDesparasitacionesData() {
    const desparasitaciones = [];
    document.querySelectorAll('.desparasitacion-item').forEach((item) => {
        const producto = item.querySelector('input[type="text"]').value;
        const fecha = item.querySelector('input[type="date"]').value;
        if (producto || fecha) {
            desparasitaciones.push({ producto, fecha });
        }
    });
    return desparasitaciones;
}

/**
 * Resetea el módulo de desparasitaciones
 */
function resetDesparasitaciones() {
    const list = document.getElementById('desparasitaciones-list');
    const container = document.getElementById('desparasitaciones-container');
    const icon = document.getElementById('desparasitaciones-icon');

    if (list) list.innerHTML = '';
    if (container) container.classList.add('hidden');
    if (icon) icon.textContent = '+';
    desparasitacionesCount = 0;
    actualizarBotonDesparasitaciones();
}

// ============================================
// MÓDULO DE MORDEDURAS
// ============================================
let mordedurasCount = 0;
const MAX_MORDEDURAS = 10;

/**
 * Muestra/oculta el contenedor de mordeduras
 */
function toggleMordeduras() {
    const container = document.getElementById('mordeduras-container');
    const icon = document.getElementById('mordeduras-icon');

    if (!container || !icon) {
        console.error('Elementos de mordeduras no encontrados');
        return;
    }

    if (container.classList.contains('hidden')) {
        container.classList.remove('hidden');
        icon.textContent = '−';
        if (mordedurasCount === 0) {
            agregarMordedura();
        }
    } else {
        container.classList.add('hidden');
        icon.textContent = '+';
    }
}

/**
 * Agrega un nuevo campo de mordedura
 */
function agregarMordedura() {
    if (mordedurasCount >= MAX_MORDEDURAS) {
        return;
    }

    const list = document.getElementById('mordeduras-list');
    if (!list) {
        console.error('Lista de mordeduras no encontrada');
        return;
    }

    mordedurasCount++;

    const mordeduraDiv = document.createElement('div');
    mordeduraDiv.className = 'mordedura-item flex flex-col space-y-2 p-3 bg-red-50 rounded-lg border border-red-200';
    mordeduraDiv.id = `mordedura-${mordedurasCount}`;

    mordeduraDiv.innerHTML = `
        <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-red-700">Incidente #${mordedurasCount}</span>
            <button type="button" onclick="eliminarMordedura(${mordedurasCount})"
                class="text-red-500 hover:text-red-700 p-1">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
            </button>
        </div>
        <div class="grid grid-cols-1 gap-2">
            <div>
                <label class="block text-xs text-gray-600 mb-1">Fecha del incidente</label>
                <input type="date" name="mordedura_fecha_${mordedurasCount}"
                    class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500">
            </div>
            <div>
                <label class="block text-xs text-gray-600 mb-1">Gravedad</label>
                <select name="mordedura_gravedad_${mordedurasCount}"
                    class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500">
                    <option value="">Seleccione...</option>
                    <option value="leve">Leve - Sin herida visible</option>
                    <option value="moderada">Moderada - Herida superficial</option>
                    <option value="grave">Grave - Herida profunda/sutura</option>
                    <option value="muy_grave">Muy grave - Hospitalización</option>
                </select>
            </div>
            <div>
                <label class="block text-xs text-gray-600 mb-1">Descripción del incidente</label>
                <textarea name="mordedura_descripcion_${mordedurasCount}" rows="2"
                    placeholder="Describa las circunstancias, qué provocó la mordedura, a quién mordió..."
                    class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500"></textarea>
            </div>
        </div>
    `;

    list.appendChild(mordeduraDiv);
    actualizarBotonMordeduras();
}

/**
 * Elimina un campo de mordedura
 */
function eliminarMordedura(id) {
    const mordedura = document.getElementById(`mordedura-${id}`);
    if (mordedura) {
        mordedura.remove();
        mordedurasCount--;
        actualizarBotonMordeduras();
    }
}

/**
 * Actualiza el estado del botón de agregar mordeduras
 */
function actualizarBotonMordeduras() {
    const btn = document.getElementById('btn-agregar-mordedura');
    const limit = document.getElementById('mordeduras-limit');
    const currentCount = document.querySelectorAll('.mordedura-item').length;

    if (btn && limit) {
        if (currentCount >= MAX_MORDEDURAS) {
            btn.classList.add('hidden');
            limit.classList.remove('hidden');
        } else {
            btn.classList.remove('hidden');
            limit.classList.add('hidden');
        }
    }
}

/**
 * Obtiene los datos de mordeduras del formulario
 */
function getMordedurasData() {
    const mordeduras = [];
    document.querySelectorAll('.mordedura-item').forEach((item) => {
        const fecha = item.querySelector('input[type="date"]').value;
        const gravedad = item.querySelector('select').value;
        const descripcion = item.querySelector('textarea').value;
        if (fecha || gravedad || descripcion) {
            mordeduras.push({ fecha, gravedad, descripcion });
        }
    });
    return mordeduras;
}

/**
 * Resetea el módulo de mordeduras
 */
function resetMordeduras() {
    const list = document.getElementById('mordeduras-list');
    const container = document.getElementById('mordeduras-container');
    const icon = document.getElementById('mordeduras-icon');

    if (list) list.innerHTML = '';
    if (container) container.classList.add('hidden');
    if (icon) icon.textContent = '+';
    mordedurasCount = 0;
    actualizarBotonMordeduras();
}

// ============================================
// MÓDULO 4: BÚSQUEDA AVANZADA
// ============================================

// Configuración de campos de filtro
const CAMPOS_FILTRO = {
    'f-nombre':    'Nombre',
    'f-raza':      'Raza',
    'f-especie':   'Especie',
    'f-sexo':      'Sexo',
    'f-edad':      'Edad',
    'f-enfermedad':'Enfermedad',
    'f-adopcion':  'Adopción',
    'f-alerta-mordedura': 'Alerta mordedura',
    'f-tutor':     'Tutor',
    'f-celular':   'Celular',
    'f-ubicacion': 'Ubicación',
};

// Estado global de búsqueda
let resultadosBusqueda = [];
let paginaActualBusqueda = 1;

/**
 * Sincroniza los chips de filtros activos
 */
function sincronizarChips() {
    const chipsContainer = document.getElementById('chips-filtros');
    if (!chipsContainer) return;

    const html = Object.entries(CAMPOS_FILTRO)
        .filter(([id]) => document.getElementById(id)?.value)
        .map(([id, label]) => {
            const valor = document.getElementById(id).value;
            return `<span class="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 text-xs font-semibold px-2 py-1 rounded-full">
                ${label}: <em class="not-italic">${valor}</em>
                <button type="button" onclick="limpiarCampo('${id}')" class="hover:text-emerald-900 ml-1">×</button>
            </span>`;
        }).join('');

    chipsContainer.innerHTML = html;
}

/**
 * Limpia un campo específico
 */
function limpiarCampo(id) {
    const campo = document.getElementById(id);
    if (campo) {
        campo.value = '';
        sincronizarChips();
    }
}

/**
 * Limpia todos los filtros
 */
function limpiarFiltros() {
    Object.keys(CAMPOS_FILTRO).forEach(id => {
        const campo = document.getElementById(id);
        if (campo) campo.value = '';
    });
    sincronizarChips();
    resultadosBusqueda = [];
    paginaActualBusqueda = 1;

    const resultsArea = document.getElementById('results-area');
    if (resultsArea) {
        resultsArea.innerHTML = `
            <div class="text-center py-12">
                <span class="text-5xl">🔍</span>
                <h3 class="text-lg font-bold text-gray-700 mt-4">Complete los filtros y presione Buscar</h3>
                <p class="text-gray-500 text-sm mt-1">Puede combinar campos de mascota y tutor a la vez</p>
            </div>`;
    }
}

/**
 * Obtiene los filtros del formulario
 */
function obtenerFiltros() {
    return {
        nombre:     document.getElementById('f-nombre')?.value.trim() || '',
        raza:       document.getElementById('f-raza')?.value.trim() || '',
        especie:    document.getElementById('f-especie')?.value || '',
        sexo:       document.getElementById('f-sexo')?.value || '',
        edad:       document.getElementById('f-edad')?.value.trim() || '',
        enfermedad: document.getElementById('f-enfermedad')?.value.trim() || '',
        apto_adopcion: document.getElementById('f-adopcion')?.value || '',
        alerta_mordedura: document.getElementById('f-alerta-mordedura')?.value || '',
        tutor:      document.getElementById('f-tutor')?.value.trim() || '',
        celular:    document.getElementById('f-celular')?.value.trim() || '',
        ubicacion:  document.getElementById('f-ubicacion')?.value.trim() || '',
    };
}

/**
 * Ejecuta la búsqueda avanzada
 */
async function buscarAvanzado() {
    const filtros = obtenerFiltros();

    // Validar que haya al menos un filtro
    if (!Object.values(filtros).some(Boolean)) {
        showToast('Ingrese al menos un filtro antes de buscar', 'warning');
        return;
    }

    const btn = document.getElementById('btn-buscar-avanzado');
    const resultsArea = document.getElementById('results-area');

    // Mostrar estado de carga
    if (btn) btn.disabled = true;
    if (resultsArea) {
        resultsArea.innerHTML = `
            <div class="text-center py-12">
                <div class="inline-block animate-spin rounded-full h-12 w-12 border-4 border-emerald-500 border-t-transparent"></div>
                <h3 class="text-lg font-bold text-gray-700 mt-4">Buscando...</h3>
                <p class="text-gray-500 text-sm">Consultando la base de datos</p>
            </div>`;
    }

    try {
        console.log('Filtros enviados:', filtros);
        const data = await api.busquedaAvanzada(filtros);
        console.log('Datos recibidos:', data);
        resultadosBusqueda = Array.isArray(data) ? data : [];
        console.log('Resultados procesados:', resultadosBusqueda.length);
        paginaActualBusqueda = 1;
        renderPaginaBusqueda(1);
    } catch (error) {
        console.error('Error en búsqueda:', error);
        if (resultsArea) {
            resultsArea.innerHTML = `
                <div class="text-center py-12 bg-red-50 rounded-lg border border-red-200">
                    <span class="text-5xl">⚠️</span>
                    <h3 class="text-lg font-bold text-red-700 mt-4">Error de conexión</h3>
                    <p class="text-red-600 text-sm">No se pudo conectar. Verifique el servidor e intente nuevamente.</p>
                </div>`;
        }
        showToast('Error al conectar con el servidor', 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

/**
 * Renderiza una página de resultados
 */
function renderPaginaBusqueda(pagina) {
    paginaActualBusqueda = pagina;
    const perPage = parseInt(document.getElementById('per-page')?.value || 20);
    const total = resultadosBusqueda.length;
    const resultsArea = document.getElementById('results-area');

    if (!resultsArea) return;

    if (total === 0) {
        resultsArea.innerHTML = `
            <div class="text-center py-12">
                <span class="text-5xl">🐾</span>
                <h3 class="text-lg font-bold text-gray-700 mt-4">Sin resultados</h3>
                <p class="text-gray-500 text-sm">No se encontró ningún registro con los filtros aplicados.</p>
            </div>`;
        return;
    }

    const totalPags = Math.ceil(total / perPage);
    const inicio = (pagina - 1) * perPage;
    const fin = Math.min(inicio + perPage, total);
    const slice = resultadosBusqueda.slice(inicio, fin);

    // Obtener filtros activos para mostrar
    const filtros = obtenerFiltros();
    const filtrosActivos = Object.entries(filtros)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}:${v}`)
        .join(', ');

    // Generar cards de mascotas
    const cardsHTML = slice.map((mascota, i) => generarCardMascota(mascota, i)).join('');

    // Generar paginación
    const paginacionHTML = generarPaginacion(pagina, totalPags);

    // Agrupar tutores únicos
    const tutoresHTML = generarSeccionTutores();

    resultsArea.innerHTML = `
        <!-- Header de resultados -->
        <div class="flex flex-wrap items-center gap-3 mb-6 pb-4 border-b-2 border-gray-200">
            <span class="text-sm text-gray-600">
                <strong class="text-emerald-600">${total} resultado${total !== 1 ? 's' : ''}</strong>
                encontrado${total !== 1 ? 's' : ''} · mostrando ${inicio + 1}–${fin}
            </span>
            <span class="bg-emerald-100 text-emerald-700 text-xs font-semibold px-3 py-1 rounded-full">
                ${filtrosActivos || 'todos'}
            </span>
        </div>

        <!-- Grid de cards -->
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            ${cardsHTML}
        </div>

        ${paginacionHTML}
        ${tutoresHTML}
    `;

    // Scroll suave al área de resultados
    resultsArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Genera una card de mascota
 */
function generarCardMascota(mascota, idx) {
    const nombre = mascota.Nombre || mascota.nombre || 'Sin nombre';
    const especie = (mascota.Especie || mascota.especie || 'animal').toLowerCase();
    const raza = mascota.Raza || mascota.raza || '';
    const sexo = mascota.Sexo || mascota.sexo || '';
    const edad = mascota.Edad_Aproximada || mascota.edad || '';
    const enfermedad = mascota.Enfermedad || mascota.enfermedad || '';
    const tutorNombre = mascota.tutor_nombre || mascota.Tutor_Nombre || mascota.tutor || 'Sin tutor';
    const tutorTelefono = mascota.tutor_telefono || mascota.Tutor_Telefono || mascota.telefono || '';
    const fotoGeneral = resolverUrlFoto(mascota.foto_general || mascota.Foto_General || mascota.fotoGeneral || '');

    const icon = especie.includes('gato') ? '🐱' : '🐶';
    const alertaVal = mascota.Alerta_mordedura || mascota.alerta_mordedura || false;
    const alerta = alertaVal === true || ['si', 'sí', 'true'].includes(String(alertaVal).toLowerCase());
    const adopcionVal = mascota.Disponible_adopcion || mascota.apto_adopcion || mascota.adopcion || '';
    const adopcion = ['si', 'sí'].includes(String(adopcionVal).toLowerCase());
    const tieneEnfermedad = enfermedad && !['ninguna', '', 'no'].includes(enfermedad.toLowerCase());

    const fotoHTML = fotoGeneral
        ? `<img src="${fotoGeneral}" alt="${nombre}"
             class="w-full h-full object-cover transition-transform group-hover:scale-105"
             onerror="this.parentElement.innerHTML='<div class=\\'flex items-center justify-center w-full h-full text-5xl text-gray-300\\'>${icon}</div>'">`
        : `<div class="flex items-center justify-center w-full h-full text-5xl text-gray-300">${icon}</div>`;

    return `
        <div class="group bg-white rounded-xl shadow-md overflow-hidden border border-transparent hover:border-emerald-500 hover:shadow-lg transition-all cursor-pointer"
             style="animation: fadeInUp 0.2s ease both; animation-delay: ${idx * 0.03}s"
             onclick='verFichaMascota(${JSON.stringify(JSON.stringify(mascota))})'>

            <!-- Foto -->
            <div class="relative h-40 bg-gray-100 overflow-hidden">
                ${fotoHTML}
                <span class="absolute top-2 left-2 bg-black/50 text-white text-xs font-bold px-2 py-0.5 rounded-full uppercase backdrop-blur-sm">
                    ${especie}
                </span>
                ${alerta ? '<span class="absolute top-2 right-2 bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded">⚠️ Mordedura</span>' : ''}
                ${adopcion ? '<span class="absolute bottom-2 right-2 bg-emerald-500 text-white text-xs font-bold px-2 py-0.5 rounded">❤️ Adopción</span>' : ''}
            </div>

            <!-- Info -->
            <div class="p-4">
                <h4 class="font-bold text-gray-800 mb-2">${nombre}</h4>
                <div class="flex flex-wrap gap-1 mb-3">
                    ${raza ? `<span class="bg-emerald-100 text-emerald-700 text-xs px-2 py-0.5 rounded-full">${raza}</span>` : ''}
                    ${sexo ? `<span class="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">${sexo}</span>` : ''}
                    ${edad ? `<span class="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">🎂 ${edad}</span>` : ''}
                    ${tieneEnfermedad ? `<span class="bg-red-100 text-red-600 text-xs px-2 py-0.5 rounded-full">🏥 ${enfermedad}</span>` : ''}
                </div>
                <div class="text-sm text-gray-500 pt-2 border-t border-gray-100">
                    👤 <strong>${tutorNombre}</strong>${tutorTelefono ? ` · ${tutorTelefono}` : ''}
                </div>
                <button class="mt-3 w-full bg-emerald-600 text-white text-sm font-semibold py-2 rounded-lg hover:bg-emerald-700 transition-colors">
                    Ver ficha completa →
                </button>
            </div>
        </div>
    `;
}

/**
 * Genera la sección de tutores únicos
 */
function generarSeccionTutores() {
    const tutorMap = {};

    resultadosBusqueda.forEach(r => {
        const nombre = r.tutor_nombre || r.Tutor_Nombre || '';
        const telefono = r.tutor_telefono || r.Tutor_Telefono || '';
        const ubicacion = r.tutor_ubicacion || r.Tutor_Ubicacion || '';
        const key = nombre + '|' + telefono;

        if (nombre && !tutorMap[key]) {
            tutorMap[key] = { nombre, telefono, ubicacion, mascotas: [] };
        }
        if (nombre) {
            tutorMap[key]?.mascotas.push(r.Nombre || r.nombre || '?');
        }
    });

    const tutores = Object.values(tutorMap);
    if (tutores.length === 0) return '';

    const tutoresCards = tutores.map((tutor, i) => {
        const inicial = (tutor.nombre || '?')[0].toUpperCase();
        const mascotasUnicos = [...new Set(tutor.mascotas)];
        const pills = mascotasUnicos.map(n =>
            `<span class="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">${n}</span>`
        ).join('');

        return `
            <div class="bg-white rounded-xl shadow-md p-4 flex items-center gap-4 border border-transparent hover:border-emerald-500 hover:shadow-lg transition-all cursor-pointer"
                 style="animation: fadeInUp 0.2s ease both; animation-delay: ${i * 0.03}s"
                 onclick='verTutorDetalle(${JSON.stringify(JSON.stringify(tutor))})'>

                <div class="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-100 to-emerald-200 flex items-center justify-center text-emerald-700 font-bold text-xl flex-shrink-0">
                    ${inicial}
                </div>

                <div class="flex-1 min-w-0">
                    <h4 class="font-bold text-gray-800 truncate">${tutor.nombre}</h4>
                    <div class="flex flex-wrap gap-2 text-sm text-gray-500 mt-1">
                        ${tutor.telefono ? `<span>📱 <a href="tel:${tutor.telefono}" onclick="event.stopPropagation()" class="text-emerald-600 hover:underline">${tutor.telefono}</a></span>` : ''}
                        ${tutor.ubicacion ? `<span>📍 ${tutor.ubicacion}</span>` : ''}
                    </div>
                    <div class="flex flex-wrap gap-1 mt-2">${pills}</div>
                </div>

                <div class="bg-emerald-100 rounded-lg px-3 py-2 text-center flex-shrink-0">
                    <div class="text-2xl font-bold text-emerald-600">${tutor.mascotas.length}</div>
                    <div class="text-xs text-gray-500 uppercase">mascota${tutor.mascotas.length !== 1 ? 's' : ''}</div>
                </div>
            </div>
        `;
    }).join('');

    return `
        <div class="mt-8">
            <div class="flex items-center gap-2 mb-4">
                <span class="text-sm font-bold text-gray-500 uppercase tracking-wider">👤 Tutores relacionados — ${tutores.length} único${tutores.length !== 1 ? 's' : ''}</span>
                <div class="flex-1 h-px bg-gray-200"></div>
            </div>
            <div class="space-y-3">
                ${tutoresCards}
            </div>
        </div>
    `;
}

/**
 * Genera la paginación
 */
function generarPaginacion(pag, total) {
    if (total <= 1) return '';

    let btns = '';

    // Botón anterior
    btns += `<button class="px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-700 hover:border-emerald-500 hover:text-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                     onclick="renderPaginaBusqueda(${pag - 1})" ${pag === 1 ? 'disabled' : ''}>‹</button>`;

    // Páginas visibles
    const rango = obtenerPaginasVisibles(pag, total);
    let prev = null;
    for (const p of rango) {
        if (prev !== null && p - prev > 1) {
            btns += `<span class="px-2 text-gray-400">…</span>`;
        }
        btns += `<button class="px-3 py-2 border rounded-lg font-semibold transition-colors
                         ${p === pag ? 'bg-emerald-600 text-white border-emerald-600' : 'border-gray-300 bg-white text-gray-700 hover:border-emerald-500 hover:text-emerald-600'}"
                         onclick="renderPaginaBusqueda(${p})">${p}</button>`;
        prev = p;
    }

    // Botón siguiente
    btns += `<button class="px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-700 hover:border-emerald-500 hover:text-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                     onclick="renderPaginaBusqueda(${pag + 1})" ${pag === total ? 'disabled' : ''}>›</button>`;

    return `<div class="flex items-center justify-center gap-2 flex-wrap">${btns}</div>`;
}

/**
 * Obtiene las páginas visibles para la paginación
 */
function obtenerPaginasVisibles(actual, total) {
    const set = new Set([1, total]);
    for (let p = Math.max(1, actual - 1); p <= Math.min(total, actual + 1); p++) {
        set.add(p);
    }
    return [...set].sort((a, b) => a - b);
}

// ============================================
// MODAL FICHA COMPLETA
// ============================================

let mascotaSeleccionada = null;

/**
 * Abre la ficha de una mascota en modal
 */
function verFichaMascota(jsonStr) {
    try {
        const mascota = JSON.parse(jsonStr);
        mascotaSeleccionada = mascota;
        mostrarFichaModal(mascota);
    } catch (e) {
        console.error('Error al abrir ficha:', e);
        showToast('Error al abrir la ficha', 'error');
    }
}

/**
 * Muestra el modal con los datos de la mascota
 */
function mostrarFichaModal(m) {
    const modal = document.getElementById('ficha-modal');
    if (!modal) return;

    // Datos basicos
    const nombre = m.nombre || m.Nombre || 'Sin nombre';
    const especie = (m.especie || m.Especie || 'animal').toLowerCase();
    const raza = m.raza || m.Raza || 'Sin raza';
    const icon = especie.includes('gato') ? '🐱' : '🐶';

    // Header
    document.getElementById('ficha-icon').textContent = icon;
    document.getElementById('ficha-nombre').textContent = nombre;
    document.getElementById('ficha-subtitulo').textContent = `${especie.charAt(0).toUpperCase() + especie.slice(1)} - ${raza}`;

    // Foto
    const fotoContainer = document.getElementById('ficha-foto-container');
    const fotoGeneral = resolverUrlFoto(m.foto_general || m.Foto_General || m.fotoGeneral || '');
    if (fotoGeneral) {
        fotoContainer.innerHTML = `<img src="${fotoGeneral}" alt="${nombre}"
            class="w-full h-full object-cover"
            onerror="this.parentElement.innerHTML='<span class=\\'text-8xl text-gray-300\\'>${icon}</span>'">`;
    } else {
        fotoContainer.innerHTML = `<span class="text-8xl text-gray-300">${icon}</span>`;
    }

    // Badges
    const badges = [];
    if (m.alerta_mordedura) badges.push('<span class="bg-red-500 text-white text-xs px-2 py-1 rounded-full">⚠️ Alerta Mordedura</span>');
    if (['si', 'sí'].includes(String(m.apto_adopcion).toLowerCase())) badges.push('<span class="bg-emerald-500 text-white text-xs px-2 py-1 rounded-full">❤️ Apto Adopcion</span>');
    if (m.esterilizado === 'si') badges.push('<span class="bg-blue-500 text-white text-xs px-2 py-1 rounded-full">✓ Esterilizado</span>');
    document.getElementById('ficha-badges').innerHTML = badges.join('');

    // Informacion general
    document.getElementById('ficha-id').textContent = m.ID || m.id || '-';
    document.getElementById('ficha-fecha').textContent = m.fecha_registro || m.fecha || '-';
    document.getElementById('ficha-sexo').textContent = m.sexo || m.Sexo || '-';
    document.getElementById('ficha-edad').textContent = m.edad || m.Edad_Aproximada || '-';
    document.getElementById('ficha-descripcion').textContent = m.descripcion || m.Descripcion || '-';

    // Salud
    document.getElementById('ficha-esterilizado').textContent = m.esterilizado === 'si' ? 'Si' : 'No';
    document.getElementById('ficha-vacunas').textContent = m.total_vacunas ? `${m.total_vacunas} vacuna(s)` : 'Sin vacunas';
    document.getElementById('ficha-desparasitaciones').textContent = m.total_despa ? `${m.total_despa} desparasitacion(es)` : 'Sin registro';
    document.getElementById('ficha-enfermedad').textContent = m.enfermedad && m.enfermedad !== '[]' ? m.enfermedad : 'Ninguna';

    // Comportamiento
    document.getElementById('ficha-conducta').textContent = m.conducta || '-';
    document.getElementById('ficha-mordeduras').textContent = m.total_mordeduras ? `${m.total_mordeduras} incidente(s)` : 'Sin incidentes';

    // Situacion
    document.getElementById('ficha-situacion').textContent = formatearSituacion(m.situacion_mascota);
    document.getElementById('ficha-tenencia').textContent = m.estado_de_tenencia || '-';
    document.getElementById('ficha-adopcion').textContent = ['si', 'sí'].includes(String(m.apto_adopcion).toLowerCase()) ? 'Si' : 'No';
    document.getElementById('ficha-coordenadas').textContent = m.latitud && m.longitud ? `${m.latitud}, ${m.longitud}` : '-';

    // Tutor
    document.getElementById('ficha-tutor').textContent = m.tutor || m.tutor_nombre || '-';
    document.getElementById('ficha-telefono').textContent = m.telefono || m.tutor_telefono || '-';
    document.getElementById('ficha-ubicacion').textContent = m.ubicacion || m.tutor_ubicacion || '-';

    // Mostrar modal
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

/**
 * Formatea el texto de situacion
 */
function formatearSituacion(situacion) {
    const map = {
        'hogar_permanente': 'Hogar Permanente',
        'hogar_de_paso': 'Hogar de Paso',
        'abandonado': 'Abandonado',
        'callejero_murillo': 'Callejero Murillo',
        'refugio': 'En Refugio',
        'extraviado': 'Extraviado',
        'calle': 'En Calle'
    };
    return map[situacion] || situacion || '-';
}

/**
 * Cierra el modal de ficha
 */
function cerrarFichaModal() {
    const modal = document.getElementById('ficha-modal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

/**
 * Abre el modulo de actualizar con los datos de la mascota
 */
function abrirActualizarDatos() {
    if (!mascotaSeleccionada) return;

    cerrarFichaModal();

    // Cambiar al modulo de actualizar
    showModule('actualizar');

    // Llenar el campo de busqueda con el nombre
    const buscarInput = document.getElementById('buscar-termino');
    if (buscarInput) {
        buscarInput.value = mascotaSeleccionada.nombre || mascotaSeleccionada.Nombre || '';
    }

    // Simular seleccion de la mascota
    setTimeout(() => {
        seleccionarMascotaParaEditar(mascotaSeleccionada);
    }, 300);
}

/**
 * Selecciona una mascota para editar (desde el modal).
 * Delega en seleccionarMascota que ya normaliza los campos del webhook
 * y pobla vacunas, desparasitaciones, mordeduras, coordenadas, fotos, tutor, etc.
 */
function seleccionarMascotaParaEditar(mascota) {
    seleccionarMascota(mascota);
    showToast('Datos cargados para edicion', 'info');
}

/**
 * Abre el modal de actualizar fotos
 */
function abrirActualizarFotos() {
    if (!mascotaSeleccionada) return;

    const nombre = mascotaSeleccionada.nombre || mascotaSeleccionada.Nombre || 'mascota';
    document.getElementById('fotos-mascota-info').innerHTML = `Subir nuevas fotos para: <strong>${nombre}</strong> (ID: ${mascotaSeleccionada.ID || mascotaSeleccionada.id})`;

    // Resetear previews
    resetearPreviewsFotos();

    // Mostrar modal de fotos
    document.getElementById('fotos-modal').style.display = 'flex';
}

/**
 * Cierra el modal de fotos
 */
function cerrarFotosModal() {
    document.getElementById('fotos-modal').style.display = 'none';
    resetearPreviewsFotos();
}

/**
 * Resetea los previews de fotos
 */
function resetearPreviewsFotos() {
    const tipos = ['frontal', 'lateral', 'superior'];
    const iconos = { frontal: '😺', lateral: '🐕', superior: '🐾' };
    const colores = { frontal: 'blue', lateral: 'amber', superior: 'purple' };

    tipos.forEach(tipo => {
        const container = document.getElementById(`fotos-preview-${tipo}`);
        const input = document.getElementById(`nueva-foto-${tipo}`);
        if (container) {
            container.innerHTML = `<span class="text-4xl text-${colores[tipo]}-300">${iconos[tipo]}</span>`;
        }
        if (input) input.value = '';
    });
}

/**
 * Preview de nueva foto
 */
function previewNuevaFoto(input, tipo) {
    const container = document.getElementById(`fotos-preview-${tipo}`);
    if (!container) return;

    if (input.files && input.files[0]) {
        const file = input.files[0];

        if (!validateFileType(file)) {
            showToast('Tipo de archivo no valido', 'error');
            input.value = '';
            return;
        }

        if (!validateFileSize(file, 5)) {
            showToast('Archivo muy grande. Maximo 5MB', 'error');
            input.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            container.innerHTML = `<img src="${e.target.result}" class="w-full h-full object-cover" alt="Preview ${tipo}">`;
        };
        reader.readAsDataURL(file);
    }
}

/**
 * Guarda las nuevas fotos
 */
async function guardarNuevasFotos() {
    if (!mascotaSeleccionada) return;

    const btnGuardar = document.getElementById('btn-guardar-fotos');
    btnGuardar.disabled = true;
    btnGuardar.textContent = 'Guardando...';

    try {
        // Comprimir fotos
        const [fotoF, fotoL, fotoS] = await Promise.all([
            comprimirImagen(document.getElementById('nueva-foto-frontal').files[0]),
            comprimirImagen(document.getElementById('nueva-foto-lateral').files[0]),
            comprimirImagen(document.getElementById('nueva-foto-superior').files[0]),
        ]);

        // Verificar que hay al menos una foto
        if (!fotoF && !fotoL && !fotoS) {
            showToast('Seleccione al menos una foto', 'warning');
            return;
        }

        // Preparar datos
        const data = {
            id: mascotaSeleccionada.ID || mascotaSeleccionada.id,
            fotos: {}
        };

        if (fotoF) data.fotos.frontal = fotoF;
        if (fotoL) data.fotos.lateral = fotoL;
        if (fotoS) data.fotos.superior = fotoS;

        // Enviar a través del proxy autenticado (/api/fotos → webhook n8n)
        await api.actualizarFotos(data);

        showToast('Fotos actualizadas exitosamente', 'success');
        cerrarFotosModal();

        // Forzar recarga visual de las fotos sin recargar la página:
        // bump del cache-buster + refresco de la búsqueda + re-render de la ficha
        fotosVersion++;
        const idMascota = mascotaSeleccionada.ID || mascotaSeleccionada.id;
        const filtros = (typeof obtenerFiltros === 'function') ? obtenerFiltros() : {};
        if (Object.values(filtros).some(Boolean)) {
            await buscarAvanzado();
            const actualizada = resultadosBusqueda.find(r => (r.ID || r.id) === idMascota);
            if (actualizada) {
                mascotaSeleccionada = actualizada;
                const fichaModal = document.getElementById('ficha-modal');
                if (fichaModal && fichaModal.style.display === 'flex') {
                    mostrarFichaModal(actualizada);
                }
            }
        } else {
            // Sin filtros activos: al menos forzar re-render de la ficha si está abierta
            const fichaModal = document.getElementById('ficha-modal');
            if (fichaModal && fichaModal.style.display === 'flex') {
                mostrarFichaModal(mascotaSeleccionada);
            }
        }

    } catch (error) {
        console.error('Error al guardar fotos:', error);
        showToast(`Error al guardar: ${error.message}`, 'error');
    } finally {
        btnGuardar.disabled = false;
        btnGuardar.innerHTML = '<span class="text-2xl">📤</span><span>ENVIAR FOTOS AL SERVIDOR</span>';
    }
}

/**
 * Abre la ficha de un tutor (primera mascota asociada)
 */
function verTutorDetalle(jsonStr) {
    try {
        const tutor = JSON.parse(jsonStr);
        const mascota = resultadosBusqueda.find(r =>
            (r.tutor || r.tutor_nombre || r.Tutor_Nombre) === tutor.nombre &&
            (r.telefono || r.tutor_telefono || r.Tutor_Telefono) === tutor.telefono
        );
        if (mascota) {
            mascotaSeleccionada = mascota;
            mostrarFichaModal(mascota);
        }
    } catch (e) {
        console.error('Error al abrir tutor:', e);
        showToast('Error al abrir informacion del tutor', 'error');
    }
}

// Event listener para Enter en campos de búsqueda
document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        const activeElement = document.activeElement;
        if (activeElement && activeElement.id && CAMPOS_FILTRO[activeElement.id]) {
            buscarAvanzado();
        }
    }
});

// Sincronizar chips cuando cambian los inputs
document.addEventListener('DOMContentLoaded', function() {
    Object.keys(CAMPOS_FILTRO).forEach(id => {
        const campo = document.getElementById(id);
        if (campo) {
            campo.addEventListener('input', sincronizarChips);
            campo.addEventListener('change', sincronizarChips);
        }
    });
});

// ============================================
// EXPORTAR FUNCIONES GLOBALES
// ============================================
window.showModule = showModule;
window.toggleMobileMenu = toggleMobileMenu;
window.previewImage = previewImage;
window.toggleCamposTutor = toggleCamposTutor;
window.buscarMascota = buscarMascota;
window.irABuscar = irABuscar;
window.cancelarEdicion = cancelarEdicion;
window.cargarMascotas = cargarMascotas;
window.toggleView = toggleView;
window.toggleVacunas = toggleVacunas;
window.agregarVacuna = agregarVacuna;
window.eliminarVacuna = eliminarVacuna;
window.toggleDesparasitaciones = toggleDesparasitaciones;
window.agregarDesparasitacion = agregarDesparasitacion;
window.eliminarDesparasitacion = eliminarDesparasitacion;
window.toggleMordeduras = toggleMordeduras;
window.agregarMordedura = agregarMordedura;
window.eliminarMordedura = eliminarMordedura;

// Funciones del módulo actualizar (variantes con prefijo edit-)
window.toggleCamposTutorEdit = toggleCamposTutorEdit;
window.toggleVacunasEdit = toggleVacunasEdit;
window.agregarVacunaEdit = agregarVacunaEdit;
window.eliminarVacunaEdit = eliminarVacunaEdit;
window.toggleDesparasitacionesEdit = toggleDesparasitacionesEdit;
window.agregarDesparasitacionEdit = agregarDesparasitacionEdit;
window.eliminarDesparasitacionEdit = eliminarDesparasitacionEdit;
window.toggleMordedurasEdit = toggleMordedurasEdit;
window.agregarMordeduraEdit = agregarMordeduraEdit;
window.eliminarMordeduraEdit = eliminarMordeduraEdit;

// Funciones de búsqueda avanzada
window.sincronizarChips = sincronizarChips;
window.limpiarCampo = limpiarCampo;
window.limpiarFiltros = limpiarFiltros;
window.buscarAvanzado = buscarAvanzado;
window.renderPaginaBusqueda = renderPaginaBusqueda;
window.verFichaMascota = verFichaMascota;
window.verTutorDetalle = verTutorDetalle;

// Funciones del modal de ficha completa
window.mostrarFichaModal = mostrarFichaModal;
window.cerrarFichaModal = cerrarFichaModal;
window.abrirActualizarDatos = abrirActualizarDatos;
window.abrirActualizarFotos = abrirActualizarFotos;
window.cerrarFotosModal = cerrarFotosModal;
window.previewNuevaFoto = previewNuevaFoto;
window.guardarNuevasFotos = guardarNuevasFotos;
