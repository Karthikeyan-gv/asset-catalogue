const express = require('express');
const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', task: 'BE-034' });
});

app.use('/assets', require('./routes/assets'));

app.get('/', (req, res) => res.json({ msg: 'Use /assets?tags=design&page=1' }));

module.exports = app;