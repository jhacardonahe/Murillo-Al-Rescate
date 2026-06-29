/**
 * Auth Module — Al Rescate
 * Autenticación JWT y permisos por rol
 */

const AUTH_TOKEN_KEY = 'ar_token';
const AUTH_USER_KEY  = 'ar_user';

const ROLE_PERMISSIONS = {
    admin:       ['registro', 'consulta', 'actualizar', 'dashboard', 'buscar', 'users'],
    operador:    ['registro', 'consulta', 'actualizar', 'dashboard', 'buscar'],
    registrador: ['registro', 'consulta', 'actualizar', 'buscar'],
};

const ROLE_LABELS = { admin: 'Administrador', operador: 'Operador', registrador: 'Registrador' };

// ── Auth object ───────────────────────────────────────────────────────────────

const Auth = {
    getToken() { return localStorage.getItem(AUTH_TOKEN_KEY); },
    getUser()  { return JSON.parse(localStorage.getItem(AUTH_USER_KEY) || 'null'); },

    isLoggedIn() {
        const token = this.getToken();
        if (!token) return false;
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            return payload.exp * 1000 > Date.now();
        } catch { return false; }
    },

    can(permission) {
        const user = this.getUser();
        if (!user) return false;
        return (ROLE_PERMISSIONS[user.role] || []).includes(permission);
    },

    authHeaders() {
        const token = this.getToken();
        return token ? { 'Authorization': `Bearer ${token}` } : {};
    },

    async login(username, password) {
        const res  = await fetch('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al iniciar sesión');
        localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
        return data.user;
    },

    logout() {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        _showLoginScreen();
    },

    handleExpired() {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        if (typeof showToast === 'function') showToast('Sesión expirada, inicia sesión de nuevo', 'warning');
        _showLoginScreen();
    }
};

window.Auth = Auth;


// ── Screen transitions ────────────────────────────────────────────────────────

function _showLoginScreen() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('app-header').classList.add('hidden');
    document.getElementById('app-content').classList.add('hidden');
    document.getElementById('login-error').textContent = '';
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
}

function _showAppScreen(user) {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-header').classList.remove('hidden');
    document.getElementById('app-content').classList.remove('hidden');
    _applyRoleUI(user);
}

function _applyRoleUI(user) {
    // Header: nombre + rol
    document.getElementById('header-username').textContent = user.username;
    document.getElementById('header-role').textContent = ROLE_LABELS[user.role] || user.role;
    const mobEl = document.getElementById('mob-header-username');
    if (mobEl) mobEl.textContent = `${user.username} · ${ROLE_LABELS[user.role] || user.role}`;

    // Mostrar/ocultar botones de nav según permisos
    const navMap = {
        'nav-registro':   'registro',
        'nav-actualizar': 'actualizar',
        'nav-consulta':   'consulta',
        'nav-dashboard':  'dashboard',
        'nav-usuarios':   'users',
        'mob-nav-registro':   'registro',
        'mob-nav-actualizar': 'actualizar',
        'mob-nav-consulta':   'consulta',
        'mob-nav-dashboard':  'dashboard',
        'mob-nav-usuarios':   'users',
    };

    let firstModule = null;
    Object.entries(navMap).forEach(([btnId, perm]) => {
        const btn = document.getElementById(btnId);
        if (!btn) return;
        const allowed = Auth.can(perm);
        btn.style.display = allowed ? '' : 'none';
        if (allowed && !firstModule && btnId.startsWith('nav-')) {
            firstModule = perm === 'users' ? 'usuarios' : perm;
        }
    });

    if (firstModule && typeof showModule === 'function') {
        showModule(firstModule);
        if (firstModule === 'usuarios') loadUsers();
    }
}


// ── Login form ────────────────────────────────────────────────────────────────

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl  = document.getElementById('login-error');
    const btn      = document.getElementById('login-btn');

    errorEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Iniciando sesión...';

    try {
        const user = await Auth.login(username, password);
        _showAppScreen(user);
    } catch (err) {
        errorEl.textContent = err.message;
        document.getElementById('login-password').value = '';
        document.getElementById('login-password').focus();
    } finally {
        btn.disabled = false;
        btn.textContent = 'Ingresar';
    }
}

window.handleLogin = handleLogin;


// ── User management ───────────────────────────────────────────────────────────

async function loadUsers() {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-gray-400">Cargando...</td></tr>';
    try {
        const res = await fetch('/auth/users', { headers: Auth.authHeaders() });
        if (res.status === 401) { Auth.handleExpired(); return; }
        if (!res.ok) throw new Error('Error al cargar usuarios');
        renderUsersTable(await res.json());
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-red-500">${err.message}</td></tr>`;
    }
}

function _escHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _roleColor(role) {
    return {
        admin: 'bg-purple-100 text-purple-700',
        operador: 'bg-blue-100 text-blue-700',
        registrador: 'bg-emerald-100 text-emerald-700'
    }[role] || 'bg-gray-100 text-gray-600';
}

