const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  url: { type: String, default: '' },
  requirements: { type: String, default: '' },
  pageAnalysis: { type: mongoose.Schema.Types.Mixed, default: null },
  lastGenerator: { type: String, enum: ['ai', 'rules', ''], default: '' },
  nextTcNumber: { type: Number, default: 1 }
}, { timestamps: true });

module.exports = mongoose.model('Project', projectSchema);
