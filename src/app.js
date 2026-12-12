const express = require('express');
const assetsRouter = require('./routes/assets');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/assets', assetsRouter);

module.exports = app;