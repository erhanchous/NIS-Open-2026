import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const run = sql => db.exec(sql)
const file = path => run(readFileSync(path,'utf8'))
const owner = '00000000-0000-4000-8000-000000000001'
try {
await run(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select '${owner}'::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users values ('${owner}');`)
await file('setup.sql')
await file('db/001-freeze.sql')
await file('db/001-rollback.sql')
await file('db/001-freeze.sql')
await run(`insert into admins(user_id,display_name,role) values ('${owner}','Test','owner');
insert into tournaments(name,season,start_date,end_date,registration_open)
values ('Test',2027,'2027-04-19','2027-04-30',true)`)
const apply=(n,category='boys')=>run(`set role anon; insert into registrations(tournament_id,full_name,email,grade,category,skill_level,needs_racket)
values(1,'Test ${n}','${n}@example.invalid',11,'${category}','beginner',false)`)
const admin=sql=>run('set role authenticated; '+sql)
const draw=()=>admin("select save_tournament_draw(1,'boys',array[1,2]::bigint[])")
for(let n=1;n<=3;n++)await apply(n)
await apply(4,'girls')
await admin("select review_registration(1,'approved');select review_registration(2,'approved')")
await assert.rejects(draw,/Close registration first/)
await admin('update tournaments set registration_open=false')
await assert.rejects(draw,/Pending registrations/)
await admin("select review_registration(3,'rejected')")
await draw()
await assert.rejects(draw,/Draw already exists/)
await admin("update tournaments set registration_open=true")
await assert.rejects(()=>apply(5),/Roster locked/)
await assert.rejects(()=>admin("update registrations set status='approved' where id=3"),/Roster locked/)
await admin("select review_registration(4,'approved')")
await apply(6,'girls')
await admin('select finish_match(1,6,2)')
assert.equal((await db.query('select winner_id from matches')).rows[0].winner_id,1)
console.log('PASS schema, rollback, approvals, pending, draw lock, second category, final')
} catch(e){console.error(e.message,e.detail,e.where);process.exitCode=1}finally{await db.close()}
