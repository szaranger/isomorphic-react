import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = path.resolve('dist/static');
const home = fs.readFileSync(path.join(root,'index.html'),'utf8');
const notFound = fs.readFileSync(path.join(root,'404.html'),'utf8');
if (!home.includes('/isomorphic-react/assets/')) throw new Error('missing base-prefixed asset in index.html');
if (!notFound.includes('Page not found')) throw new Error('missing 404 content');

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const prefix = '/isomorphic-react';
  if (!url.pathname.startsWith(prefix)) { res.statusCode = 404; return res.end('not found'); }
  let rel = url.pathname.slice(prefix.length) || '/';
  let file = path.join(root, rel);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) {
    res.statusCode = 404; res.setHeader('content-type','text/html; charset=utf-8');
    return fs.createReadStream(path.join(root,'404.html')).pipe(res);
  }
  if (file.endsWith('.html')) res.setHeader('content-type','text/html; charset=utf-8');
  if (file.endsWith('.js')) res.setHeader('content-type','text/javascript; charset=utf-8');
  fs.createReadStream(file).pipe(res);
});

await new Promise((r) => server.listen(0,'127.0.0.1',r));
const port = server.address().port;
const base = `http://127.0.0.1:${port}/isomorphic-react`;
const get = async (p) => { const r = await fetch(base+p); return {status:r.status, text: await r.text()}; };
const homeRes = await get('/');
if (homeRes.status !== 200 || !homeRes.text.includes('Hello from a server-rendered React app.')) throw new Error('home failed');
const aboutRes = await get('/about/');
if (aboutRes.status !== 200 || !aboutRes.text.includes('About this app.')) throw new Error('about failed');
const missRes = await get('/nope/');
if (missRes.status !== 404 || !missRes.text.includes('Page not found')) throw new Error('404 failed');
server.close();
console.log('SSG subpath smoke ok');
