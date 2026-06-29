#!/usr/bin/env python3
"""Servidor Flask — Al Rescate. Autenticación JWT + proxy a n8n."""

import os, sqlite3, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Flask, request, jsonify, send_from_directory
import jwt
import bcrypt

# ── Config ────────────────────────────────────────────────────────────────────
BASE_DIR           = os.path.dirname(os.path.abspath(__file__))
DB_PATH            = os.path.join(BASE_DIR, 'users.db')

# Carga opcional de un archivo .env local (sin dependencias externas).
_ENV_FILE = os.path.join(BASE_DIR, '.env')
if os.path.isfile(_ENV_FILE):
    with open(_ENV_FILE) as _f:
        for _line in _f:
            _line = _line.strip()
            if _line and not _line.startswith('#') and '=' in _line:
                _k, _, _v = _line.partition('=')
                os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

PORT               = int(os.environ.get('PORT', 8090))
SECRET_KEY         = os.environ.get('JWT_SECRET')
if not SECRET_KEY:
    raise RuntimeError(
        "Falta la variable de entorno JWT_SECRET. "
        "Define un secreto fuerte antes de iniciar el servidor (ver .env.example)."
    )

# URLs de los webhooks de n8n — se configuran por variables de entorno.
# Nunca incluyas las URLs reales (contienen UUIDs que actúan como secretos) en el repositorio.
WEBHOOK_BASE       = os.environ.get('WEBHOOK_BASE', '')
WEBHOOK_REGISTRO   = os.environ.get('WEBHOOK_REGISTRO', '')
WEBHOOK_DASHBOARD  = os.environ.get('WEBHOOK_DASHBOARD', '')
WEBHOOK_ACTUALIZAR = os.environ.get('WEBHOOK_ACTUALIZAR', '')
WEBHOOK_FOTOS      = os.environ.get('WEBHOOK_FOTOS', '')

ROLE_PERMISSIONS = {
    'admin':       {'registro', 'consulta', 'actualizar', 'dashboard', 'buscar', 'users'},
    'operador':    {'registro', 'consulta', 'actualizar', 'dashboard', 'buscar'},
    'registrador': {'registro', 'consulta', 'actualizar', 'buscar'},
}

app = Flask(__name__, static_folder=BASE_DIR)


# ── Database ──────────────────────────────────────────────────────────────────

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute('''CREATE TABLE IF NOT EXISTS users (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        username      TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role          TEXT NOT NULL CHECK(role IN ('admin','operador','registrador')),
        active        INTEGER NOT NULL DEFAULT 1,
        created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    )''')
    if conn.execute('SELECT COUNT(*) FROM users').fetchone()[0] == 0:
        pw = bcrypt.hashpw(b'admin123', bcrypt.gensalt()).decode()
        conn.execute(
            'INSERT INTO users (username, password_hash, role) VALUES (?,?,?)',
            ('admin', pw, 'admin')
        )
        print("  Usuario inicial creado: admin / admin123")
    conn.commit()
    conn.close()


# ── Auth middleware ───────────────────────────────────────────────────────────

def require_auth(*perms):
    def decorator(f):
        @wraps(f)
        def wrapped(*args, **kwargs):
            header = request.headers.get('Authorization', '')
            token  = header[7:] if header.startswith('Bearer ') else ''
            if not token:
                return jsonify({'error': 'No autorizado'}), 401
            try:
                payload = jwt.decode(token, SECRET_KEY, algorithms=['HS256'])
            except jwt.ExpiredSignatureError:
                return jsonify({'error': 'Sesión expirada, inicia sesión de nuevo'}), 401
            except jwt.InvalidTokenError:
                return jsonify({'error': 'Token inválido'}), 401

            user_perms = ROLE_PERMISSIONS.get(payload.get('role', ''), set())
            for p in perms:
                if p not in user_perms:
                    return jsonify({'error': 'Sin permisos para esta acción'}), 403

            request.current_user = payload
            return f(*args, **kwargs)
        return wrapped
    return decorator


# ── Auth endpoints ────────────────────────────────────────────────────────────

@app.route('/auth/login', methods=['POST'])
def login():
    data     = request.get_json(silent=True) or {}
    username = str(data.get('username', '')).strip()
    password = str(data.get('password', '')).encode()

    if not username or not password:
        return jsonify({'error': 'Usuario y contraseña requeridos'}), 400

    conn = get_db()
    row  = conn.execute(
        'SELECT * FROM users WHERE username=? AND active=1', (username,)
    ).fetchone()
    conn.close()

    if not row or not bcrypt.checkpw(password, row['password_hash'].encode()):
        return jsonify({'error': 'Usuario o contraseña incorrectos'}), 401

    exp   = datetime.now(timezone.utc) + timedelta(hours=8)
    token = jwt.encode(
        {'sub': str(row['id']), 'username': row['username'], 'role': row['role'], 'exp': exp},
        SECRET_KEY, algorithm='HS256'
    )
    return jsonify({
        'token': token,
        'user': {'id': row['id'], 'username': row['username'], 'role': row['role']}
    })


@app.route('/auth/me', methods=['GET'])
@require_auth()
def me():
    return jsonify(request.current_user)


# ── User management (admin only) ──────────────────────────────────────────────

