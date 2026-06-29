/**
 * Dashboard Analítico - Al Rescate
 * Filtros reactivos + selector de gráficos + Chart.js
 * Fuente: webhook n8n proxeado en /api/dashboard
 */

const DASHBOARD_URL = '/api/dashboard';

const dashState = {
    raw: [],
    cargado: false,
    cargando: false,
    charts: {},
    panelActivo: 'especie',
    filtros: {
        especie: '',
        sexo: '',
        raza: '',
        esterilizado: '',
        adopcion: '',
        situacion: '',
        desde: '',
        hasta: '',
        mes: '',
        anio: '',
    },
};

// ---------- Utilidades ----------
function parseJSONSafe(v) {
    if (!v) return [];
    if (Array.isArray(v)) return v;
    try { const r = JSON.parse(v); return Array.isArray(r) ? r : []; } catch { return []; }
}

function esVerdadero(v) {
    if (v === true) return true;
    if (v == null) return false;
    const s = String(v).trim().toLowerCase();
    return ['true','si','sí','1','yes','y'].includes(s);
}

function obtenerCampo(r, ...claves) {
    for (const k of claves) {
        if (r[k] != null && r[k] !== '') return r[k];
    }
    return '';
}

function normalizarFecha(v) {
    if (!v) return null;
    const s = String(v).trim();
    let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    const d = new Date(s);
    return isNaN(d) ? null : d;
}

function normalizarSituacion(v) {
    const s = String(v ?? '').trim().toLowerCase();
    if (!s) return '';
    if (s.includes('callejero') || s === 'abandonado') return 'callejero';
    if (s.includes('hogar_de_paso') || s === 'hogar de paso') return 'hogar_de_paso';
    if (s.includes('hogar_permanente') || s === 'hogar permanente') return 'hogar_permanente';
    return s;
}

function destruirChart(key) {
    if (dashState.charts[key]) {
        dashState.charts[key].destroy();
        delete dashState.charts[key];
    }
}

function mostrarEstado(html, tipo = 'info') {
    const el = document.getElementById('dash-status');
    if (!el) return;
    if (!html) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    const clases = { info:'status-loading', error:'status-error', loading:'status-loading' };
    el.className = `rounded-lg p-4 ${clases[tipo] || clases.info}`;
    el.innerHTML = html;
    el.classList.remove('hidden');
}

// ---------- Fetch ----------
async function cargarDashboard() {
    if (dashState.cargando) return;
    dashState.cargando = true;
    mostrarEstado('<div class="flex items-center gap-3"><div class="animate-spin rounded-full h-5 w-5" style="border:2px solid #4f46e5;border-top-color:transparent;"></div><span>Cargando datos del dashboard...</span></div>', 'loading');

    try {
        const authHeaders = (typeof Auth !== 'undefined') ? Auth.authHeaders() : {};
        const res = await fetch(DASHBOARD_URL, { method: 'GET', headers: authHeaders });
        if (res.status === 401 && typeof Auth !== 'undefined') { Auth.handleExpired(); return; }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        let registros = [];
        if (Array.isArray(data)) {
            registros = data;
        } else if (data && typeof data === 'object') {
            if (Array.isArray(data.data))   registros = data.data;
            else if (Array.isArray(data.rows))  registros = data.rows;
            else if (Array.isArray(data.items)) registros = data.items;
            else if (Array.isArray(data.result)) registros = data.result;
            else {
                const keys = Object.keys(data);
                if (keys.length > 1 && keys.every(k => /^\d+$/.test(k))) {
                    registros = keys.map(k => data[k]);
                } else {
                    registros = [data];
                }
            }
        }
        registros = registros.map(r =>
            (r && typeof r === 'object' && r.json && typeof r.json === 'object') ? r.json : r
        );

        dashState.raw = registros;
        dashState.cargado = true;
        mostrarEstado('', 'info');
        poblarFiltrosDinamicos();
        renderizarDashboard();
    } catch (err) {
        console.error('Error dashboard:', err);
        mostrarEstado(`<strong>No se pudieron cargar los datos.</strong><br><span class="text-sm">${err.message}</span>`, 'error');
    } finally {
        dashState.cargando = false;
    }
}

