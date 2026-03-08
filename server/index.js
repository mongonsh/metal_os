import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || process.env.API_PORT || 8787);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

app.use(express.json({ limit: '1mb' }));

const CACTUS_LLM_URL = process.env.CACTUS_LLM_URL || '';
const CACTUS_API_KEY = process.env.CACTUS_API_KEY || '';
const CACTUS_MODEL = process.env.CACTUS_MODEL || 'gpt-4o-mini';
const SHISA_API_KEY = process.env.SHISA_API_KEY || '';
const SHISA_TTS_URL = process.env.SHISA_TTS_URL || 'https://api.shisa.ai/v1/audio/speech';
const SHISA_TTS_MODEL = process.env.SHISA_TTS_MODEL || 'shisa-tts-1';
const SHISA_TTS_VOICE = process.env.SHISA_TTS_VOICE || 'alloy';

function getTextFromResponse(data) {
  if (!data) return '';
  if (typeof data.output_text === 'string') return data.output_text;
  if (Array.isArray(data.choices) && data.choices[0]?.message?.content) {
    const content = data.choices[0].message.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      const firstText = content.find((c) => c?.type === 'text')?.text;
      if (firstText) return firstText;
    }
  }
  if (typeof data.text === 'string') return data.text;
  return '';
}

async function callCactus(messages) {
  if (!CACTUS_API_KEY) {
    throw new Error('CACTUS_API_KEY is missing. Set it in .env.');
  }

  const candidateUrls = CACTUS_LLM_URL
    ? [CACTUS_LLM_URL]
    : [
        'https://api.cactuscompute.com/v1/chat/completions',
        'https://api.cactuscompute.com/v1/llm/chat/completions',
        'https://cactuscompute.com/api/v1/chat/completions',
      ];

  let lastError = '';

  for (const url of candidateUrls) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${CACTUS_API_KEY}`,
        'x-api-key': CACTUS_API_KEY,
      },
      body: JSON.stringify({
        model: CACTUS_MODEL,
        messages,
        temperature: 0.2,
      }),
    });

    if (!res.ok) {
      const details = await res.text();
      lastError = `Tried ${url} -> (${res.status}) ${details}`;
      continue;
    }

    const data = await res.json();
    const text = getTextFromResponse(data);
    if (!text) {
      lastError = `Tried ${url} -> response had no text content`;
      continue;
    }

    return text;
  }

  throw new Error(
    `Cactus request failed. Set CACTUS_LLM_URL in .env to your exact docs endpoint. Last error: ${lastError || 'no successful endpoint'}`
  );
}

function systemPromptFor(name) {
  if (name === 'Scheduling Agent') {
    return 'You are a steel-factory scheduling agent. Give concise production sequencing advice.';
  }
  if (name === 'Stock Agent') {
    return 'You are a steel-factory stock agent. Focus on inventory, reserves, and low-stock risk.';
  }
  return 'You are an energy optimization agent for a steel factory. Focus on load balancing and energy cost impact.';
}

function fallbackAgentReply(agent, message) {
  const text = String(message || '').toLowerCase();
  if (agent === 'Scheduling Agent') {
    if (text.includes('urgent') || text.includes('priority')) {
      return 'Prioritize ORD-101 on Furnace A, then route ORD-102 to Rolling Cell C to protect due dates.';
    }
    return 'Suggested sequence: ORD-101 -> ORD-103 -> ORD-102 for balanced throughput.';
  }
  if (agent === 'Stock Agent') {
    if (text.includes('stock') || text.includes('inventory')) {
      return 'Stock check: rolls 85 tons, bars 140 tons, finished sheet 45 tons. Keep urgent reserve at current level.';
    }
    return 'No critical stockout detected. Finished sheet remains near alert threshold.';
  }
  if (text.includes('energy') || text.includes('peak')) {
    return 'Peak load window is 12:00-16:00. Shift high-heat work earlier where possible.';
  }
  return 'Energy profile is stable. Maintain current dispatch to avoid peak surge.';
}

app.post('/api/agents/chat', async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }

    const agentNames = ['Scheduling Agent', 'Stock Agent', 'Energy Agent'];

    const settled = await Promise.allSettled(
      agentNames.map(async (agent) => {
        const reply = await callCactus([
          { role: 'system', content: systemPromptFor(agent) },
          { role: 'user', content: message },
        ]);
        return { agent, reply, source: 'cactus' };
      })
    );

    const agentOutputs = settled.map((item, idx) => {
      const agent = agentNames[idx];
      if (item.status === 'fulfilled') return item.value;
      console.error(`[agents] ${agent} upstream error:`, item.reason?.message || item.reason);
      return {
        agent,
        reply: fallbackAgentReply(agent, message),
        source: 'fallback',
      };
    });

    const combinedReply = agentOutputs
      .map((a) => `${a.agent}: ${a.reply}`)
      .join('\n\n');

    return res.json({
      reply: combinedReply,
      agents: agentOutputs,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'server_error' });
  }
});

app.post('/api/voice/tts', async (req, res) => {
  try {
    const text = String(req.body?.text || '').trim();
    if (!text) {
      return res.status(400).json({ error: 'text is required' });
    }
    if (!SHISA_API_KEY) {
      return res.status(500).json({ error: 'SHISA_API_KEY is missing in .env' });
    }

    const candidateUrls = Array.from(
      new Set([
        SHISA_TTS_URL,
        'https://api.shisa.ai/v1/audio/speech',
        'https://talk.shisa.ai/v1/audio/speech',
        'https://api.shisa.ai/v1/tts',
      ].filter(Boolean))
    );

    const payloads = [
      { model: SHISA_TTS_MODEL, voice: SHISA_TTS_VOICE, input: text, format: 'mp3' },
      { model: SHISA_TTS_MODEL, voice: SHISA_TTS_VOICE, text, format: 'mp3' },
      { model: SHISA_TTS_MODEL, voice_id: SHISA_TTS_VOICE, input: text, output_format: 'mp3' },
    ];

    let lastError = 'Unknown Shisa TTS failure';

    for (const url of candidateUrls) {
      for (const body of payloads) {
        const upstream = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${SHISA_API_KEY}`,
            'x-api-key': SHISA_API_KEY,
          },
          body: JSON.stringify(body),
        });

        if (!upstream.ok) {
          const details = await upstream.text();
          lastError = `${url} -> (${upstream.status}) ${details}`;
          continue;
        }

        const contentType = upstream.headers.get('content-type') || '';

        if (contentType.includes('application/json')) {
          const data = await upstream.json();
          const base64 = data.audio_base64 || data.audio || '';
          const audioUrl = data.audio_url || data.url || '';

          if (base64) {
            const audioBuffer = Buffer.from(base64, 'base64');
            res.setHeader('Content-Type', 'audio/mpeg');
            return res.send(audioBuffer);
          }

          if (audioUrl) {
            const audioRes = await fetch(audioUrl);
            if (!audioRes.ok) {
              lastError = `Audio URL fetch failed (${audioRes.status})`;
              continue;
            }
            const buf = Buffer.from(await audioRes.arrayBuffer());
            res.setHeader('Content-Type', audioRes.headers.get('content-type') || 'audio/mpeg');
            return res.send(buf);
          }

          lastError = `${url} -> JSON returned but no audio payload found`;
          continue;
        }

        const audioArrayBuffer = await upstream.arrayBuffer();
        const audioBuffer = Buffer.from(audioArrayBuffer);
        res.setHeader('Content-Type', contentType.includes('audio') ? contentType : 'audio/mpeg');
        return res.send(audioBuffer);
      }
    }

    return res.status(502).json({
      error: `Shisa TTS failed. Set SHISA_TTS_URL from your Shisa docs. Last error: ${lastError}`,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'tts_server_error' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, providers: ['cactus', 'shisa'] });
});

// Serve built frontend in production deployment.
app.use(express.static(distPath));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
