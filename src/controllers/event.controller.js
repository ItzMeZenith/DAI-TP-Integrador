const { pool } = require('../db/pool');

function parsePagination(query) {
  const page = Math.max(parseInt(query.page || '1', 10), 1);
  const pageSize = Math.min(Math.max(parseInt(query.pageSize || '10', 10), 1), 100);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

exports.list = async (req, res) => {
  const { name, startdate, tag } = req.query;
  const { page, pageSize, offset } = parsePagination(req.query);

  const conditions = [];
  const params = [];

  if (name) {
    params.push(`%${name.toLowerCase()}%`);
    conditions.push(`LOWER(e.name) LIKE $${params.length}`);
  }
  if (startdate) {
    params.push(startdate);
    conditions.push(`DATE(e.start_date) = $${params.length}`);
  }
  if (tag) {
    params.push(tag.toLowerCase());
    conditions.push(`EXISTS (SELECT 1 FROM event_tag et JOIN tag t ON t.id = et.id_tag WHERE et.id_event = e.id AND LOWER(t.name) = $${params.length})`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const query = `
    SELECT e.id, e.name, e.description, e.start_date, e.duration_in_minutes, e.price,
           e.enabled_for_enrollment, e.max_assistance,
           json_build_object(
             'id', el.id,
             'name', el.name,
             'full_address', el.full_address,
             'latitude', el.latitude,
             'longitude', el.longitude,
             'max_capacity', el.max_capacity,
             'location', json_build_object(
               'id', l.id,
               'name', l.name,
               'latitude', l.latitude,
               'longitude', l.longitude,
               'province', json_build_object(
                 'id', p.id,
                 'name', p.name,
                 'full_name', p.full_name,
                 'latitude', p.latitude,
                 'longitude', p.longitude,
                 'display_order', p.display_order
               )
             )
           ) AS event_location,
           json_build_object('id', u.id, 'username', u.username, 'first_name', u.first_name, 'last_name', u.last_name) AS creator_user,
           COALESCE(
             (
               SELECT json_agg(json_build_object('id', t.id, 'name', t.name))
               FROM event_tag et JOIN tag t ON t.id = et.id_tag WHERE et.id_event = e.id
             ), '[]'::json
           ) AS tags
    FROM event e
    JOIN event_location el ON el.id = e.id_event_location
    JOIN location l ON l.id = el.id_location
    JOIN province p ON p.id = l.id_province
    JOIN "user" u ON u.id = e.id_creator_user
    ${where}
    ORDER BY e.start_date ASC
    LIMIT ${pageSize} OFFSET ${offset}
  `;

  const result = await pool.query(query, params);
  res.json({ collection: result.rows });
};

exports.detail = async (req, res) => {
  const { id } = req.params;
  const query = `
    SELECT e.*, 
      json_build_object(
        'id', el.id,
        'id_location', el.id_location,
        'name', el.name,
        'full_address', el.full_address,
        'max_capacity', el.max_capacity,
        'latitude', el.latitude,
        'longitude', el.longitude,
        'id_creator_user', el.id_creator_user,
        'location', json_build_object(
          'id', l.id,
          'name', l.name,
          'id_province', l.id_province,
          'latitude', l.latitude,
          'longitude', l.longitude,
          'province', json_build_object(
            'id', p.id,
            'name', p.name,
            'full_name', p.full_name,
            'latitude', p.latitude,
            'longitude', p.longitude,
            'display_order', p.display_order
          )
        ),
        'creator_user', json_build_object(
          'id', el_creator.id,
          'first_name', el_creator.first_name,
          'last_name', el_creator.last_name,
          'username', el_creator.username,
          'password', '******'
        )
      ) AS event_location,
      (
        SELECT COALESCE(json_agg(json_build_object('id', t.id, 'name', t.name)), '[]'::json)
        FROM event_tag et JOIN tag t ON t.id = et.id_tag WHERE et.id_event = e.id
      ) AS tags,
      json_build_object('id', u.id, 'first_name', u.first_name, 'last_name', u.last_name, 'username', u.username, 'password', '******') AS creator_user
    FROM event e
    JOIN event_location el ON el.id = e.id_event_location
    JOIN location l ON l.id = el.id_location
    JOIN province p ON p.id = l.id_province
    JOIN "user" u ON u.id = e.id_creator_user
    JOIN "user" el_creator ON el_creator.id = el.id_creator_user
    WHERE e.id = $1
  `;
  const result = await pool.query(query, [id]);
  if (result.rowCount === 0) return res.status(404).json({ message: 'Not found' });
  res.json(result.rows[0]);
};

function validateEventPayload(e) {
  if (!e.name || e.name.trim().length < 3) throw Object.assign(new Error('El name es inválido'), { status: 400 });
  if (!e.description || e.description.trim().length < 3) throw Object.assign(new Error('El description es inválido'), { status: 400 });
  if (e.price < 0) throw Object.assign(new Error('El price no puede ser negativo'), { status: 400 });
  if (e.duration_in_minutes < 0) throw Object.assign(new Error('duration_in_minutes no puede ser negativo'), { status: 400 });
}

async function checkCapacity(id_event_location, max_assistance) {
  const cap = await pool.query('SELECT max_capacity FROM event_location WHERE id = $1', [id_event_location]);
  if (cap.rowCount === 0) throw Object.assign(new Error('id_event_location inexistente'), { status: 400 });
  if (Number(max_assistance) > Number(cap.rows[0].max_capacity)) {
    throw Object.assign(new Error('max_assistance supera max_capacity del event_location'), { status: 400 });
  }
}

exports.create = async (req, res, next) => {
  try {
    const e = req.body;
    validateEventPayload(e);
    await checkCapacity(e.id_event_location, e.max_assistance);
    const result = await pool.query(
      `INSERT INTO event(name, description, id_event_location, start_date, duration_in_minutes, price, enabled_for_enrollment, max_assistance, id_creator_user)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [e.name.trim(), e.description.trim(), e.id_event_location, e.start_date, e.duration_in_minutes, e.price, e.enabled_for_enrollment, e.max_assistance, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const e = req.body;
    if (!e.id) return res.status(400).json({ message: 'id requerido' });
    validateEventPayload(e);
    await checkCapacity(e.id_event_location, e.max_assistance);
    // Ensure ownership
    const own = await pool.query('SELECT id FROM event WHERE id = $1 AND id_creator_user = $2', [e.id, req.user.id]);
    if (own.rowCount === 0) return res.status(404).json({ message: 'Not found' });

    const result = await pool.query(
      `UPDATE event SET name=$1, description=$2, id_event_location=$3, start_date=$4, duration_in_minutes=$5, price=$6, enabled_for_enrollment=$7, max_assistance=$8
       WHERE id=$9 RETURNING *`,
      [e.name.trim(), e.description.trim(), e.id_event_location, e.start_date, e.duration_in_minutes, e.price, e.enabled_for_enrollment, e.max_assistance, e.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    // Ownership
    const own = await pool.query('SELECT id FROM event WHERE id = $1 AND id_creator_user = $2', [id, req.user.id]);
    if (own.rowCount === 0) return res.status(404).json({ message: 'Not found' });
    // Check enrollments
    const en = await pool.query('SELECT 1 FROM event_enrollment WHERE id_event = $1 LIMIT 1', [id]);
    if (en.rowCount > 0) return res.status(400).json({ message: 'Existe al menos un usuario registrado al evento.' });
    await pool.query('DELETE FROM event WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.enroll = async (req, res, next) => {
  try {
    const { id } = req.params;
    const ev = await pool.query('SELECT * FROM event WHERE id=$1', [id]);
    if (ev.rowCount === 0) return res.status(404).json({ message: 'Not found' });
    const e = ev.rows[0];

    const now = new Date();
    const start = new Date(e.start_date);
    if (now.toDateString() === start.toDateString() || now > start) {
      return res.status(400).json({ message: 'Evento ya sucedió o es hoy' });
    }
    if (!e.enabled_for_enrollment) return res.status(400).json({ message: 'Evento no habilitado para inscripción' });

    const already = await pool.query('SELECT 1 FROM event_enrollment WHERE id_event=$1 AND id_user=$2', [id, req.user.id]);
    if (already.rowCount > 0) return res.status(400).json({ message: 'El usuario ya se encuentra registrado' });

    const count = await pool.query('SELECT COUNT(*)::int AS c FROM event_enrollment WHERE id_event=$1', [id]);
    if (count.rows[0].c >= e.max_assistance) return res.status(400).json({ message: 'Capacidad máxima alcanzada' });

    await pool.query('INSERT INTO event_enrollment(id_event, id_user, registration_date_time) VALUES ($1,$2, NOW())', [id, req.user.id]);
    res.status(201).json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.unenroll = async (req, res, next) => {
  try {
    const { id } = req.params;
    const ev = await pool.query('SELECT start_date FROM event WHERE id=$1', [id]);
    if (ev.rowCount === 0) return res.status(404).json({ message: 'Not found' });
    const start = new Date(ev.rows[0].start_date);
    const now = new Date();
    if (now.toDateString() === start.toDateString() || now > start) {
      return res.status(400).json({ message: 'Evento ya sucedió o es hoy' });
    }
    const del = await pool.query('DELETE FROM event_enrollment WHERE id_event=$1 AND id_user=$2', [id, req.user.id]);
    if (del.rowCount === 0) return res.status(400).json({ message: 'El usuario no se encuentra registrado al evento' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.participants = async (req, res) => {
  const { id } = req.params;
  const q = `
    SELECT json_build_object('id', u.id, 'username', u.username, 'first_name', u.first_name, 'last_name', u.last_name) AS "user",
           ee.attended, ee.rating, ee.description
    FROM event_enrollment ee
    JOIN "user" u ON u.id = ee.id_user
    WHERE ee.id_event = $1
    ORDER BY u.id
  `;
  const rows = await pool.query(q, [id]);
  res.json({ collection: rows.rows });
};


