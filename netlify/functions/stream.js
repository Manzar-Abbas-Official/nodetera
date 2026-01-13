// Simple streaming proxy to avoid CORS and keep NDUS server-side
import fetch from 'node-fetch';

const NDUS = process.env.NDUS;

export const handler = async (event) => {
  try {
    const { url } = event.queryStringParameters || {};
    if (!url) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'text/plain' },
        body: 'Missing url'
      };
    }

    // Fetch upstream video (mp4/m3u8/segments)
    const upstream = await fetch(url, {
      headers: {
        'Cookie': NDUS || '',
        'User-Agent': 'Mozilla/5.0',
        'Accept': '*/*',
        'Origin': event.headers?.origin || ''
      }
    });

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const buffer = await upstream.buffer();

    return {
      statusCode: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
        // For HLS, allow range requests if upstream supports it (Netlify Functions return full body here)
        'Accept-Ranges': 'bytes'
      },
      body: buffer.toString('base64'),
      isBase64Encoded: true
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'text/plain' },
      body: 'Proxy error: ' + err.message
    };
  }
};
