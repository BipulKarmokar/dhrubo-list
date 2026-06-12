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
      const tests = await redis.get('tests');
      return res.status(200).json(tests || []);
    }

    if (req.method === 'POST') {
      const tests = (await redis.get('tests')) || [];
      const newTest = {
        id: 'test-' + Date.now(),
        roomNo: req.body.roomNo || '',
        name: req.body.name || '',
      };
      tests.push(newTest);
      await redis.set('tests', tests);
      return res.status(201).json(newTest);
    }

    if (req.method === 'PUT') {
      const { id, _delete, ...updates } = req.body;
      if (!id) return res.status(400).json({ error: 'id is required' });
      let tests = (await redis.get('tests')) || [];
      if (_delete) {
        tests = tests.filter((t) => t.id !== id);
        await redis.set('tests', tests);
        return res.status(200).json({ deleted: true });
      }
      const index = tests.findIndex((t) => t.id === id);
      if (index === -1) return res.status(404).json({ error: 'Test not found' });
      tests[index] = { ...tests[index], ...updates };
      await redis.set('tests', tests);
      return res.status(200).json(tests[index]);
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
