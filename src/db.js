// Uses Postgres when DATABASE_URL is set. Otherwise runs a built in Postgres
// (PGlite) that saves to ./data, so you can try the site with no setup.
const path = require('path');
const cfg = require('./config');

const SCHEMA = `
create table if not exists settings(owner int not null default 0, key text not null, value text not null, primary key(owner,key));
create table if not exists files(id serial primary key, name text not null, mime text not null, size int not null, data bytea not null);
create table if not exists users(
  id serial primary key, role text not null default 'student' check(role in('student','lecturer','admin')), name text not null, slug text unique, approved boolean not null default true, note text not null default '', matric text unique, email text not null unique,
  pass_hash text not null, blocked boolean not null default false, created_at timestamptz not null default now());
create table if not exists sessions(token_hash text primary key, user_id int not null references users(id) on delete cascade, expires_at timestamptz not null);
create table if not exists publications(
  id serial primary key, owner int not null references users(id) on delete cascade, title text not null, authors text not null default '', venue text not null default '', year int, kind text not null default 'Journal article', link text not null default '', file_id int references files(id) on delete set null, abstract text not null default '');
create table if not exists posts(
  id serial primary key, owner int not null references users(id) on delete cascade, kind text not null, title text not null, body text not null default '', place text not null default '', on_date date not null, link text not null default '', file_id int references files(id) on delete set null, live boolean not null default true);
create table if not exists messages(id serial primary key, owner int not null references users(id) on delete cascade, name text not null, email text not null, body text not null, done boolean not null default false, created_at timestamptz not null default now());
create table if not exists courses(
  id serial primary key, owner int not null references users(id) on delete cascade, code text not null, title text not null, session text not null default '', about text not null default '', schedule text not null default '', join_code text not null unique,
  live boolean not null default true, results_out boolean not null default false);
create table if not exists enrolments(course_id int not null references courses(id) on delete cascade, user_id int not null references users(id) on delete cascade, approved boolean not null default false, primary key(course_id,user_id));
create table if not exists materials(
  id serial primary key, course_id int not null references courses(id) on delete cascade, kind text not null check(kind in('video','note','assignment')), title text not null, body text not null default '',
  url text not null default '', file_id int references files(id) on delete set null, due_at timestamptz, open_to_all boolean not null default false, created_at timestamptz not null default now());
create table if not exists submissions(
  material_id int not null references materials(id) on delete cascade, user_id int not null references users(id) on delete cascade, body text not null default '', file_id int references files(id) on delete set null,
  submitted_at timestamptz not null default now(), mark text not null default '', feedback text not null default '', primary key(material_id,user_id));
create table if not exists tests(
  id serial primary key, course_id int not null references courses(id) on delete cascade, title text not null, instructions text not null default '', opens_at timestamptz not null, closes_at timestamptz not null,
  minutes int not null check(minutes between 1 and 300), shuffle boolean not null default true, live boolean not null default false, released boolean not null default false, show_answers boolean not null default true);
create table if not exists questions(
  id serial primary key, test_id int not null references tests(id) on delete cascade, position int not null, kind text not null check(kind in('choice','short','essay')), body text not null, options text not null default '[]', answer text not null default '', marks real not null check(marks>0));
create table if not exists attempts(
  id serial primary key, test_id int not null references tests(id) on delete cascade, user_id int not null references users(id) on delete cascade, seed int not null, started_at timestamptz not null default now(), ends_at timestamptz not null, submitted_at timestamptz, away int not null default 0, unique(test_id,user_id));
create table if not exists answers(attempt_id int not null references attempts(id) on delete cascade, question_id int not null references questions(id) on delete cascade, value text not null default '', score real, feedback text not null default '', primary key(attempt_id,question_id));
create table if not exists columns(id serial primary key, course_id int not null references courses(id) on delete cascade, name text not null, max real not null check(max>0), test_id int references tests(id) on delete set null);
create table if not exists scores(column_id int not null references columns(id) on delete cascade, user_id int not null references users(id) on delete cascade, score real not null, primary key(column_id,user_id));
create table if not exists waiting_scores(column_id int not null references columns(id) on delete cascade, matric text not null, score real not null, primary key(column_id,matric));
create table if not exists lives(id serial primary key, course_id int not null references courses(id) on delete cascade, title text not null, starts_at timestamptz not null, minutes int not null check(minutes between 10 and 480), link text not null default '', recording text not null default '');
create table if not exists live_joins(live_id int not null references lives(id) on delete cascade, user_id int not null references users(id) on delete cascade, joined_at timestamptz not null default now(), primary key(live_id,user_id));
create table if not exists supervision(
  id serial primary key, owner int not null references users(id) on delete cascade, name text not null, matric text not null default '', degree text not null, topic text not null, stage text not null, year text not null default '', open_to_all boolean not null default false);
create table if not exists supervision_notes(id serial primary key, supervision_id int not null references supervision(id) on delete cascade, body text not null, share boolean not null default true, created_at timestamptz not null default now());
alter table tests add column if not exists instant boolean not null default false;
`;

async function openDb({ memory = false } = {}) {
  let raw;
  if (cfg.databaseUrl && !memory) {
    const { Pool } = require('pg');
    const pool = new Pool({ connectionString: cfg.databaseUrl, max: 8 });
    pool.on('error', (e) => console.error('Database connection problem:', e.message));
    raw = { q: (s, p) => pool.query(s, p), exec: (s) => pool.query(s), close: () => pool.end() };
  } else {
    const { PGlite } = require('@electric-sql/pglite');
    const lite = memory ? new PGlite() : new PGlite(path.join(__dirname, '..', 'data'));
    raw = { q: (s, p) => lite.query(s, p), exec: (s) => lite.exec(s), close: () => lite.close() };
  }
  await raw.exec(SCHEMA);
  return {
    all: async (s, ...p) => (await raw.q(s, p)).rows,
    one: async (s, ...p) => (await raw.q(s, p)).rows[0],
    close: raw.close,
  };
}
module.exports = { openDb };
