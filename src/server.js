require('dotenv').config();
const app = require('./app');
require('./db');

const PORT = process.env.PORT || 3000;

// For local dev
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running on ${PORT}`));
}

// For Vercel
module.exports = app;