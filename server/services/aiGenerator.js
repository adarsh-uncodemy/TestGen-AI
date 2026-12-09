const TYPES = ['functional', 'negative', 'boundary', 'security', 'accessibility', 'usability', 'performance', 'compatibility'];

const aiAvailable = () => Boolean(process.env.ANTHROPIC_API_KEY);

function compactAnalysis(a) {
  if (!a) return null;
  const { textPreview, sampleLinks, ...rest } = a;
  return { ...rest, textPreview: (textPreview || '').slice(0, 400), sampleLinks: (sampleLinks || []).slice(0, 8) };
}

function buildPrompt({ analysis, requirements, types, count }) {
  return `You are a senior QA engineer. Write test cases for the product described below.

${analysis ? `WEBSITE ANALYSIS (crawled from the live page):\n${JSON.stringify(compactAnalysis(analysis))}\n` : ''}
${requirements ? `REQUIREMENTS:\n${requirements.slice(0, 6000)}\n` : ''}
Rules:
- Produce about ${count} test cases covering these types: ${types.join(', ')}.
- Ground every case in the analysis or requirements above. Use the real field names, button labels and limits you were given. Do not invent features that are not mentioned.
- Each case must be specific and executable by a manual tester: concrete steps and concrete expected results.
- Include positive, negative and boundary cases where relevant. Prioritise: P1 critical, P2 important, P3 nice to have.
- Output ONLY a JSON array, no markdown, no commentary. Each item:
{"area":"feature or page section","title":"short title","type":"one of ${TYPES.join('|')}","priority":"P1|P2|P3","preconditions":"string","steps":["step 1","step 2"],"testData":"string","expected":"string"}`;
}

function extractJson(text) {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end === -1) throw new Error('AI response did not contain a JSON array');
  return JSON.parse(text.slice(start, end + 1));
}

async function generateWithAI({ analysis, requirements, types, count }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 8000,
      messages: [{ role: 'user', content: buildPrompt({ analysis, requirements, types, count }) }]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `AI request failed (${res.status})`);
  const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  const raw = extractJson(text);
  return raw.filter(t => t && t.title && Array.isArray(t.steps)).map(t => ({
    area: String(t.area || 'General'), title: String(t.title), type: TYPES.includes(t.type) ? t.type : 'functional',
    priority: ['P1', 'P2', 'P3'].includes(t.priority) ? t.priority : 'P2', preconditions: String(t.preconditions || ''),
    steps: t.steps.map(String), testData: String(t.testData || ''), expected: String(t.expected || '')
  }));
}

module.exports = { generateWithAI, aiAvailable };
