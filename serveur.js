// Guerre aérienne, serveur multijoueur. Prérequis : Node.js (nodejs.org)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const PAGE = path.join(__dirname, 'guerre-aerienne-v2.html');

const server = http.createServer((req, res) => {
  fs.readFile(PAGE, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Fichier du jeu introuvable.');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
const clients = new Map(); // connexion -> identifiant
let nextId = 1;

const sendTo = (ws, obj) => { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); };
const broadcast = (obj, except) => {
  const s = JSON.stringify(obj);
  for (const ws of clients.keys()) if (ws !== except && ws.readyState === 1) ws.send(s);
};

wss.on('connection', (ws) => {
  const id = nextId++;
  clients.set(ws, id);
  sendTo(ws, { t: 'hello', id });
  broadcast({ t: 'count', n: clients.size });
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    m.id = id;
    if (m.t === 'hit') {
      for (const [other, oid] of clients) if (oid === m.to) sendTo(other, m);
    } else {
      broadcast(m, ws);
    }
  });
  ws.on('close', () => {
    clients.delete(ws);
    broadcast({ t: 'bye', id });
    broadcast({ t: 'count', n: clients.size });
  });
});

server.on('error', (e) => console.log('Erreur serveur : ' + e.message));
server.listen(PORT, () => {
  console.log('Serveur de Guerre aérienne prêt sur le port ' + PORT);
  console.log('Sur ce PC : http://localhost:' + PORT);
});
