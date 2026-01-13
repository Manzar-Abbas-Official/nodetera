// Resolve playable URL from a TeraBox share link using NDUS cookie
import fetch from 'node-fetch';
import cheerio from 'cheerio';

const NDUS = process.env.NDUS;

export const handler = async (event) => {
  try {
    if (!NDUS || !NDUS.startsWith('ndus=')) {
      return json(500, { error: 'NDUS cookie missing or invalid in environment.' });
    }

    if (event.httpMethod !== 'POST') {
      return json(405, { error: 'Method not allowed' });
    }

    const body = JSON.parse(event.body || '{}');
    const { link } = body;
    if (!link) return json(400, { error: 'Missing link' });

    // 1) Fetch share page with NDUS cookie
    const pageRes = await fetch(link, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Accept': 'text/html,application/json,*/*',
        'Cookie': NDUS
      }
    });

    if (!pageRes.ok) {
      return json(pageRes.status, { error: `Fetch failed: ${pageRes.status} ${pageRes.statusText}` });
    }

    const html = await pageRes.text();
    const $ = cheerio.load(html);

    // 2) Try extracting playable URL heuristically
    let videoUrl = $('video source').attr('src') || null;

    if (!videoUrl) {
      $('script').each((_, el) => {
        const text = $(el).html() || '';
        const m = text.match(/https?:\/\/[^\s"']+\.(m3u8|mp4)/i);
        if (m && !videoUrl) videoUrl = m[0];
      });
    }

    if (!videoUrl) {
      return json(500, { error: 'Could not resolve playable URL. Site structure may have changed.' });
    }

    // Build proxy URL (served by another Netlify function)
    const proxyUrl = `/api/stream?url=${encodeURIComponent(videoUrl)}`;

    return json(200, {
      file_name: 'TeraBox Video',
      resolved_url: videoUrl,
      proxy_url: proxyUrl
    });
  } catch (err) {
    return json(500, { error: err.message });
  }
};

function json(statusCode, data) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  };
}