// ---------- Poblar filtros dinámicos (raza, año) ----------
function poblarFiltrosDinamicos() {
    const razasSet = new Set();
    const aniosSet = new Set();
    dashState.raw.forEach(r => {
        const raza = String(obtenerCampo(r, 'raza', 'Raza') || '').trim();
        if (raza) razasSet.add(raza);
        const f = normalizarFecha(obtenerCampo(r, 'fecha_registro', 'fecha_de_registro', 'fecha', 'created_at'));
        if (f) aniosSet.add(f.getFullYear());
    });

    const selRaza = document.getElementById('filter-raza');
    if (selRaza) {
        const prev = selRaza.value;
        const razas = Array.from(razasSet).sort((a,b) => a.localeCompare(b));
        selRaza.innerHTML = '<option value="">Todas las razas</option>' +
            razas.map(r => `<option value="${r}">${r}</option>`).join('');
        if (razas.includes(prev)) selRaza.value = prev;
    }

    const selAnio = document.getElementById('filter-anio');
    if (selAnio) {
        const prev = selAnio.value;
        const anios = Array.from(aniosSet).sort((a,b) => b-a);
        selAnio.innerHTML = '<option value="">Todos los años</option>' +
            anios.map(a => `<option value="${a}">${a}</option>`).join('');
        if (anios.includes(+prev)) selAnio.value = prev;
    }
}

// ---------- Aplicar filtros ----------
function obtenerRegistrosFiltrados() {
    const f = dashState.filtros;
    const desde = f.desde ? new Date(f.desde) : null;
    const hasta = f.hasta ? new Date(f.hasta) : null;
    if (hasta) hasta.setHours(23, 59, 59, 999);

    return dashState.raw.filter(r => {
        if (f.especie) {
            const e = String(obtenerCampo(r, 'especie', 'Especie')).trim().toLowerCase();
            if (e !== f.especie) return false;
        }
        if (f.sexo) {
            const s = String(obtenerCampo(r, 'sexo', 'Sexo')).trim().toLowerCase();
            const norm = (s === 'm') ? 'macho' : (s === 'h' || s === 'f') ? 'hembra' : s;
            if (norm !== f.sexo) return false;
        }
        if (f.raza) {
            const ra = String(obtenerCampo(r, 'raza', 'Raza')).trim();
            if (ra !== f.raza) return false;
        }
        if (f.esterilizado) {
            const est = esVerdadero(obtenerCampo(r, 'esterilizacion', 'esterilizado', 'Esterilizacion', 'Esterilizado'));
            if ((f.esterilizado === 'si') !== est) return false;
        }
        if (f.adopcion) {
            const ad = String(obtenerCampo(r, 'apto_adopcion', 'Apto_adopcion', 'aptoAdopcion')).trim().toLowerCase();
            const flag = (ad === 'si' || ad === 'sí' || ad === 'true' || ad === '1');
            if ((f.adopcion === 'si') !== flag) return false;
        }
        if (f.situacion) {
            const sit = normalizarSituacion(obtenerCampo(r, 'situacion_mascota', 'situacion', 'Situacion'));
            if (sit !== f.situacion) return false;
        }
        if (desde || hasta || f.mes || f.anio) {
            const fecha = normalizarFecha(obtenerCampo(r, 'fecha_registro', 'fecha_de_registro', 'fecha', 'created_at'));
            if (!fecha) return false;
            if (desde && fecha < desde) return false;
            if (hasta && fecha > hasta) return false;
            if (f.mes && (fecha.getMonth() + 1) !== +f.mes) return false;
            if (f.anio && fecha.getFullYear() !== +f.anio) return false;
        }
        return true;
    });
}

// ---------- Render ----------
function renderizarDashboard() {
    if (!dashState.cargado) return;
    const registros = obtenerRegistrosFiltrados();

    renderKPIs(registros);
    renderPanelActivo(registros);
}

