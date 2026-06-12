import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') {
      const doctors = await redis.get('doctors');
      return res.status(200).json(doctors || []);
    }

    if (req.method === 'POST') {
      const doctors = (await redis.get('doctors')) || [];
      const newDoctor = {
        id: 'doc-' + Date.now(),
        floor: req.body.floor || '',
        lift: req.body.lift || '',
        roomNo: req.body.roomNo || '',
        name: req.body.name || '',
        department: req.body.department || '',
        serials: req.body.serials || [],
        callTime: req.body.callTime || '',
        chamberTime: req.body.chamberTime || '',
      };
      doctors.push(newDoctor);
      await redis.set('doctors', doctors);
      return res.status(201).json(newDoctor);
    }

    if (req.method === 'PUT') {
      const { id, _delete, ...updates } = req.body;
      if (!id) return res.status(400).json({ error: 'id is required' });
      let doctors = (await redis.get('doctors')) || [];
      if (_delete) {
        doctors = doctors.filter((d) => d.id !== id);
        await redis.set('doctors', doctors);
        return res.status(200).json({ deleted: true });
      }
      const index = doctors.findIndex((d) => d.id === id);
      if (index === -1) return res.status(404).json({ error: 'Doctor not found' });
      doctors[index] = { ...doctors[index], ...updates };
      await redis.set('doctors', doctors);
      return res.status(200).json(doctors[index]);
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
