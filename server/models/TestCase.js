const mongoose = require('mongoose');

const TYPES = ['functional', 'negative', 'boundary', 'security', 'accessibility', 'usability', 'performance', 'compatibility'];

const testCaseSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  tcId: { type: String, required: true },
  title: { type: String, required: true },
  type: { type: String, enum: TYPES, default: 'functional', index: true },
  priority: { type: String, enum: ['P1', 'P2', 'P3'], default: 'P2', index: true },
  preconditions: { type: String, default: '' },
  steps: [String],
  testData: { type: String, default: '' },
  expected: { type: String, default: '' },
  area: { type: String, default: 'General' },
  status: { type: String, enum: ['draft', 'approved', 'rejected'], default: 'draft', index: true },
  source: { type: String, enum: ['ai', 'rules', 'manual'], default: 'manual' }
}, { timestamps: true });

testCaseSchema.statics.TYPES = TYPES;
module.exports = mongoose.model('TestCase', testCaseSchema);
