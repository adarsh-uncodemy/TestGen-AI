const Project = require('../models/Project');
const TestCase = require('../models/TestCase');
const { analyzeUrl } = require('./crawler');
const { generateWithRules } = require('./ruleGenerator');
const { generateWithAI, aiAvailable } = require('./aiGenerator');

const ALL_TYPES = TestCase.TYPES;

/** Produces test cases for a project and stores them. Returns { created, generator, notice }. */
async function generateForProject(project, { mode = 'auto', types, count = 25, replace = false } = {}) {
  const wanted = (types && types.length ? types : ALL_TYPES).filter(t => ALL_TYPES.includes(t));
  const limit = Math.min(Math.max(Number(count) || 25, 5), 80);
  let notice = '';

  if (project.url) {
    try { project.pageAnalysis = await analyzeUrl(project.url); if (project.pageAnalysis.warning) notice = project.pageAnalysis.warning; }
    catch (e) {
      if (!project.requirements.trim()) throw e;
      notice = `${e.message}. Generated from requirements only.`;
      project.pageAnalysis = null;
    }
  }
  const input = { analysis: project.pageAnalysis, requirements: project.requirements, types: wanted, count: limit };

  let cases, generator;
  const wantAI = mode === 'ai' || (mode === 'auto' && aiAvailable());
  if (mode === 'ai' && !aiAvailable()) throw new Error('AI mode needs ANTHROPIC_API_KEY in server/.env. Use "Rule engine" or add a key.');
  if (wantAI) {
    try { cases = await generateWithAI(input); generator = 'ai'; }
    catch (e) {
      if (mode === 'ai') throw e;
      notice = (notice ? notice + ' ' : '') + `AI generation failed (${e.message}); rule engine used instead.`;
    }
  }
  if (!cases) { cases = generateWithRules(input).filter(c => wanted.includes(c.type)).slice(0, limit); generator = 'rules'; }
  if (!cases.length) throw new Error('No test cases could be generated. Provide a reachable URL or some requirements.');

  if (replace) { await TestCase.deleteMany({ project: project._id, source: { $ne: 'manual' } }); }
  const existing = new Set((await TestCase.find({ project: project._id }).select('title').lean()).map(t => t.title.toLowerCase()));
  const fresh = cases.filter(c => !existing.has(c.title.toLowerCase()));

  let n = project.nextTcNumber;
  const docs = fresh.map(c => ({ ...c, project: project._id, tcId: `TC-${String(n++).padStart(3, '0')}`, source: generator }));
  project.nextTcNumber = n;
  project.lastGenerator = generator;
  await project.save();
  if (docs.length) await TestCase.insertMany(docs);
  return { created: docs.length, skippedDuplicates: cases.length - fresh.length, generator, notice };
}

module.exports = { generateForProject };
