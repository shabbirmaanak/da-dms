// Starts the Next.js standalone server (server.js) on WEB_CONCURRENCY worker
// processes that share one port, so one container can use several CPU cores.
// WEB_CONCURRENCY=1 (the default) runs a single process, exactly like `node server.js`.
const cluster = require('node:cluster');

const workers = Math.max(1, Number(process.env.WEB_CONCURRENCY) || 1);

if (workers === 1 || !cluster.isPrimary) {
  require('./server.js');
} else {
  let stopping = false;

  for (let i = 0; i < workers; i++) cluster.fork();

  // Replace a worker that crashes; wait a second so a worker that fails at
  // start-up cannot spin in a tight restart loop.
  cluster.on('exit', (worker, code, signal) => {
    if (stopping) return;
    console.error(`worker ${worker.process.pid} exited (${signal || code}), starting a new one`);
    setTimeout(() => cluster.fork(), 1000);
  });

  // `docker stop` sends SIGTERM: stop the workers, then exit.
  const shutdown = () => {
    stopping = true;
    for (const w of Object.values(cluster.workers)) w.process.kill('SIGTERM');
    setTimeout(() => process.exit(0), 5000).unref();
    cluster.on('exit', () => {
      if (Object.keys(cluster.workers).length === 0) process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
