const router = require('express').Router();
const Project = require('../models/Project');
const TestCase = require('../models/TestCase');
const { generateForProject } = require('../services/generate');
const { analyzeUrl } = require('../services/crawler');
const { toCsv, toMarkdown } = require('../services/exporter');

// Preview what the crawler sees, without saving anything
router.post('/analyze', async (req, res, next) => {
  try {
    if (!req.body.url) return res.status(400).json({ message: 'url is required' });
    res.json(await analyzeUrl(req.body.url));
  } catch (e) { e.status = 422; next(e); }
});

// One-shot: create project + generate
router.post('/generate', async (req, res, next) => {
  try {
    const { name, url = '', requirements = '', mode, types, count } = req.body;
    if (!url.trim() && !requirements.trim()) return res.status(400).json({ message: 'Enter a website URL, requirements, or both.' });
    const project = await Project.create({
      name: (name || '').trim() || (url ? new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url).hostname : 'Untitled project'),
      url: url.trim(), requirements
    });
    try {
      const result = await generateForProject(project, { mode, types, count });
      res.status(201).json({ project, ...result });
    } catch (e) {
      await Project.findByIdAndDelete(project._id);
      e.status = 422; throw e;
    }
  } catch (e) { next(e); }
});

router.get('/', async (_req, res, next) => {
  try {
    const projects = await Project.find().sort({ updatedAt: -1 }).select('-pageAnalysis').lean();
    const counts = await TestCase.aggregate([{ $group: { _id: '$project', total: { $sum: 1 }, approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } } } }]);
    const map = Object.fromEntries(counts.map(c => [String(c._id), c]));
    res.json(projects.map(p => ({ ...p, total: map[p._id]?.total || 0, approved: map[p._id]?.approved || 0 })));
  } catch (e) { next(e); }
});

router.get('/stats', async (_req, res, next) => {
  try {
    const [projects, total, byType, byPriority, byStatus, bySource] = await Promise.all([
      Project.countDocuments(), TestCase.countDocuments(),
      TestCase.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      TestCase.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      TestCase.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      TestCase.aggregate([{ $group: { _id: '$source', count: { $sum: 1 } } }])
    ]);
    const f = a => a.map(x => ({ name: x._id, count: x.count }));
    res.json({ projects, total, byType: f(byType), byPriority: f(byPriority), byStatus: f(byStatus), bySource: f(bySource) });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const p = await Project.findById(req.params.id).lean();
    if (!p) return res.status(404).json({ message: 'Project not found' });
    res.json(p);
  } catch (e) { next(e); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const patch = {};
    ['name', 'url', 'requirements'].forEach(k => { if (req.body[k] !== undefined) patch[k] = req.body[k]; });
    const p = await Project.findByIdAndUpdate(req.params.id, patch, { new: true });
    if (!p) return res.status(404).json({ message: 'Project not found' });
    res.json(p);
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await TestCase.deleteMany({ project: req.params.id });
    await Project.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Generate more (or regenerate) for an existing project
router.post('/:id/generate', async (req, res, next) => {
  try {
    const p = await Project.findById(req.params.id);
    if (!p) return res.status(404).json({ message: 'Project not found' });
    if (req.body.url !== undefined) p.url = req.body.url;
    if (req.body.requirements !== undefined) p.requirements = req.body.requirements;
    try { res.json(await generateForProject(p, req.body)); } catch (e) { e.status = 422; throw e; }
  } catch (e) { next(e); }
});

// Test cases of a project
router.get('/:id/testcases', async (req, res, next) => {
  try {
    const { type, priority, status, q } = req.query;
    const filter = { project: req.params.id };
    if (type) filter.type = type;
    if (priority) filter.priority = priority;
    if (status) filter.status = status;
    if (q) filter.title = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    res.json(await TestCase.find(filter).sort({ tcId: 1 }).lean());
  } catch (e) { next(e); }
});

router.post('/:id/testcases', async (req, res, next) => {
  try {
    const p = await Project.findById(req.params.id);
    if (!p) return res.status(404).json({ message: 'Project not found' });
    const tcId = `TC-${String(p.nextTcNumber).padStart(3, '0')}`;
    p.nextTcNumber += 1; await p.save();
    res.status(201).json(await TestCase.create({ ...req.body, project: p._id, tcId, source: 'manual' }));
  } catch (e) { next(e); }
});

router.post('/:id/testcases/bulk-status', async (req, res, next) => {
  try {
    const { ids = [], status } = req.body;
    if (!['draft', 'approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
    const r = await TestCase.updateMany({ project: req.params.id, _id: { $in: ids } }, { status });
    res.json({ updated: r.modifiedCount });
  } catch (e) { next(e); }
});

router.post('/:id/testcases/bulk-delete', async (req, res, next) => {
  try {
    const r = await TestCase.deleteMany({ project: req.params.id, _id: { $in: req.body.ids || [] } });
    res.json({ deleted: r.deletedCount });
  } catch (e) { next(e); }
});

// Export  ?format=csv|json|md  &status=approved (optional)
router.get('/:id/export', async (req, res, next) => {
  try {
    const p = await Project.findById(req.params.id).lean();
    if (!p) return res.status(404).json({ message: 'Project not found' });
    const filter = { project: p._id };
    if (req.query.status) filter.status = req.query.status;
    const cases = await TestCase.find(filter).sort({ tcId: 1 }).lean();
    const base = p.name.replace(/[^\w-]+/g, '_');
    const fmt = req.query.format || 'csv';
    if (fmt === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename=${base}-testcases.json`);
      return res.json({ project: { name: p.name, url: p.url }, testCases: cases });
    }
    if (fmt === 'md') {
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=${base}-testcases.md`);
      return res.send(toMarkdown(p, cases));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=${base}-testcases.csv`);
    res.send(toCsv(cases));
  } catch (e) { next(e); }
});

module.exports = router;