@app.route('/auth/users', methods=['GET'])
@require_auth('users')
def list_users():
    conn = get_db()
    rows = conn.execute(
        'SELECT id, username, role, active, created_at FROM users ORDER BY id'
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route('/auth/users', methods=['POST'])
@require_auth('users')
def create_user():
    data     = request.get_json(silent=True) or {}
    username = str(data.get('username', '')).strip()
    password = str(data.get('password', '')).encode()
    role     = data.get('role', '')

    if not username or not password or role not in ROLE_PERMISSIONS:
        return jsonify({'error': 'Datos inválidos (usuario, contraseña y rol requeridos)'}), 400

    pw_hash = bcrypt.hashpw(password, bcrypt.gensalt()).decode()
    try:
        conn = get_db()
        conn.execute(
            'INSERT INTO users (username, password_hash, role) VALUES (?,?,?)',
            (username, pw_hash, role)
        )
        conn.commit()
        conn.close()
        return jsonify({'message': 'Usuario creado exitosamente'}), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': 'El nombre de usuario ya existe'}), 409


@app.route('/auth/users/<int:uid>', methods=['PUT'])
@require_auth('users')
def update_user(uid):
    data    = request.get_json(silent=True) or {}
    updates, params = [], []

    if 'role' in data:
        if data['role'] not in ROLE_PERMISSIONS:
            return jsonify({'error': 'Rol inválido'}), 400
        updates.append('role=?')
        params.append(data['role'])

    if data.get('password'):
        # Al cambiar su propia contraseña, verificar la actual
        if str(uid) == str(request.current_user.get('sub')):
            old_pw = str(data.get('old_password', '')).encode()
            if not old_pw:
                return jsonify({'error': 'Se requiere la contraseña actual'}), 400
            conn2 = get_db()
            row = conn2.execute('SELECT password_hash FROM users WHERE id=?', (uid,)).fetchone()
            conn2.close()
            if not row or not bcrypt.checkpw(old_pw, row['password_hash'].encode()):
                return jsonify({'error': 'Contraseña actual incorrecta'}), 400
        pw = bcrypt.hashpw(str(data['password']).encode(), bcrypt.gensalt()).decode()
        updates.append('password_hash=?')
        params.append(pw)

    if 'active' in data:
        updates.append('active=?')
        params.append(1 if data['active'] else 0)

    if not updates:
        return jsonify({'message': 'Sin cambios'}), 200

    params.append(uid)
    conn = get_db()
    conn.execute(f'UPDATE users SET {", ".join(updates)} WHERE id=?', params)
    conn.commit()
    conn.close()
    return jsonify({'message': 'Usuario actualizado'})


@app.route('/auth/users/<int:uid>', methods=['DELETE'])
@require_auth('users')
def delete_user(uid):
    if str(uid) == str(request.current_user.get('sub')):
        return jsonify({'error': 'No puedes desactivarte a ti mismo'}), 400
    conn = get_db()
    conn.execute('UPDATE users SET active=0 WHERE id=?', (uid,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Usuario desactivado'})


# ── Proxy helper ──────────────────────────────────────────────────────────────

def _proxy(url, method, body=None):
    try:
        req = urllib.request.Request(
            url, data=body,
            headers={'Content-Type': 'application/json'},
            method=method
        )
        with urllib.request.urlopen(req, timeout=180) as resp:
            raw = resp.read()
            return app.response_class(raw, status=200, mimetype='application/json')
    except urllib.error.HTTPError as exc:
        raw = exc.read() or b'{"error":"HTTP Error"}'
        return app.response_class(raw, status=exc.code, mimetype='application/json')
    except Exception as exc:
        return jsonify({'error': str(exc)}), 500


# ── API proxy routes (protegidas por JWT) ─────────────────────────────────────

@app.route('/api/registro', methods=['POST'])
@require_auth('registro')
def api_registro():
    return _proxy(WEBHOOK_REGISTRO, 'POST', request.get_data())


@app.route('/api/actualizar', methods=['POST', 'PUT'])
@require_auth('actualizar')
def api_actualizar():
    return _proxy(WEBHOOK_ACTUALIZAR, 'POST', request.get_data())


@app.route('/api/fotos', methods=['POST'])
@require_auth('actualizar')
def api_fotos():
    return _proxy(WEBHOOK_FOTOS, 'POST', request.get_data())


@app.route('/api/consulta', methods=['GET', 'POST'])
@require_auth('consulta')
def api_consulta():
    qs   = request.query_string.decode()
    url  = f"{WEBHOOK_BASE}{'?' + qs if qs else ''}"
    body = request.get_data() if request.method == 'POST' else None
    return _proxy(url, request.method, body)


@app.route('/api/buscar', methods=['GET', 'POST'])
@require_auth('buscar')
def api_buscar():
    qs   = request.query_string.decode()
    url  = f"{WEBHOOK_BASE}{'?' + qs if qs else ''}"
    body = request.get_data() if request.method == 'POST' else None
    return _proxy(url, request.method, body)


@app.route('/api/dashboard', methods=['GET'])
@require_auth('dashboard')
def api_dashboard():
    qs  = request.query_string.decode()
    url = f"{WEBHOOK_DASHBOARD}{'?' + qs if qs else ''}"
    return _proxy(url, 'GET')


# ── Static files ──────────────────────────────────────────────────────────────

@app.route('/', defaults={'path': 'index.html'})
@app.route('/<path:path>')
def static_files(path):
    full = os.path.join(BASE_DIR, path)
    if os.path.isfile(full):
        return send_from_directory(BASE_DIR, path)
    return send_from_directory(BASE_DIR, 'index.html')


# ── Main ──────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    init_db()
    print(f"\nServidor Al Rescate en http://localhost:{PORT}\n")
    app.run(host='0.0.0.0', port=PORT, debug=False, threaded=True)