function renderUsersTable(users) {
    const tbody   = document.getElementById('users-table-body');
    const current = Auth.getUser();
    tbody.innerHTML = users.map(u => `
        <tr class="border-b hover:bg-gray-50 transition-colors">
            <td class="py-3 px-4 font-medium text-gray-800">${_escHtml(u.username)}</td>
            <td class="py-3 px-4">
                <span class="px-2 py-1 rounded-full text-xs font-semibold ${_roleColor(u.role)}">
                    ${ROLE_LABELS[u.role] || u.role}
                </span>
            </td>
            <td class="py-3 px-4">
                <span class="px-2 py-1 rounded-full text-xs font-semibold ${u.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
                    ${u.active ? 'Activo' : 'Inactivo'}
                </span>
            </td>
            <td class="py-3 px-4 text-xs text-gray-400">${(u.created_at || '').slice(0, 10)}</td>
            <td class="py-3 px-4">
                <div class="flex gap-2">
                    <button onclick="openEditUser(${u.id}, '${_escHtml(u.username)}', '${u.role}', ${u.active})"
                        class="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 font-medium">
                        Editar
                    </button>
                    ${current && u.id !== current.id ? `
                    <button onclick="toggleUserActive(${u.id}, ${u.active})"
                        class="px-3 py-1 text-xs rounded font-medium ${u.active
                            ? 'bg-red-100 text-red-700 hover:bg-red-200'
                            : 'bg-green-100 text-green-700 hover:bg-green-200'}">
                        ${u.active ? 'Desactivar' : 'Activar'}
                    </button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

async function handleCreateUser(e) {
    e.preventDefault();
    const username  = document.getElementById('new-username').value.trim();
    const password  = document.getElementById('new-password').value;
    const pwConfirm = document.getElementById('new-password-confirm').value;
    const role      = document.getElementById('new-role').value;
    const errorEl   = document.getElementById('new-user-error');
    errorEl.textContent = '';

    if (password !== pwConfirm) {
        errorEl.textContent = 'Las contraseñas no coinciden';
        return;
    }

    try {
        const res  = await fetch('/auth/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...Auth.authHeaders() },
            body: JSON.stringify({ username, password, role })
        });
        const data = await res.json();
        if (res.status === 401) { Auth.handleExpired(); return; }
        if (!res.ok) throw new Error(data.error);
        if (typeof showToast === 'function') showToast('Usuario creado exitosamente', 'success');
        document.getElementById('form-new-user').reset();
        loadUsers();
    } catch (err) {
        errorEl.textContent = err.message;
    }
}

function openEditUser(id, username, role, active) {
    const currentUser = Auth.getUser();
    const isOwnAccount = currentUser && currentUser.id === id;

    document.getElementById('edit-user-id').value           = id;
    document.getElementById('edit-username-display').textContent = username;
    document.getElementById('edit-role').value              = role;
    document.getElementById('edit-active').checked          = !!active;
    document.getElementById('edit-password').value          = '';
    document.getElementById('edit-old-password').value      = '';
    document.getElementById('edit-password-confirm').value  = '';
    document.getElementById('edit-user-error').textContent  = '';

    // Mostrar "contraseña actual" solo al editar la propia cuenta
    document.getElementById('edit-old-password-section').classList.toggle('hidden', !isOwnAccount);
    // El campo confirmar siempre visible cuando hay sección de contraseña
    document.getElementById('edit-confirm-password-section').classList.remove('hidden');

    document.getElementById('edit-user-modal').classList.remove('hidden');
}

function closeEditUser() {
    document.getElementById('edit-user-modal').classList.add('hidden');
}

async function handleEditUser(e) {
    e.preventDefault();
    const id          = parseInt(document.getElementById('edit-user-id').value);
    const role        = document.getElementById('edit-role').value;
    const active      = document.getElementById('edit-active').checked;
    const password    = document.getElementById('edit-password').value;
    const pwConfirm   = document.getElementById('edit-password-confirm').value;
    const oldPassword = document.getElementById('edit-old-password').value;
    const errorEl     = document.getElementById('edit-user-error');
    errorEl.textContent = '';

    // Validar contraseñas solo si se está cambiando
    if (password) {
        if (password !== pwConfirm) {
            errorEl.textContent = 'Las contraseñas nuevas no coinciden';
            return;
        }
        const currentUser = Auth.getUser();
        const isOwnAccount = currentUser && currentUser.id === id;
        if (isOwnAccount && !oldPassword) {
            errorEl.textContent = 'Debes ingresar tu contraseña actual';
            return;
        }
    }

    const body = { role, active };
    if (password) {
        body.password = password;
        body.old_password = oldPassword;
    }

    try {
        const res  = await fetch(`/auth/users/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', ...Auth.authHeaders() },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (res.status === 401) { Auth.handleExpired(); return; }
        if (!res.ok) throw new Error(data.error);
        if (typeof showToast === 'function') showToast('Usuario actualizado', 'success');
        closeEditUser();
        loadUsers();
    } catch (err) {
        errorEl.textContent = err.message;
    }
}

async function toggleUserActive(id, currentActive) {
    const res = await fetch(`/auth/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...Auth.authHeaders() },
        body: JSON.stringify({ active: !currentActive })
    });
    if (res.ok) {
        if (typeof showToast === 'function')
            showToast(currentActive ? 'Usuario desactivado' : 'Usuario activado', 'success');
        loadUsers();
    }
}

window.loadUsers       = loadUsers;
window.openEditUser    = openEditUser;
window.closeEditUser   = closeEditUser;
window.toggleUserActive = toggleUserActive;


// ── Bootstrap ─────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    // Login form
    document.getElementById('login-form').addEventListener('submit', handleLogin);

    // New user form
    const formNew = document.getElementById('form-new-user');
    if (formNew) formNew.addEventListener('submit', handleCreateUser);

    // Edit user form
    const formEdit = document.getElementById('form-edit-user');
    if (formEdit) formEdit.addEventListener('submit', handleEditUser);

    // Cerrar modal edición con Escape
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            const modal = document.getElementById('edit-user-modal');
            if (modal && !modal.classList.contains('hidden')) closeEditUser();
        }
    });

    // Verificar sesión activa
    if (Auth.isLoggedIn()) {
        _showAppScreen(Auth.getUser());
    } else {
        _showLoginScreen();
    }
});
