// PGlite dùng chung cho test và demo: giả lập vai trò Supabase, chạy migration/seed thật theo thứ tự tên file.
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export const sqlFiles = (dir) => readdirSync(dir).filter(f => f.endsWith('.sql')).sort().map(f => `${dir}/${f}`);

export async function createDb({ seeds = true } = {}) {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
  CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb,is_anonymous boolean NOT NULL DEFAULT false);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  GRANT USAGE ON SCHEMA auth TO anon,authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;`);
  for (const path of [...sqlFiles('db/migrations'), ...(seeds ? sqlFiles('db/seeds') : [])]) await db.exec(readFileSync(path, 'utf8'));
  return db;
}
