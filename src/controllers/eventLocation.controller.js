const { pool } = require('../db/pool');

function validatePayload(p) {
  if (!p.name || p.name.trim().length < 3) throw Object.assign(new Error('El nombre es inválido'), { status: 400 });
  if (!p.full_address || p.full_address.trim().length < 3) throw Object.assign(new Error('La dirección es inválida'), { status: 400 });
  if (!p.id_location) throw Object.assign(new Error('id_location requerido'), { status: 400 });
  if (!p.max_capacity || Number(p.max_capacity) <= 0) throw Object.assign(new Error('max_capacity debe ser mayor a cero'), { status: 400 });
}

exports.listMine = async (req, res) => {
  const r = await pool.query('SELECT * FROM event_location WHERE id_creator_user = $1 ORDER BY id DESC', [req.user.id]);
  res.json({ collection: r.rows });
};

exports.getOne = async (req, res) => {
  const { id } = req.params;
  const r = await pool.query('SELECT * FROM event_location WHERE id = $1 AND id_creator_user = $2', [id, req.user.id]);
  if (r.rowCount === 0) return res.status(404).json({ message: 'Not found' });
  res.json(r.rows[0]);
};

exports.create = async (req, res, next) => {
  try {
    const p = req.body;
    validatePayload(p);
    // ensure location exists
    const loc = await pool.query('SELECT id FROM location WHERE id = $1', [p.id_location]);
    if (loc.rowCount === 0) return res.status(400).json({ message: 'El id_location es inexistente.' });
    const ins = await pool.query(
      `INSERT INTO event_location(name, full_address, latitude, longitude, max_capacity, id_location, id_creator_user)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [p.name.trim(), p.full_address.trim(), p.latitude || null, p.longitude || null, p.max_capacity, p.id_location, req.user.id]
    );
    res.status(201).json(ins.rows[0]);
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const p = req.body;
    if (!p.id) return res.status(400).json({ message: 'id requerido' });
    validatePayload(p);
    const own = await pool.query('SELECT id FROM event_location WHERE id=$1 AND id_creator_user=$2', [p.id, req.user.id]);
    if (own.rowCount === 0) return res.status(404).json({ message: 'Not found' });
    const up = await pool.query(
      `UPDATE event_location SET name=$1, full_address=$2, latitude=$3, longitude=$4, max_capacity=$5, id_location=$6 WHERE id=$7 RETURNING *`,
      [p.name.trim(), p.full_address.trim(), p.latitude || null, p.longitude || null, p.max_capacity, p.id_location, p.id]
    );
    res.json(up.rows[0]);
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    const own = await pool.query('SELECT id FROM event_location WHERE id=$1 AND id_creator_user=$2', [id, req.user.id]);
    if (own.rowCount === 0) return res.status(404).json({ message: 'Not found' });
    // ensure no events reference it
    const ref = await pool.query('SELECT 1 FROM event WHERE id_event_location=$1 LIMIT 1', [id]);
    if (ref.rowCount > 0) return res.status(400).json({ message: 'Hay eventos utilizando esta ubicación' });
    await pool.query('DELETE FROM event_location WHERE id=$1', [id]);
    res.json({ success: true });
  } catch (err) { next(err); }
};


