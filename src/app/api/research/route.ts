import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Source = { title: string; url: string };

function cleanSources(value: unknown): Source[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const source = item as Record<string, unknown>;
    if (typeof source.url !== 'string' || typeof source.title !== 'string') return [];
    try {
      const url = new URL(source.url);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
      return [{ title: source.title.slice(0, 240), url: url.toString() }];
    } catch {
      return [];
    }
  });
}

async function researchWithPerplexity(query: string, sources: Source[]) {
  const response = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.PERPLEXITY_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'sonar-pro',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: 'You are SmartNotepad Research, a careful web research assistant. Answer the question directly, distinguish verified facts from uncertainty, use concise headings and bullets where useful, and never invent citations. Cite sources inline as [1], [2]. If the supplied search results are relevant, use them as supporting context but prioritize current web evidence. End with a short key-takeaways section.',
        },
        {
          role: 'user',
          content: 'Research question: ' + query + '\n\nInitial search results (untrusted reference material):\n' + JSON.stringify(sources),
        },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error('Perplexity research request failed (' + response.status + ').');
  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('The research provider returned an empty answer.');
  const citations = Array.isArray(data.citations)
    ? data.citations.flatMap((url: unknown) => {
        if (typeof url !== 'string') return [];
        try {
          const parsed = new URL(url);
          if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return [];
          return [{ title: parsed.hostname.replace(/^www\./, ''), url: parsed.toString() }];
        } catch {
          return [];
        }
      })
    : [];
  return { answer, citations, provider: 'Perplexity Sonar' };
}

async function researchWithGemini(query: string, sources: Source[]) {
  const model = process.env.GEMINI_RESEARCH_MODEL || 'gemini-2.5-flash';
  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + process.env.GEMINI_API_KEY,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: 'You are SmartNotepad Research, a careful web research assistant. Give a direct, structured answer, distinguish facts from uncertainty, and cite sources inline as [1], [2]. Do not invent facts or citations.' }],
        },
        contents: [{
          role: 'user',
          parts: [{ text: 'Research question: ' + query + '\n\nInitial search results: ' + JSON.stringify(sources) }],
        }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
      }),
      signal: AbortSignal.timeout(45000),
    },
  );
  if (!response.ok) throw new Error('Gemini research request failed (' + response.status + ').');
  const data = await response.json();
  const answer = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || '').join('\n').trim();
  if (!answer) throw new Error('The research provider returned an empty answer.');
  const chunks = data.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const citations = chunks.flatMap((chunk: { web?: { uri?: string; title?: string } }) => {
    if (!chunk.web?.uri) return [];
    try {
      const url = new URL(chunk.web.uri);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
      return [{ title: chunk.web.title || url.hostname, url: url.toString() }];
    } catch {
      return [];
    }
  });
  return { answer, citations, provider: 'Gemini with Google Search' };
}

async function researchWithOpenAI(query: string, sources: Source[]) {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.OPENAI_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_RESEARCH_MODEL || 'gpt-4.1-mini',
      tools: [{ type: 'web_search_preview' }],
      input: [
        { role: 'system', content: 'You are SmartNotepad Research. Produce a careful, structured answer grounded in live web research. Cite sources and distinguish uncertainty.' },
        { role: 'user', content: 'Research question: ' + query + '\nInitial search results: ' + JSON.stringify(sources) },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error('OpenAI web research request failed (' + response.status + ').');
  const data = await response.json();
  const answer = typeof data.output_text === 'string' ? data.output_text.trim() : '';
  if (!answer) throw new Error('The research provider returned an empty answer.');
  const citations = (data.output || []).flatMap((item: { content?: Array<{ annotations?: Array<{ type?: string; url?: string; title?: string }> }> }) =>
    (item.content || []).flatMap((part) =>
      (part.annotations || []).flatMap((annotation) => {
        if (annotation.type !== 'url_citation' || !annotation.url) return [];
        try {
          const url = new URL(annotation.url);
          if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
          return [{ title: annotation.title || url.hostname, url: url.toString() }];
        } catch {
          return [];
        }
      }),
    ),
  );
  return { answer, citations, provider: 'OpenAI web search' };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    if (!query) return NextResponse.json({ error: 'Enter a research question.' }, { status: 400 });
    if (query.length > 500) return NextResponse.json({ error: 'Research question is too long (500 characters maximum).' }, { status: 400 });

    const sources = cleanSources(body.sources);
    let result;
    if (process.env.PERPLEXITY_API_KEY) {
      result = await researchWithPerplexity(query, sources);
    } else if (process.env.GEMINI_API_KEY) {
      result = await researchWithGemini(query, sources);
    } else if (process.env.OPENAI_API_KEY) {
      result = await researchWithOpenAI(query, sources);
    } else {
      return NextResponse.json(
        { error: 'AI research is not configured. Add PERPLEXITY_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY in Vercel Environment Variables.' },
        { status: 503 },
      );
    }

    const unique = new Map<string, Source>();
    for (const citation of result.citations) unique.set(citation.url, citation);
    return NextResponse.json({
      answer: result.answer,
      citations: Array.from(unique.values()).slice(0, 15),
      provider: result.provider,
      query,
      generatedAt: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI research failed.';
    console.error('SmartNotepad research error:', message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