function renderKPIs(registros) {
    const total = registros.length;
    let esterilizados = 0, adopcion = 0, alerta = 0;
    registros.forEach(r => {
        if (esVerdadero(obtenerCampo(r, 'esterilizacion', 'esterilizado'))) esterilizados++;
        const ad = String(obtenerCampo(r, 'apto_adopcion')).trim().toLowerCase();
        if (ad === 'si' || ad === 'sí' || ad === 'true' || ad === '1') adopcion++;
        if (esVerdadero(obtenerCampo(r, 'Alerta_mordedura', 'alerta_mordedura'))) alerta++;
    });
    const pct = (n, d) => d > 0 ? `${Math.round(n * 100 / d)}% del total` : '–';
    document.getElementById('kpi-total').textContent = total;
    document.getElementById('kpi-esterilizados').textContent = esterilizados;
    document.getElementById('kpi-esterilizados-pct').textContent = pct(esterilizados, total);
    document.getElementById('kpi-adopcion').textContent = adopcion;
    document.getElementById('kpi-adopcion-pct').textContent = pct(adopcion, total);
    document.getElementById('kpi-alerta').textContent = alerta;
    document.getElementById('kpi-alerta-pct').textContent = pct(alerta, total);
}

// Opciones reutilizables ------
const opcionesCircular = () => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: 'bottom',
            labels: {
                generateLabels: (chart) => {
                    const ds = chart.data.datasets[0] || {};
                    const data = ds.data || [];
                    const total = data.reduce((a, b) => a + (Number(b) || 0), 0);
                    return (chart.data.labels || []).map((label, i) => {
                        const v = Number(data[i]) || 0;
                        const p = total ? Math.round(v * 100 / total) : 0;
                        return {
                            text: `${label}: ${v} (${p}%)`,
                            fillStyle: ds.backgroundColor?.[i] || '#999',
                            strokeStyle: ds.backgroundColor?.[i] || '#999',
                            index: i,
                        };
                    });
                },
            },
        },
        tooltip: {
            callbacks: {
                label: (ctx) => {
                    const v = Number(ctx.parsed) || 0;
                    const total = (ctx.dataset.data || []).reduce((a, b) => a + (Number(b) || 0), 0);
                    const p = total ? Math.round(v * 100 / total) : 0;
                    return `${ctx.label}: ${v} (${p}%)`;
                },
            },
        },
    },
});

const yEntera = (vals) => {
    const max = Math.max(0, ...vals);
    return {
        beginAtZero: true,
        suggestedMax: max <= 1 ? 2 : Math.max(max + 1, Math.ceil(max * 1.15)),
        ticks: { precision: 0, stepSize: 1 },
    };
};

function toggleEmpty(panelKey, vacio) {
    const el = document.getElementById('empty-' + panelKey);
    if (el) el.classList.toggle('hidden', !vacio);
}

// Render por panel -------
function renderPanelActivo(registros) {
    switch (dashState.panelActivo) {
        case 'especie':       return renderEspecie(registros);
        case 'sexo':          return renderSexo(registros);
        case 'raza':          return renderRaza(registros);
        case 'esterilizacion': return renderEsterilizacion(registros);
        case 'situacion':     return renderSituacion(registros);
        case 'tenencia':      return renderTenencia(registros);
        case 'mordeduras':    return renderMordeduras(registros);
        case 'listado':       return renderListado(registros);
    }
}

function renderEspecie(registros) {
    const conteo = {};
    registros.forEach(r => {
        const e = String(obtenerCampo(r, 'especie', 'Especie')).trim().toLowerCase();
        if (e) conteo[e] = (conteo[e] || 0) + 1;
    });
    const labelsMap = { perro: '🐶 Perro', gato: '🐱 Gato' };
    const colorsMap = { perro: '#3b82f6', gato: '#ec4899' };
    const keys = Object.keys(conteo);
    const labels = keys.map(k => labelsMap[k] || k);
    const data = keys.map(k => conteo[k]);
    const colors = keys.map(k => colorsMap[k] || '#9ca3af');

    destruirChart('especie');
    toggleEmpty('especie', data.length === 0);
    if (data.length === 0) return;
    dashState.charts.especie = new Chart(document.getElementById('chart-especie'), {
        type: 'doughnut',
        data: { labels, datasets: [{ data, backgroundColor: colors }] },
        options: opcionesCircular(),
    });
}

