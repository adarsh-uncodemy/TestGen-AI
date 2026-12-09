require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { aiAvailable } = require('./services/aiGenerator');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', db: mongoose.connection.readyState === 1, ai: aiAvailable(), model: aiAvailable() ? (process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5') : null }));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/testcases', require('./routes/testcases'));

const dist = path.join(__dirname, '../client/dist');
app.use(express.static(dist));
app.get(/^\/(?!api).*/, (req, res, next) => { res.sendFile(path.join(dist, 'index.html'), err => err && next()); });

app.use((err, _req, res, _next) => {
  if (!err.status || err.status >= 500) console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/testgen-ai')
  .then(() => app.listen(PORT, () => console.log(`TestGen AI API on http://localhost:${PORT}  (AI: ${aiAvailable() ? 'enabled' : 'rule engine only'})`)))
  .catch(err => { console.error('MongoDB connection failed:', err.message); process.exit(1); });
