// Pretend class for the demo and tests. Never used on the real site.
const bcrypt = require('bcryptjs');
module.exports = async (db) => {
  await require('./profile')(db);
  const h = await bcrypt.hash('demo12345', 10), U = (n, r, m, e) => db.one('insert into users(name,role,matric,email,pass_hash) values($1,$2,$3,$4,$5) returning id', n, r, m, e, h).then((x) => x.id);
  await U('Portal Admin', 'admin', null, 'admin@demo.test'); const me = (await db.one(`update users set email='lecturer@demo.test',pass_hash=$1 where role='lecturer' returning id`, h)).id;
  const two = await U('Dr. Sample Lecturer', 'lecturer', null, 'other@demo.test'); await db.all(`update users set slug='sample-lecturer' where id=$1`, two); await db.all(`insert into settings(owner,key,value) values($1,'rank','Lecturer'),($1,'dept','Sample Department, Sample University')`, two); const a = await U('Sample Student', 'student', '230000001', 'student@demo.test'), b = await U('Second Student', 'student', '230000002', 'second@demo.test');
  const c = (await db.one(`insert into courses(code,title,session,about,schedule,join_code,owner) values('DEMO 201','Sample course','2026/2027 First semester','This is a sample course for the demo. Delete it when you are done.','Mondays, 10am to 12pm','DEMO22',$1) returning id`, me)).id;
  await db.all(`insert into courses(code,title,join_code,owner) values('DEMO 305','Course of another lecturer','DEMO35',$1)`, two);
  await db.all(`insert into lives(course_id,title,starts_at,minutes,link) values($1,'Live revision class',now()+interval '10 minutes',60,'https://meet.google.com/'),($1,'Next week class',now()+interval '7 days',60,'')`, c);
  await db.all('insert into enrolments values($1,$2,true),($1,$3,false)', c, a, b);
  await db.all(`insert into materials(course_id,kind,title,url,open_to_all) values($1,'video','Sample lecture video','https://vimeo.com/76979871',true)`, c);
  const t = (await db.one(`insert into tests(course_id,title,instructions,opens_at,closes_at,minutes,live) values($1,'Sample test','Answer all questions.',now()-interval '1 hour',now()+interval '2 days',30,true) returning id`, c)).id;
  const Q = (k, q, o, an, m, p) => db.all('insert into questions(test_id,kind,body,options,answer,marks,position) values($1,$2,$3,$4,$5,$6,$7)', t, k, q, JSON.stringify(o), an, m, p);
  await Q('choice', 'Who compiled Sahih al Bukhari?', ['Imam Muslim', 'Imam al Bukhari', 'Imam Malik', 'Imam Ahmad'], '1', 2, 1); await Q('short', 'Name the first month of the Islamic calendar.', [], 'Muharram | Al Muharram', 2, 2); await Q('essay', 'What is the difference between the sanad and the matn of a Hadith?', [], '', 6, 3);
};
