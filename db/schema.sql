-- PostgreSQL schema for Events API

CREATE TABLE IF NOT EXISTS province (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  full_name TEXT,
  latitude TEXT,
  longitude TEXT,
  display_order INT
);

CREATE TABLE IF NOT EXISTS location (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  id_province INT NOT NULL REFERENCES province(id),
  latitude TEXT,
  longitude TEXT
);

CREATE TABLE IF NOT EXISTS "user" (
  id SERIAL PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_location (
  id SERIAL PRIMARY KEY,
  id_location INT NOT NULL REFERENCES location(id),
  name TEXT NOT NULL,
  full_address TEXT NOT NULL,
  max_capacity INT NOT NULL,
  latitude TEXT,
  longitude TEXT,
  id_creator_user INT NOT NULL REFERENCES "user"(id)
);

CREATE TABLE IF NOT EXISTS tag (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS event (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  id_event_location INT NOT NULL REFERENCES event_location(id),
  start_date TIMESTAMP NOT NULL,
  duration_in_minutes INT NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  enabled_for_enrollment BOOLEAN NOT NULL DEFAULT true,
  max_assistance INT NOT NULL,
  id_creator_user INT NOT NULL REFERENCES "user"(id)
);

CREATE TABLE IF NOT EXISTS event_tag (
  id_event INT NOT NULL REFERENCES event(id) ON DELETE CASCADE,
  id_tag INT NOT NULL REFERENCES tag(id),
  PRIMARY KEY (id_event, id_tag)
);

CREATE TABLE IF NOT EXISTS event_enrollment (
  id_event INT NOT NULL REFERENCES event(id) ON DELETE CASCADE,
  id_user INT NOT NULL REFERENCES "user"(id),
  registration_date_time TIMESTAMP NOT NULL,
  attended BOOLEAN DEFAULT false,
  rating INT,
  description TEXT,
  PRIMARY KEY (id_event, id_user)
);


