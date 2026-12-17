// Runs the Express server (server/app.js) as a Netlify Function.
// netlify.toml sends /api/* and /uploads/* here.
import serverless from 'serverless-http';
import { connectLambda } from '@netlify/blobs';

process.env.IMAGE_STORE = 'netlify';

const { default: app } = await import('../app.js');

const run = serverless(app, {
  binary: ['image/*', 'multipart/form-data'],
  // Requests may arrive as /.netlify/functions/api/...; give Express the original path
  request: (req) => {
    req.url = req.url.replace(/^\/\.netlify\/functions\/api/, '') || '/';
  },
});

export const handler = async (event, context) => {
  if (event.blobs) connectLambda(event); // gives Netlify Blobs its credentials for this request
  context.callbackWaitsForEmptyEventLoop = false; // keep the DB connection open between calls
  return run(event, context);
};