function renderSexo(registros) {
    const conteo = { hembra: 0, macho: 0, otro: 0 };
    registros.forEach(r => {
        const s = String(obtenerCampo(r, 'sexo', 'Sexo')).trim().toLowerCase();
        if (s === 'macho' || s === 'm') conteo.macho++;
        else if (s === 'hembra' || s === 'h' || s === 'f') conteo.hembra++;
        else if (s) conteo.otro++;
    });
    const labels = [], data = [], colors = [];
    if (conteo.hembra) { labels.push('♀ Hembra'); data.push(conteo.hembra); colors.push('#ec4899'); }
    if (conteo.macho)  { labels.push('♂ Macho');  data.push(conteo.macho);  colors.push('#3b82f6'); }
    if (conteo.otro)   { labels.push('Otro/NE');  data.push(conteo.otro);   colors.push('#9ca3af'); }

    destruirChart('sexo');
    toggleEmpty('sexo', data.length === 0);
    if (data.length === 0) return;
    dashState.charts.sexo = new Chart(document.getElementById('chart-sexo'), {
        type: 'doughnut',
        data: { labels, datasets: [{ data, backgroundColor: colors }] },
        options: opcionesCircular(),
    });
}

function renderRaza(registros) {
    const conteo = {};
    registros.forEach(r => {
        const ra = String(obtenerCampo(r, 'raza', 'Raza') || '').trim();
        if (ra) conteo[ra] = (conteo[ra] || 0) + 1;
    });
    const entries = Object.entries(conteo).sort((a, b) => b[1] - a[1]);
    const labels = entries.map(e => e[0]);
    const data = entries.map(e => e[1]);

    destruirChart('raza');
    toggleEmpty('raza', data.length === 0);
    if (data.length === 0) return;
    dashState.charts.raza = new Chart(document.getElementById('chart-raza'), {
        type: 'bar',
        data: { labels, datasets: [{ label: 'Cantidad', data, backgroundColor: '#6366f1' }] },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { x: yEntera(data) },
        },
    });
}

function renderEsterilizacion(registros) {
    let estSi = 0, estNo = 0, adSi = 0, adNo = 0;
    registros.forEach(r => {
        if (esVerdadero(obtenerCampo(r, 'esterilizacion', 'esterilizado'))) estSi++; else estNo++;
        const ad = String(obtenerCampo(r, 'apto_adopcion')).trim().toLowerCase();
        if (ad === 'si' || ad === 'sí' || ad === 'true' || ad === '1') adSi++; else adNo++;
    });

    destruirChart('ester');
    destruirChart('adopcion');
    toggleEmpty('esterilizacion', registros.length === 0);
    if (registros.length === 0) return;

    dashState.charts.ester = new Chart(document.getElementById('chart-ester'), {
        type: 'doughnut',
        data: { labels: ['Sí esterilizado', 'No esterilizado'], datasets: [{ data: [estSi, estNo], backgroundColor: ['#10b981', '#9ca3af'] }] },
        options: opcionesCircular(),
    });
    dashState.charts.adopcion = new Chart(document.getElementById('chart-adopcion'), {
        type: 'doughnut',
        data: { labels: ['Apto adopción', 'No apto'], datasets: [{ data: [adSi, adNo], backgroundColor: ['#f59e0b', '#9ca3af'] }] },
        options: opcionesCircular(),
    });
}

function renderSituacion(registros) {
    const conteo = {};
    const etiquetas = {
        hogar_permanente: 'Hogar permanente',
        hogar_de_paso: 'Hogar de paso',
        callejero: 'Callejero',
    };
    registros.forEach(r => {
        const s = normalizarSituacion(obtenerCampo(r, 'situacion_mascota', 'situacion', 'Situacion'));
        if (s) conteo[s] = (conteo[s] || 0) + 1;
    });
    const keys = Object.keys(conteo);
    const labels = keys.map(k => etiquetas[k] || k);
    const data = keys.map(k => conteo[k]);
    const colors = ['#10b981', '#f59e0b', '#ef4444', '#6366f1', '#8b5cf6'];

    destruirChart('situacion');
    toggleEmpty('situacion', data.length === 0);
    if (data.length === 0) return;
    dashState.charts.situacion = new Chart(document.getElementById('chart-situacion'), {
        type: 'bar',
        data: { labels, datasets: [{ label: 'Animales', data, backgroundColor: colors.slice(0, keys.length) }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: yEntera(data) },
        },
    });
}

