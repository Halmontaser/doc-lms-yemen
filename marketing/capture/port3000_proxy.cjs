#!/usr/bin/env node
/**
 * Minimal TCP pass-through so http://localhost:3000 reaches the LMS dev server
 * that Windows reserves port 3000 against and therefore binds on 5000.
 *
 *   node capture/port3000_proxy.cjs [--listen=3000] [--target=5000]
 */
const net = require('net');

const arg = (name, dflt) => {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`));
  return hit ? Number(hit.split('=')[1]) : dflt;
};
const LISTEN = arg('listen', 3000);
const TARGET = arg('target', 5000);

const server = net.createServer((client) => {
  const upstream = net.connect(TARGET, '127.0.0.1');
  client.on('error', () => upstream.destroy());
  upstream.on('error', () => client.destroy());
  client.pipe(upstream);
  upstream.pipe(client);
});

server.on('error', (e) => {
  console.error(`[proxy] failed to listen on ${LISTEN}: ${e.code}`);
  process.exit(1);
});

server.listen(LISTEN, '127.0.0.1', () => {
  console.log(`[proxy] http://localhost:${LISTEN} -> 127.0.0.1:${TARGET}`);
});
