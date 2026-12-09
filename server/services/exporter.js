const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const numbered = steps => (steps || []).map((s, i) => `${i + 1}. ${s}`).join('\n');

function toCsv(cases) {
  const head = ['Test Case ID', 'Area', 'Title', 'Type', 'Priority', 'Preconditions', 'Steps', 'Test Data', 'Expected Result', 'Status', 'Source'];
  const rows = cases.map(c => [c.tcId, c.area, c.title, c.type, c.priority, c.preconditions, numbered(c.steps), c.testData, c.expected, c.status, c.source]);
  return '\ufeff' + [head, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
}

function toMarkdown(project, cases) {
  const lines = [`# Test cases: ${project.name}`, '', project.url ? `Website: ${project.url}` : '', `Total: ${cases.length}`, ''];
  cases.forEach(c => {
    lines.push(`## ${c.tcId} ${c.title}`, `- **Area:** ${c.area}  `, `- **Type:** ${c.type}  `, `- **Priority:** ${c.priority}  `, `- **Status:** ${c.status}`);
    if (c.preconditions) lines.push(`- **Preconditions:** ${c.preconditions}`);
    lines.push('', '**Steps**', '', numbered(c.steps));
    if (c.testData) lines.push('', `**Test data:** ${c.testData}`);
    lines.push('', `**Expected result:** ${c.expected}`, '');
  });
  return lines.join('\n');
}

module.exports = { toCsv, toMarkdown };