function renderTenencia(registros) {
    const etiquetas = {
        responsable: 'Responsable',
        irregular: 'Irregular',
        malas_condiciones: 'Malas condiciones',
    };
    const colorMap = {
        responsable: '#10b981',
        irregular: '#f59e0b',
        malas_condiciones: '#ef4444',
    };
    const conteo = {};
    registros.forEach(r => {
        const t = String(obtenerCampo(r, 'estado_tenencia', 'estado_de_tenencia') || '').trim().toLowerCase();
        if (t) conteo[t] = (conteo[t] || 0) + 1;
    });
    const keys = Object.keys(conteo);
    const labels = keys.map(k => etiquetas[k] || k);
    const data = keys.map(k => conteo[k]);
    const colors = keys.map(k => colorMap[k] || '#6366f1');

    destruirChart('tenencia');
    toggleEmpty('tenencia', data.length === 0);
    if (data.length === 0) return;
    dashState.charts.tenencia = new Chart(document.getElementById('chart-tenencia'), {
        type: 'doughnut',
        data: { labels, datasets: [{ data, backgroundColor: colors }] },
        options: opcionesCircular(),
    });
}

function renderMordeduras(registros) {
    let conAlerta = 0, sinAlerta = 0;
    const detalle = [];
    registros.forEach(r => {
        const alerta = esVerdadero(obtenerCampo(r, 'Alerta_mordedura', 'alerta_mordedura'));
        const mords = parseJSONSafe(obtenerCampo(r, 'mordeduras_json', 'mordeduras'));
        const totalMord = mords.length > 0
            ? mords.reduce((acc, m) => acc + (Number(m.total_mordeduras ?? m.cantidad ?? 1) || 0), 0)
            : Number(obtenerCampo(r, 'total_mordeduras')) || 0;
        if (alerta) conAlerta++; else sinAlerta++;
        if (totalMord > 0 || alerta) {
            const fechas = mords.map(m => m.fecha ?? m.f ?? '').filter(Boolean);
            detalle.push({
                nombre: obtenerCampo(r, 'nombre', 'Nombre') || '—',
                especie: String(obtenerCampo(r, 'especie', 'Especie') || '').toLowerCase(),
                sexo: String(obtenerCampo(r, 'sexo', 'Sexo') || '').toLowerCase(),
                total: totalMord,
                alerta,
                fecha: fechas.length ? fechas.join(', ') : (obtenerCampo(r, 'fecha_registro', 'fecha') || '—'),
            });
        }
    });

    const hayDatos = detalle.length > 0 || conAlerta > 0;
    document.getElementById('mord-content').classList.toggle('hidden', !hayDatos);
    toggleEmpty('mordeduras', !hayDatos);
    destruirChart('mordAlerta');
    destruirChart('mordAnimal');
    if (!hayDatos) return;

    dashState.charts.mordAlerta = new Chart(document.getElementById('chart-mord-alerta'), {
        type: 'doughnut',
        data: {
            labels: ['Con alerta', 'Sin alerta'],
            datasets: [{ data: [conAlerta, sinAlerta], backgroundColor: ['#ef4444', '#9ca3af'] }],
        },
        options: opcionesCircular(),
    });

    const conMord = detalle.filter(d => d.total > 0).sort((a, b) => b.total - a.total);
    dashState.charts.mordAnimal = new Chart(document.getElementById('chart-mord-animal'), {
        type: 'bar',
        data: {
            labels: conMord.map(d => d.nombre),
            datasets: [{
                label: 'Mordeduras',
                data: conMord.map(d => d.total),
                backgroundColor: conMord.map(d => d.alerta ? '#ef4444' : '#fca5a5'),
            }],
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: yEntera(conMord.map(d => d.total)) },
        },
    });

    const tbody = document.querySelector('#tabla-mordeduras tbody');
    tbody.innerHTML = detalle.map(d => `
        <tr>
            <td>${escapeHtml(d.nombre)}</td>
            <td><span class="tag tag-${d.especie === 'gato' ? 'gato' : 'perro'}">${d.especie ? capitalizar(d.especie) : '—'}</span></td>
            <td>${capitalizar(d.sexo) || '—'}</td>
            <td><strong>${d.total}</strong></td>
            <td><span class="tag tag-${d.alerta ? 'no' : 'si'}">${d.alerta ? 'Sí' : 'No'}</span></td>
            <td>${escapeHtml(d.fecha)}</td>
        </tr>
    `).join('');
}

