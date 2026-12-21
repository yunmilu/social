// Vercel 서버리스 함수: /api/room
// Vercel Storage 의 Upstash Redis(무료)에 방 데이터를 저장합니다.
const URL_ = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 60 * 60 * 24; // 방 데이터는 24시간 뒤 자동 삭제

async function pipeline(cmds) {
  const r = await fetch(`${URL_()}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return r.json();
}

const okPath = p => /^[A-Za-z0-9_\-\/]{1,200}$/.test(p);
const keyOf = room => `rally:${room}`;

function flatten(path, val, out) {
  if (val !== null && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) flatten(path + '/' + k, v, out);
  } else if (val !== undefined && val !== null) {
    out.push([path, JSON.stringify(val)]);
  }
}

function build(flat) {
  const root = {};
  for (let i = 0; i < flat.length; i += 2) {
    const ks = flat[i].split('/');
    let o = root;
    for (let j = 0; j < ks.length - 1; j++) {
      if (typeof o[ks[j]] !== 'object' || o[ks[j]] === null) o[ks[j]] = {};
      o = o[ks[j]];
    }
    try { o[ks[ks.length - 1]] = JSON.parse(flat[i + 1]); } catch (e) {}
  }
  return root;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_() || !TOKEN()) {
    return res.status(500).json({ error: '저장소가 연결되지 않았어요. Vercel Storage에서 Upstash Redis를 이 프로젝트에 연결한 뒤 재배포하세요.' });
  }
  try {
    if (req.method === 'GET') {
      const room = String(req.query.room || '');
      if (!/^\d{4}$/.test(room)) return res.status(400).json({ error: 'bad room' });
      const [r] = await pipeline([['HGETALL', keyOf(room)]]);
      const flat = r.result || [];
      if (!flat.length) return res.status(200).json({ data: null });
      const data = build(flat);
      delete data.pin; // 교사 PIN은 클라이언트로 보내지 않음
      return res.status(200).json({ data });
    }

    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') b = JSON.parse(b);
      b = b || {};
      const room = String(b.room || '');
      if (!/^\d{4}$/.test(room)) return res.status(400).json({ error: 'bad room' });
      const K = keyOf(room);

      if (b.op === 'login') {
        const [r] = await pipeline([['HGET', K, 'pin']]);
        let pin = null;
        try { pin = JSON.parse(r.result); } catch (e) {}
        return res.status(200).json({ ok: pin !== null && String(pin) === String(b.pin) });
      }

      if (b.op === 'del') {
        await pipeline([['DEL', K]]);
        return res.status(200).json({ ok: true });
      }

      const data = b.data && typeof b.data === 'object' ? b.data : {};
      const sets = [], dels = [];

      let existing = [];
      if (Object.values(data).some(v => v === null)) {
        const [kr] = await pipeline([['HKEYS', K]]);
        existing = kr.result || [];
      }
      for (const [k, v] of Object.entries(data)) {
        if (!okPath(k)) return res.status(400).json({ error: 'bad path' });
        if (v === null) {
          for (const f of existing) if (f === k || f.startsWith(k + '/')) dels.push(f);
        } else flatten(k, v, sets);
      }
      if (sets.length > 600) return res.status(400).json({ error: 'too large' });
      for (const [f] of sets) if (!okPath(f)) return res.status(400).json({ error: 'bad path' });

      const cmds = [];
      if (b.op === 'set') cmds.push(['DEL', K]);
      if (dels.length) cmds.push(['HDEL', K, ...dels]);
      if (sets.length) cmds.push(['HSET', K, ...sets.flat()]);
      cmds.push(['EXPIRE', K, TTL]);
      await pipeline(cmds);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
