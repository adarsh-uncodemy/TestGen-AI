const router = require('express').Router();
const TestCase = require('../models/TestCase');

router.patch('/:id', async (req, res, next) => {
  try {
    const allowed = ['title', 'type', 'priority', 'preconditions', 'steps', 'testData', 'expected', 'area', 'status'];
    const patch = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
    if (typeof patch.steps === 'string') patch.steps = patch.steps.split('\n').map(s => s.trim()).filter(Boolean);
    const t = await TestCase.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators: true });
    if (!t) return res.status(404).json({ message: 'Test case not found' });
    res.json(t);
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try { await TestCase.findByIdAndDelete(req.params.id); res.json({ ok: true }); } catch (e) { next(e); }
});

module.exports = router;
