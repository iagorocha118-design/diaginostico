export default async function handler(req, res) {
  const source = req.query.source || 'api';
  const API_KEY = '44c475f3ea2e0173446ba351e96206eb';
  const ESPN_LEAGUES = ['uefa.champions','conmebol.libertadores','conmebol.sudamericana','bra.1','arg.1','eng.1','esp.1','ita.1'];

  async function j(url, headers) {
    const r = await fetch(url, { headers: headers || {} });
    const text = await r.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) {}
    return {
      ok: r.ok,
      status: r.status,
      text: text.slice(0, 1200),
      data
    };
  }

  try {
    if (source === 'api') {
      const live = await j('https://v3.football.api-sports.io/fixtures?live=all', {
        'x-apisports-key': API_KEY
      });

      const count = Array.isArray(live.data?.response) ? live.data.response.length : 0;

      res.status(200).json({
        source: 'api',
        ok: live.ok && count > 0,
        partial: live.ok && count === 0,
        message: live.ok ? `HTTP ${live.status}, jogos: ${count}` : `HTTP ${live.status}`,
        http_status: live.status,
        games_found: count,
        sample: live.data?.response?.slice?.(0, 2) || [],
        raw_preview: live.text
      });
      return;
    }

    if (source === 'espn') {
      const results = [];
      for (const lg of ESPN_LEAGUES) {
        try {
          const r = await j(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard?lang=pt`);
          const count = Array.isArray(r.data?.events) ? r.data.events.length : 0;
          results.push({
            league: lg,
            ok: r.ok,
            status: r.status,
            events: count,
            name: r.data?.leagues?.[0]?.name || null
          });
        } catch (e) {
          results.push({
            league: lg,
            ok: false,
            status: 0,
            events: 0,
            error: String(e)
          });
        }
      }

      const anyOk = results.some(x => x.ok && x.events > 0);
      const anyHttpOk = results.some(x => x.ok);

      res.status(200).json({
        source: 'espn',
        ok: anyOk,
        partial: !anyOk && anyHttpOk,
        message: anyOk ? 'Encontrou eventos em pelo menos uma liga.' : (anyHttpOk ? 'HTTP ok, mas sem eventos.' : 'Falhou em todas as rotas testadas.'),
        tested: results.length,
        results
      });
      return;
    }

    res.status(400).json({ ok: false, message: 'source inválido' });
  } catch (e) {
    res.status(200).json({
      ok: false,
      message: 'erro interno',
      error: String(e)
    });
  }
}
