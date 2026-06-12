const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const DOCTORS_FILE = path.join(__dirname, '..', "Doctor's List.xlsx");
const TESTS_FILE = path.join(__dirname, '..', 'Teat Room.xlsx');
const OUT_DIR = path.join(__dirname, '..', 'data');

function fmt(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') {
    return v === Math.floor(v) ? String(v) : String(v);
  }
  return String(v).trim();
}

function isPersonName(name) {
  return /^(Dr\.?\s|Prof\.?\s|Mrs\.?\s|Dt\.?\s)/i.test(name);
}

function parseDoctors(filePath) {
  const wb = XLSX.readFile(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  const doctors = [];
  let lastFloor = '';
  let lastLift = '';
  let lastRoom = '';
  let currentDoctor = null;

  function isSame(v) { return v === '"' || v === '্'; }

  for (let i = 4; i < data.length; i++) {
    const row = data[i];
    const floor = fmt(row[0]);
    const lift = fmt(row[1]);
    const room = fmt(row[2]);
    const name = fmt(row[3]);
    const dept = fmt(row[4]);
    const serial = fmt(row[5]);
    const callTime = fmt(row[6]);
    const chamberTime = fmt(row[7]);

    if (floor && !isSame(floor)) lastFloor = floor;
    if (lift && !isSame(lift)) lastLift = lift;
    if (room && !isSame(room)) lastRoom = room;

    if (name && isPersonName(name)) {
      currentDoctor = {
        id: 'doc-' + (doctors.length + 1),
        floor: lastFloor,
        lift: lastLift,
        roomNo: room && !isSame(room) ? room : lastRoom,
        name: name,
        department: dept,
        serials: serial ? [serial] : [],
        callTime: callTime,
        chamberTime: chamberTime
      };
      doctors.push(currentDoctor);
    } else if (serial && !name && currentDoctor) {
      if (!currentDoctor.serials.includes(serial)) {
        currentDoctor.serials.push(serial);
      }
    }
  }

  return doctors;
}

function parseTests(filePath) {
  const wb = XLSX.readFile(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  const tests = [];

  for (let i = 3; i < data.length; i++) {
    const row = data[i];
    const room = fmt(row[0]);
    const name = fmt(row[1]);

    if (room && name) {
      tests.push({
        id: 'test-' + (tests.length + 1),
        roomNo: room,
        name: name
      });
    }
  }

  return tests;
}

async function main() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  console.log('Parsing Doctor\'s List...');
  const doctors = parseDoctors(DOCTORS_FILE);
  console.log(`  Found ${doctors.length} doctors`);

  console.log('Parsing Test Room...');
  const tests = parseTests(TESTS_FILE);
  console.log(`  Found ${tests.length} tests`);

  fs.writeFileSync(path.join(OUT_DIR, 'doctors.json'), JSON.stringify(doctors, null, 2), 'utf-8');
  fs.writeFileSync(path.join(OUT_DIR, 'tests.json'), JSON.stringify(tests, null, 2), 'utf-8');
  console.log('\nJSON files written to data/');

  const args = process.argv.slice(2);
  if (args.includes('--seed')) {
    try {
      const { Redis } = require('@upstash/redis');
      const redis = new Redis({
        url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
      });
      console.log('\nSeeding Upstash Redis...');
      await redis.set('doctors', doctors);
      await redis.set('tests', tests);
      console.log('  Redis seeded successfully');
    } catch (err) {
      console.error('  Redis seed failed:', err.message);
      console.log('  Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN env vars and try again.');
    }
  }

  console.log('\nDone!');
}

main().catch(console.error);
