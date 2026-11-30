/**
 * Füllt eine frisch migrierte Datenbank mit erfundenen Daten für die Screenshots
 * der Landing Page (docs/assets). Keine echten Personen, Firmen oder Profile.
 *
 * Läuft mit dem Electron-Node (gleiche ABI wie better-sqlite3 in node_modules):
 *   ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron scripts/screenshots/seed-mock-db.cjs <db>
 * Normalerweise aufgerufen von scripts/screenshots/capture.cjs.
 */
const path = require('path');
const Database = require(path.join(__dirname, '../../node_modules/better-sqlite3'));

const dbPath = process.argv[2];
if (!dbPath) {
  console.error('Aufruf: seed-mock-db.cjs <Pfad zur migrierten Mock-DB>');
  process.exit(1);
}
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

const daysAgo = (n) => {
  const d = new Date('2026-11-28T09:00:00Z');
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const ts = (n, hh = '09:15:00') => `${daysAgo(n)} ${hh}`;

const seed = db.transaction(() => {
  for (const t of ['matching_results', 'job_offers', 'qualifications', 'skills', 'user_preferences', 'user_profile']) {
    db.prepare(`DELETE FROM ${t}`).run();
  }

  // ── Profil ────────────────────────────────────────────────────────────────
  db.prepare(`
    INSERT INTO user_profile (id, first_name, last_name, email, phone, location)
    VALUES (1, 'Testi', 'Testarossa', 'testi.testarossa@example.com', '+49 123 4567890',
            '78910 Testville, Quackensalber Weg 111')
  `).run();

  db.prepare(`
    INSERT INTO user_preferences (
      id, user_profile_id, desired_salary_min, desired_salary_max, desired_locations,
      remote_preference, remote_work_preference, preferred_remote_percentage,
      acceptable_remote_min, acceptable_remote_max, updated_at
    ) VALUES (1, 1, 3000, 7000, ?, 'hybrid', 'flexible', 60, 20, 100, datetime('now'))
  `).run(JSON.stringify(['Testville', 'Remote']));

  // ── Skills ────────────────────────────────────────────────────────────────
  const catId = (name) => {
    const row = db.prepare('SELECT id FROM skill_categories WHERE name = ?').get(name);
    if (row) return row.id;
    const max = db.prepare('SELECT COALESCE(MAX(sort_order), 0) m FROM skill_categories').get().m;
    return Number(db.prepare('INSERT INTO skill_categories (name, sort_order) VALUES (?, ?)').run(name, max + 1).lastInsertRowid);
  };
  const skill = db.prepare(`
    INSERT INTO skills (name, category_id, level, years_experience, confidence, market_relevance, skill_type, user_profile_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const skills = [
    ['Testing & QA', [
      ['Testautomatisierung', 9, 8, 'very_likely', 'high'],
      ['Testmanagement', 7, 5, 'very_likely', 'high'],
      ['Testfallentwurf (ISTQB-Verfahren)', 8, 9, 'very_likely', 'high'],
      ['API-Testing', 8, 6, 'very_likely', 'high'],
      ['Lasttests', 5, 3, 'possible', 'medium'],
      ['Barrierefreiheitstests (BITV/WCAG)', 6, 2, 'possible', 'medium']
    ]],
    ['Programmiersprachen', [
      ['TypeScript', 8, 5, 'very_likely', 'high'],
      ['Java', 6, 7, 'very_likely', 'high'],
      ['Python', 6, 4, 'very_likely', 'high'],
      ['SQL', 7, 9, 'very_likely', 'medium']
    ]],
    ['Frameworks & Libraries', [
      ['Playwright', 9, 4, 'very_likely', 'high'],
      ['Selenium WebDriver', 8, 8, 'very_likely', 'medium'],
      ['Cypress', 6, 2, 'possible', 'medium'],
      ['JUnit 5', 7, 6, 'very_likely', 'medium'],
      ['Postman / Newman', 8, 6, 'very_likely', 'medium']
    ]],
    ['DevOps & Cloud', [
      ['GitHub Actions', 7, 4, 'very_likely', 'high'],
      ['Docker', 6, 4, 'very_likely', 'high'],
      ['Jenkins', 6, 6, 'very_likely', 'medium'],
      ['Kubernetes', 3, 1, 'possible', 'high']
    ]],
    ['Tools & IDEs', [
      ['Jira / Xray', 8, 8, 'very_likely', 'medium'],
      ['Git', 8, 9, 'very_likely', 'high']
    ]],
    ['Domain Knowledge', [
      ['Versicherungsprozesse', 6, 5, 'very_likely', 'low'],
      ['Agile Methoden (Scrum)', 8, 8, 'very_likely', 'high']
    ]],
    ['Future Skills', [
      ['KI-gestütztes Testen', 6, 1, 'possible', 'high'],
      ['Datenkompetenz', 6, 3, 'possible', 'high']
    ]],
    ['Soft Skills', [
      ['Kommunikation mit Fachbereichen', 8, 10, 'very_likely', 'high'],
      ['Moderation von Workshops', 7, 6, 'very_likely', 'medium']
    ]]
  ];
  for (const [category, list] of skills) {
    const id = catId(category);
    const type = category === 'Soft Skills' ? 'foundational' : category === 'Future Skills' ? 'transformative' : 'technical';
    for (const [name, level, years, confidence, relevance] of list) {
      skill.run(name, id, level, years, confidence, relevance, type);
    }
  }

  // ── Zertifikate & Abschlüsse ─────────────────────────────────────────────
  const qual = db.prepare('INSERT INTO qualifications (user_profile_id, kind, name, status) VALUES (1, ?, ?, ?)');
  qual.run('degree', 'B.Sc. Wirtschaftsinformatik', 'present');
  qual.run('certificate', 'ISTQB Certified Tester Foundation Level (CTFL)', 'present');
  qual.run('certificate', 'Professional Scrum Master I (PSM I)', 'present');
  qual.run('certificate', 'ISTQB Advanced Level Test Analyst (CTAL-TA)', 'in_progress');

  // ── Jobs ─────────────────────────────────────────────────────────────────
  const source = (name) => db.prepare('SELECT id FROM job_sources WHERE name = ?').get(name).id;
  const job = db.prepare(`
    INSERT INTO job_offers (source_id, title, company, url, posted_date, location, remote_option,
                            salary_range, contract_type, full_text, import_method, status, match_score,
                            created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ai_paste', ?, ?, ?, ?)
  `);
  const result = db.prepare(`
    INSERT INTO matching_results (job_id, prompt_id, match_score, match_category, gap_analysis, strengths,
                                  ai_reasoning, api_model, raw_score, model_category, temperature,
                                  prompt_hash, profile_hash, created_at)
    VALUES (?, 1, ?, ?, ?, ?, ?, 'claude-sonnet-4-5-20250929', ?, ?, 0, '3fa1c27e9b04d5a8', '9c4e12b7a0f3d865', ?)
  `);
  const category = (s) => (s >= 85 ? 'perfect' : s >= 70 ? 'good' : s >= 55 ? 'needs_work' : 'poor');

  const text = (title, company, tasks, profile, extra = '') =>
    `${title}\n${company}\n\nIhre Aufgaben:\n${tasks.map((t) => `• ${t}`).join('\n')}\n\nIhr Profil:\n${profile.map((p) => `• ${p}`).join('\n')}\n\nWir bieten:\n• Flexible Arbeitszeiten und mobiles Arbeiten\n• 30 Tage Urlaub\n• Weiterbildungsbudget${extra}`;

  const jobs = [
    {
      title: 'Senior Test Automation Engineer (m/w/d)', company: 'Quietschente Software GmbH', src: 'LinkedIn',
      days: 1, location: 'Testville', remote: 'hybrid (60% remote)', salary: '4800-6200', status: 'interesting',
      tasks: ['Aufbau und Weiterentwicklung unseres Testautomatisierungs-Frameworks mit Playwright und TypeScript',
        'Integration der Tests in GitHub Actions', 'API- und Lasttests für unsere Plattform', 'Coaching der Entwicklungsteams zu Teststrategien'],
      profile: ['Mehrjährige Erfahrung in der Testautomatisierung', 'Sehr gute Kenntnisse in TypeScript und Playwright',
        'Erfahrung mit Kubernetes und Cloud-Umgebungen', 'ISTQB Advanced Level Test Automation Engineer (CTAL-TAE) wünschenswert'],
      extra: '\n\nÄhnliche Jobs\n• QA Engineer (m/w/d) – Beispiel AG\n• Software Tester – Muster GmbH\nGehalts-Prognose: 52.000 – 68.000 €',
      raw: 78, score: 78,
      strengths: ['9/10 in Testautomatisierung und Playwright – genau der geforderte Kern-Stack',
        'TypeScript auf Level 8 deckt die Framework-Entwicklung ab', 'CI-Erfahrung mit GitHub Actions passt direkt zur Pipeline-Integration',
        'Starke Kommunikation mit Fachbereichen für das Coaching der Teams'],
      gaps: {
        missingSkills: [
          { skill: 'Kubernetes', requiredLevel: 6, currentLevel: 3, gap: 3 },
          { skill: 'Lasttests (k6/JMeter)', requiredLevel: 7, currentLevel: 5, gap: 2 }
        ],
        experienceGaps: [{ area: 'Cloud-native Testumgebungen', requiredYears: 3, actualYears: 1 }],
        missingQualifications: [{
          name: 'ISTQB Advanced Level Test Automation Engineer (CTAL-TAE)', kind: 'certificate', mandatory: false, inPreparation: false,
          requirement: 'ISTQB Advanced Level Test Automation Engineer (CTAL-TAE) wünschenswert'
        }]
      },
      reasoning: 'Sehr gute Passung im Kern: Playwright, TypeScript und CI-Integration sind auf hohem Niveau vorhanden. Die Lücken bei Kubernetes und Lasttests sind schließbar und betreffen keine Kernaufgabe. Das CTAL-TAE ist nur wünschenswert, keine Pflicht.'
    },
    {
      title: 'QA Engineer Playwright (m/w/d)', company: 'Wolkenwerk Cloud Services', src: 'Stepstone',
      days: 2, location: 'Remote', remote: '100% remote', salary: '5000-6500', status: 'applied',
      tasks: ['End-to-End-Tests mit Playwright', 'Testdaten-Management', 'Qualitätsmetriken im Team etablieren'],
      profile: ['Playwright und TypeScript', 'Erfahrung mit GitHub Actions', 'ISTQB Foundation Level'],
      raw: 88, score: 88,
      strengths: ['Playwright 9/10 und TypeScript 8/10', 'ISTQB CTFL vorhanden', 'Remote-Wunsch passt zu 100% remote'],
      gaps: { missingSkills: [{ skill: 'Testdaten-Management', requiredLevel: 6, currentLevel: 5, gap: 1 }], experienceGaps: [] },
      reasoning: 'Nahezu vollständige Abdeckung aller Anforderungen.'
    },
    {
      title: 'Testmanager (m/w/d)', company: 'Musterbank eG', src: 'XING',
      days: 3, location: 'Frankfurt am Main', remote: 'hybrid (40% remote)', salary: '5500-7000', status: 'new',
      tasks: ['Verantwortung für Teststrategie und Testplanung', 'Steuerung externer Testdienstleister', 'Reporting an die Projektleitung'],
      profile: ['Mehrjährige Erfahrung im Testmanagement', 'ISTQB Advanced Level Test Manager zwingend erforderlich', 'Bankfachliches Wissen'],
      raw: 72, score: 72,
      strengths: ['Testmanagement 7/10 mit 5 Jahren Erfahrung', 'Moderation und Kommunikation mit Fachbereichen'],
      gaps: {
        missingSkills: [{ skill: 'Bankfachliche Prozesse', requiredLevel: 6, currentLevel: 2, gap: 4 }],
        experienceGaps: [{ area: 'Steuerung externer Dienstleister', requiredYears: 2, actualYears: 0 }],
        missingQualifications: [{
          name: 'ISTQB Advanced Level Test Manager (CTAL-TM)', kind: 'certificate', mandatory: true, inPreparation: false,
          requirement: 'ISTQB Advanced Level Test Manager zwingend erforderlich'
        }]
      },
      reasoning: 'Fachlich solide, aber das geforderte CTAL-TM fehlt und ist als Pflicht formuliert.'
    },
    {
      title: 'Software Developer in Test – Java (m/w/d)', company: 'Prüfstein Systems GmbH', src: 'Indeed',
      days: 4, location: 'München', remote: 'hybrid (50% remote)', salary: '4500-6000', status: 'new',
      tasks: ['Testframeworks in Java entwickeln', 'Contract-Tests für Microservices', 'Code-Reviews'],
      profile: ['Sehr gute Java-Kenntnisse', 'Erfahrung mit Spring Boot', 'Kafka von Vorteil'],
      raw: 74, score: 65,
      strengths: ['Java mit 7 Jahren Erfahrung', 'JUnit 5 und Selenium vorhanden'],
      gaps: {
        missingSkills: [
          { skill: 'Spring Boot', requiredLevel: 7, currentLevel: 3, gap: 4 },
          { skill: 'Apache Kafka', requiredLevel: 6, currentLevel: 2, gap: 4 }
        ], experienceGaps: []
      },
      reasoning: 'Gute Testbasis, aber deutliche Lücken im Spring-Ökosystem. [Score angepasst von 74% auf 65% basierend auf Level-Gap-Analyse]'
    },
    {
      title: 'Accessibility Tester (m/w/d)', company: 'Grünfeld Energie GmbH', src: 'Nachhaltige Jobs',
      days: 5, location: 'Remote', remote: '100% remote', salary: '4200-5200', status: 'new',
      tasks: ['Prüfung unserer Portale nach BITV 2.0 und WCAG 2.2', 'Beratung der Entwicklung', 'Automatisierte Barrierefreiheitstests'],
      profile: ['Erfahrung mit Barrierefreiheitstests', 'Kenntnisse in Testautomatisierung'],
      raw: 84, score: 84,
      strengths: ['Barrierefreiheitstests und Testautomatisierung kombiniert', 'Remote-Wunsch erfüllt'],
      gaps: { missingSkills: [{ skill: 'Screenreader-Tests (NVDA/JAWS)', requiredLevel: 7, currentLevel: 5, gap: 2 }], experienceGaps: [] },
      reasoning: 'Sehr gute Passung, kleine Lücke bei manuellen Screenreader-Tests.'
    },
    {
      title: 'QA Lead (m/w/d)', company: 'Paragraf Legal Tech GmbH', src: 'LinkedIn',
      days: 6, location: 'Berlin', remote: '100% remote', salary: '6000-7500', status: 'interesting',
      tasks: ['Aufbau eines QA-Teams', 'Qualitätsstrategie für unsere SaaS-Plattform'],
      profile: ['Führungserfahrung im QA-Umfeld', 'Testautomatisierung', 'Agile Methoden'],
      raw: 81, score: 81,
      strengths: ['Testautomatisierung 9/10', 'Scrum-Erfahrung mit PSM I'],
      gaps: { missingSkills: [], experienceGaps: [{ area: 'Disziplinarische Führung', requiredYears: 2, actualYears: 0 }] },
      reasoning: 'Fachlich sehr stark, Führungserfahrung fehlt noch.'
    },
    {
      title: 'Mobile App Tester (m/w/d)', company: 'Rotstift Verlag', src: 'Arbeitsagentur',
      days: 8, location: 'Remote', remote: '100% remote', salary: '3800-4600', status: 'applied',
      tasks: ['Tests unserer iOS- und Android-Apps', 'Automatisierung mit Appium'],
      profile: ['Erfahrung im mobilen Testen', 'Appium von Vorteil'],
      raw: 76, score: 76,
      strengths: ['Solide Testautomatisierung, übertragbar auf Appium'],
      gaps: { missingSkills: [{ skill: 'Appium', requiredLevel: 6, currentLevel: 4, gap: 2 }], experienceGaps: [] },
      reasoning: 'Gute Passung, Appium ist schnell nachholbar.'
    },
    {
      title: 'Testanalyst Fachbereich Schaden (m/w/d)', company: 'Nordlicht Versicherung AG', src: 'Stepstone',
      days: 9, location: 'Hamburg', remote: 'hybrid (40% remote)', salary: '4300-5300', status: 'new',
      tasks: ['Fachliche Testfälle für die Schadenregulierung', 'Abnahmetests mit dem Fachbereich'],
      profile: ['Versicherungs-Know-how', 'ISTQB CTFL'],
      raw: 69, score: 69,
      strengths: ['Versicherungsprozesse 6/10', 'Testfallentwurf nach ISTQB 8/10'],
      gaps: { missingSkills: [{ skill: 'Schadenregulierung', requiredLevel: 7, currentLevel: 4, gap: 3 }], experienceGaps: [] },
      reasoning: 'Passt in Methodik, Fachwissen Schaden ausbaufähig.'
    },
    {
      title: 'QA Engineer Medizintechnik (m/w/d)', company: 'MedTest Diagnostics GmbH', src: 'MeineStadt',
      days: 10, location: 'Testville', remote: 'hybrid (20% remote)', salary: '4400-5400', status: 'new',
      tasks: ['Verifikation nach IEC 62304', 'Testdokumentation für Audits'],
      profile: ['Erfahrung in regulierten Umgebungen', 'IEC 62304'],
      raw: 66, score: 66,
      strengths: ['Strukturierter Testfallentwurf', 'Kurzer Arbeitsweg in Testville'],
      gaps: { missingSkills: [{ skill: 'IEC 62304', requiredLevel: 7, currentLevel: 3, gap: 4 }], experienceGaps: [] },
      reasoning: 'Regulatorisches Wissen fehlt, Methodik passt.'
    },
    {
      title: 'Performance Test Engineer (m/w/d)', company: 'Fahrplan Mobility GmbH', src: 'stellenangebote.de',
      days: 12, location: 'Köln', remote: 'hybrid (50% remote)', salary: '4600-5800', status: 'new',
      tasks: ['Last- und Performancetests mit k6 und Gatling', 'Analyse von Engpässen'],
      profile: ['Fundierte Erfahrung mit Lasttests', 'Monitoring mit Grafana'],
      raw: 58, score: 58,
      strengths: ['Grundlagen in Lasttests vorhanden'],
      gaps: { missingSkills: [{ skill: 'Gatling', requiredLevel: 7, currentLevel: 3, gap: 4 }, { skill: 'Grafana', requiredLevel: 6, currentLevel: 3, gap: 3 }], experienceGaps: [] },
      reasoning: 'Spezialisierung auf Performance fehlt noch.'
    },
    {
      title: 'Testkoordinator SAP S/4HANA (m/w/d)', company: 'Stadtwerke Testville', src: 'Arbeitsagentur',
      days: 15, location: 'Testville', remote: 'vor Ort', salary: '4000-5000', status: 'outdated',
      tasks: ['Koordination der Integrationstests im SAP-Projekt'],
      profile: ['SAP-Kenntnisse', 'Testkoordination'],
      raw: 70, score: 50,
      strengths: ['Testkoordination und Kommunikation'],
      gaps: { missingSkills: [{ skill: 'SAP S/4HANA', requiredLevel: 7, currentLevel: 0, gap: 7 }, { skill: 'SAP Solution Manager', requiredLevel: 6, currentLevel: 0, gap: 6 }], experienceGaps: [] },
      reasoning: 'Ohne SAP-Erfahrung schwer einstiegsfähig. [Score angepasst von 70% auf 50% basierend auf Level-Gap-Analyse]'
    },
    {
      title: 'Embedded Test Engineer (m/w/d)', company: 'Lötkolben Embedded GmbH', src: 'Indeed',
      days: 18, location: 'Stuttgart', remote: 'vor Ort', salary: '4800-6000', status: 'rejected',
      tasks: ['HIL-Tests für Steuergeräte', 'Testskripte in C'],
      profile: ['C/C++', 'HIL-Prüfstände', 'Automotive SPICE'],
      raw: 41, score: 41,
      strengths: ['Testmethodik übertragbar'],
      gaps: { missingSkills: [{ skill: 'C/C++', requiredLevel: 7, currentLevel: 2, gap: 5 }, { skill: 'HIL-Prüfstände', requiredLevel: 7, currentLevel: 0, gap: 7 }], experienceGaps: [] },
      reasoning: 'Embedded-Umfeld liegt weit vom Profil entfernt.'
    },
    {
      title: 'Junior Data Analyst (m/w/d)', company: 'Kaffeesatz Analytics', src: 'MeineStadt',
      days: 20, location: 'Testville', remote: 'hybrid (50% remote)', salary: '3200-3800', status: 'archived',
      tasks: ['Dashboards in Power BI'], profile: ['Power BI', 'Statistik'],
      raw: 35, score: 35,
      strengths: ['SQL 7/10'],
      gaps: { missingSkills: [{ skill: 'Power BI', requiredLevel: 7, currentLevel: 1, gap: 6 }], experienceGaps: [] },
      reasoning: 'Anderes Berufsfeld.'
    },
    {
      title: 'Test Automation Consultant (m/w/d)', company: 'Bugfix & Söhne KG', src: 'XING',
      days: 0, location: 'Düsseldorf', remote: 'hybrid (60% remote)', salary: '5200-6800', status: 'new',
      tasks: ['Beratung von Kunden zur Testautomatisierung'], profile: ['Testautomatisierung', 'Reisebereitschaft'],
      raw: null
    },
    {
      title: 'DevOps Engineer (m/w/d)', company: 'Wolkenwerk Cloud Services', src: 'LinkedIn',
      days: 0, location: 'Remote', remote: '100% remote', salary: '5500-7000', status: 'new',
      tasks: ['Betrieb unserer Kubernetes-Cluster'], profile: ['Kubernetes', 'Terraform'],
      raw: null
    }
  ];

  for (const j of jobs) {
    const id = Number(job.run(
      source(j.src), j.title, j.company, `https://jobs.example.com/${encodeURIComponent(j.company.toLowerCase().replace(/\s+/g, '-'))}`,
      daysAgo(j.days), j.location, j.remote, j.salary, 'Vollzeit, unbefristet',
      text(j.title, j.company, j.tasks, j.profile, j.extra || ''),
      j.status, j.raw == null ? null : j.score, ts(j.days, '08:30:00'), ts(j.days, '08:30:00')
    ).lastInsertRowid);
    if (j.raw == null) continue;
    result.run(
      id, j.score, category(j.score), JSON.stringify({ missingQualifications: [], ...j.gaps }), JSON.stringify(j.strengths),
      j.reasoning, j.raw, j.raw === j.score ? category(j.raw) : null, ts(j.days, '10:05:00')
    );
  }
});

seed();
const count = (t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
console.log(`Mock-DB gefüllt: ${count('skills')} Skills, ${count('qualifications')} Nachweise, ${count('job_offers')} Jobs, ${count('matching_results')} Matchings`);
db.close();
