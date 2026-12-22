// First content of the site, taken from his public UNILAG staff page and his
// Academia.edu profile (read December 2026). Everything can be edited after sign in.
const A = 'https://www.academia.edu/', me = 'Abdul-Raheem, B.';
const settings = {
  name: 'Dr. Bashiru Abdul-Raheem', rank: 'Senior Lecturer', dept: 'Department of Religious Studies, Faculty of Arts, University of Lagos',
  tagline: 'His work studies how knowledge of Hadith can help solve the problems people face today.',
  bio: 'Dr. Bashiru Abdul-Raheem is a Senior Lecturer in Islamic Studies at the University of Lagos, where he also took all his degrees. His research looks at how the Hadith and the practice of the Prophet can guide answers to modern problems, from online trade and farming to security, education and national unity.',
  areas: 'Hadith\nTafsir\nIslamic history\nInter religious dialogue\nIslamic Studies curriculum and instruction',
  education: '2002 | B.A. Ed. Islamic Studies | University of Lagos\n2010 | M.Ed. Islamic Studies | University of Lagos\n2012 | Masters in International Law and Diplomacy (MILD) | University of Lagos\n2018 | Ph.D. Islamic Studies | University of Lagos',
  positions: 'Deputy Chief Imam, University of Lagos Central Mosque\nLagos State Technical Coordinator, Integrated Quranic and Tsangaya Education, Universal Basic Education\nAssistant Coordinator, Diploma in Mosque Leadership and Management, University of Lagos Human Resources Development Centre',
  memberships: 'Nigeria Association of Arabic and Islamic Studies Teachers (NATAIS)\nNigerian Association for the Study of Religions (NASR)',
  email: 'babdul-raheem@unilag.edu.ng', office: '', hours: '', linkedin: '', scholar: '', orcid: '', researchgate: '', academia: 'https://unilagakokanigeria.academia.edu/BashirAbdulRaheem',
};
const publications = [
  ['The Role of Agriculture in the Economic Development of Nigeria and the Sunnah Practice', me + ' and Boladale, S. B.', 'Lagos State Journal of Arabic and Islamic Studies, 1(1), pp. 55 to 69', 2025, ''],
  ['The Role of Science and Technology in the Development of Society and Status of Contemporary Muslim Ummah', me, 'LASU Journal of Humanities', 2025, A + '179333538/The_role_of_science_and_technology_in_the_development_of_society_and_status_of_contemporary_muslim_ummah'],
  ['Integrating the Sunnah Practice into the Operation of E-Commerce', me + ' and Ajape, Mohammed K.', 'Al-Burhān Journal of Qur’ān and Sunnah Studies, 8(2), pp. 20 to 32. International Islamic University Malaysia', 2024, ''],
  ['Sunnah Approaches to Terrorism and Counterterrorism in Nigeria', me, 'ASEAN Journal of Research, 1(2), pp. 73 to 81. Krirk University, Bangkok', 2023, ''],
  ['Logic and the Interpretation of Hadith', me, 'Jigawa Journal of Islamic Studies, maiden edition, pp. 1 to 13. Sule Lamido University', 2023, ''],
  ['An Appraisal of Objectives of Teaching Islamic Studies in Secondary Schools in Lagos State', me, 'BOSU Journal of Research and Development Studies, 1(2), pp. 91 to 100. Borno State University', 2022, ''],
  ['Taming the Nature and Saving the Earth: Synergy Between Islam and Science', me, 'East African Researcher, 10(2)', 2021, A + '88646772/TAMING_THE_NATURE_AND_SAVING_THE_EARTH_SYNERGY_BETWEEN_ISLAM_AND_SCIENCE'],
  ['Restructuring and Resource Control in Nigeria: Lessons from the Life of Prophet Muhammad (P.B.U.H) in Madinah', me, 'Islamic University Multidisciplinary Journal, 7(1)', 2020, 'https://iuiu.ac.ug/journaladmin/iumj/ArticleFiles/57939.pdf'],
  ['Transposing Islamiyyah Schools for Effective Performance in the 21st Century in South-West Nigeria', me, 'Ilorin Journal of Religious Studies', 2020, A + '91702420/Transposing_Islamiyyah_schools_for_effective_performance_in_the_21st_century_in_South_West_Nigeria'],
  ['Religious Intolerance: A Tool for Social Crisis', me, 'Journal of Religion and Culture', 2020, A + '44401945/Religious_Intolerance_A_Tool_for_Social_Crisis'],
  ['The Concept of Jihad in Islamic Philosophy', me, '', null, A + '72663816/The_Concept_of_Jihad_in_Islamic_Philosophy'],
  ['The Challenges of Implementing Islamic Studies Curriculum in Nigerian Secondary Schools', me, '', null, ''],
];
// Adds Dr. Abdul-Raheem as the first lecturer. The admin makes his password.
module.exports = async function firstContent(db, x) {
  for (const [k, v] of [['name', 'Lecturer Portal'], ['intro', 'Courses, live classes, recorded lectures, tests and results from your lecturers, in one place.'], ['contact', ''], ['rights', 'Alkhaleely Publications']]) await db.all('insert into settings(owner,key,value) values(0,$1,$2) on conflict do nothing', k, v);
  if (await db.one(`select 1 as x from users where role='lecturer' limit 1`) || (await db.one(`select 1 as x from settings where owner=0 and key='started'`))) return;
  const u = (await db.one(`insert into users(role,name,email,slug,pass_hash) values('lecturer',$1,$2,'bashiru-abdul-raheem','none') returning id`, settings.name, settings.email)).id;
  for (const p of publications) await db.all('insert into publications(title,authors,venue,year,link,owner) values($1,$2,$3,$4,$5,$6)', ...p, u);
  for (const [k, v] of Object.entries(settings)) if (k !== 'name') await db.all('insert into settings(owner,key,value) values($1,$2,$3)', u, k, v);
  await db.all(`insert into settings(owner,key,value) values(0,'started','1')`);
};
