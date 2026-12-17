// Local development entry: `npm run dev` / `npm start`
import app, { connectDB } from './app.js';

const PORT = process.env.API_PORT || 5000;

connectDB();
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