function renderListado(registros) {
    const tbody = document.querySelector('#tabla-listado tbody');
    toggleEmpty('listado', registros.length === 0);
    if (registros.length === 0) { tbody.innerHTML = ''; return; }

    tbody.innerHTML = registros.map(r => {
        const especie = String(obtenerCampo(r, 'especie', 'Especie') || '').toLowerCase();
        const ester = esVerdadero(obtenerCampo(r, 'esterilizacion', 'esterilizado'));
        const ad = String(obtenerCampo(r, 'apto_adopcion') || '').trim().toLowerCase();
        const adFlag = (ad === 'si' || ad === 'sí' || ad === 'true' || ad === '1');
        return `
            <tr>
                <td><strong>${escapeHtml(obtenerCampo(r, 'nombre', 'Nombre') || '—')}</strong></td>
                <td><span class="tag tag-${especie === 'gato' ? 'gato' : 'perro'}">${especie ? capitalizar(especie) : '—'}</span></td>
                <td>${escapeHtml(obtenerCampo(r, 'raza', 'Raza') || '—')}</td>
                <td>${capitalizar(String(obtenerCampo(r, 'sexo', 'Sexo') || '').toLowerCase()) || '—'}</td>
                <td>${escapeHtml(obtenerCampo(r, 'edad_aproximada', 'edad') || '—')}</td>
                <td><span class="tag tag-${ester ? 'si' : 'no'}">${ester ? 'Sí' : 'No'}</span></td>
                <td><span class="tag tag-${adFlag ? 'si' : 'no'}">${adFlag ? 'Sí' : 'No'}</span></td>
                <td>${escapeHtml(obtenerCampo(r, 'fecha_registro', 'fecha_de_registro', 'fecha') || '—')}</td>
            </tr>
        `;
    }).join('');
}

function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}
function capitalizar(s) {
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Eventos ----------
function inicializarEventosDashboard() {
    if (dashState._inicializado) return;
    dashState._inicializado = true;

    document.querySelectorAll('#dash-sidebar .pills').forEach(grupo => {
        const filtro = grupo.dataset.filter;
        grupo.addEventListener('click', (e) => {
            const btn = e.target.closest('.pill');
            if (!btn) return;
            grupo.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            dashState.filtros[filtro] = btn.dataset.value;
            renderizarDashboard();
        });
    });

    const onChange = (id, key) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', () => {
            dashState.filtros[key] = el.value;
            renderizarDashboard();
        });
    };
    onChange('filter-raza', 'raza');
    onChange('filter-desde', 'desde');
    onChange('filter-hasta', 'hasta');
    onChange('filter-mes', 'mes');
    onChange('filter-anio', 'anio');

    document.querySelectorAll('#chart-selector .chart-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#chart-selector .chart-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            dashState.panelActivo = btn.dataset.tab;
            document.querySelectorAll('#modulo-dashboard .chart-panel').forEach(p => {
                p.classList.toggle('active', p.dataset.panel === dashState.panelActivo);
            });
            renderPanelActivo(obtenerRegistrosFiltrados());
        });
    });
}

function limpiarFiltrosDashboard() {
    dashState.filtros = {
        especie: '', sexo: '', raza: '', esterilizado: '', adopcion: '',
        situacion: '', desde: '', hasta: '', mes: '', anio: '',
    };
    document.querySelectorAll('#dash-sidebar .pills').forEach(grupo => {
        grupo.querySelectorAll('.pill').forEach(p => {
            p.classList.toggle('active', p.dataset.value === '');
        });
    });
    ['filter-raza','filter-desde','filter-hasta','filter-mes','filter-anio'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    renderizarDashboard();
}

function recargarDashboard() {
    dashState.cargado = false;
    cargarDashboard();
}

// Hook: cuando se muestra el módulo dashboard, inicializa y carga
const _showModuleOriginal = window.showModule;
window.showModule = function(moduleName) {
    if (typeof _showModuleOriginal === 'function') _showModuleOriginal(moduleName);
    if (moduleName === 'dashboard') {
        inicializarEventosDashboard();
        if (!dashState.cargado && !dashState.cargando) cargarDashboard();
    }
};

window.recargarDashboard = recargarDashboard;
window.cargarDashboard = cargarDashboard;
window.limpiarFiltrosDashboard = limpiarFiltrosDashboard;
