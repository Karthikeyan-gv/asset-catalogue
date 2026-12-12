require('dotenv').config();
const app = require('./app');
const PORT = process.env.PORT || 3000;

require('./db');
app.listen(PORT, () => console.log(`Server running on ${PORT}`));