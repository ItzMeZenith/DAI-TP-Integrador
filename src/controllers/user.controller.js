const { pool } = require('../db/pool');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

function isValidEmail(email) {
  return /^[\w-.]+@([\w-]+\.)+[\w-]{2,4}$/.test(email);
}

function signToken(user) {
  const payload = {
    id: user.id,
    first_name: user.first_name,
    last_name: user.last_name,
    username: user.username,
  };
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

exports.register = async (req, res) => {
  try {
    const { first_name, last_name, username, password } = req.body;

    if (!first_name || first_name.trim().length < 3 || !last_name || last_name.trim().length < 3) {
      return res.status(400).json({ success: false, message: 'Los campos first_name y last_name deben tener al menos 3 letras.' });
    }
    if (!isValidEmail(username)) {
      return res.status(400).json({ success: false, message: 'El email es invalido.' });
    }
    if (!password || password.length < 3) {
      return res.status(400).json({ success: false, message: 'El password debe tener al menos 3 caracteres.' });
    }

    const existing = await pool.query('SELECT id FROM "user" WHERE username = $1', [username]);
    if (existing.rowCount > 0) {
      return res.status(400).json({ success: false, message: 'El usuario ya existe.' });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const insert = await pool.query(
      'INSERT INTO "user" (first_name, last_name, username, password) VALUES ($1,$2,$3,$4) RETURNING id, first_name, last_name, username',
      [first_name.trim(), last_name.trim(), username.toLowerCase(), password_hash]
    );

    return res.status(201).json(insert.rows[0]);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!isValidEmail(username)) {
      return res.status(400).json({ success: false, message: 'El email es invalido.', token: '' });
    }
    const result = await pool.query(
      'SELECT id, first_name, last_name, username, password FROM "user" WHERE username = $1',
      [username.toLowerCase()]
    );
    if (result.rowCount === 0) {
      return res.status(401).json({ success: false, message: 'Usuario o clave inválida.', token: '' });
    }
    const user = result.rows[0];
    const passwordOk = await bcrypt.compare(password, user.password);
    if (!passwordOk) {
      return res.status(401).json({ success: false, message: 'Usuario o clave inválida.', token: '' });
    }
    const token = signToken(user);
    return res.status(200).json({ success: true, message: '', token });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Internal server error', token: '' });
  }
};


