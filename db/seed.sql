-- Minimal seed data
INSERT INTO province (name, full_name) VALUES
('Ciudad Autónoma de Buenos Aires', 'Ciudad Autónoma de Buenos Aires') ON CONFLICT DO NOTHING;

INSERT INTO location (name, id_province, latitude, longitude)
SELECT 'Nuñez', p.id, '-34.548805236816406', '-58.463230133056641'
FROM province p WHERE p.name = 'Ciudad Autónoma de Buenos Aires' AND NOT EXISTS (
  SELECT 1 FROM location WHERE name='Nuñez'
);

-- Create an admin user (password: admin)
INSERT INTO "user" (first_name, last_name, username, password)
VALUES ('Admin', 'User', 'admin@example.com', '$2b$10$6f1AJWj9QOZxkQh0b3YwOeXqMZjE9Kk9fQqR5B1U3y2Ih5m8hM9yW')
ON CONFLICT DO NOTHING;

-- Event location
INSERT INTO event_location (id_location, name, full_address, max_capacity, latitude, longitude, id_creator_user)
SELECT l.id, 'Club Atlético River Plate', 'Av. Pres. Figueroa Alcorta 7597', 84567, '-34.54454505693356', '-58.4494761175694', u.id
FROM location l, "user" u
WHERE l.name='Nuñez' AND u.username='admin@example.com' AND NOT EXISTS (
  SELECT 1 FROM event_location WHERE name='Club Atlético River Plate'
);

-- Tags
INSERT INTO tag (name) VALUES ('Rock') ON CONFLICT DO NOTHING;
INSERT INTO tag (name) VALUES ('Pop') ON CONFLICT DO NOTHING;

-- Event sample
INSERT INTO event (name, description, id_event_location, start_date, duration_in_minutes, price, enabled_for_enrollment, max_assistance, id_creator_user)
SELECT 'Taylor Swift', 'Un alto show', el.id, NOW() + INTERVAL '30 days', 210, 15500, true, 120000, u.id
FROM event_location el, "user" u
WHERE el.name='Club Atlético River Plate' AND u.username='admin@example.com' AND NOT EXISTS (
  SELECT 1 FROM event WHERE name='Taylor Swift'
);

-- Link tags
INSERT INTO event_tag (id_event, id_tag)
SELECT e.id, t.id
FROM event e, tag t
WHERE e.name='Taylor Swift' AND t.name IN ('Rock','Pop')
ON CONFLICT DO NOTHING;


