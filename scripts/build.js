const path = require('path');
const { spawn } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const clientDir = path.join(rootDir, 'client');
const viteBin = path.join(clientDir, 'node_modules', 'vite', 'bin', 'vite.js');

const result = spawn(process.execPath, [viteBin, 'build'], {
  cwd: clientDir,
  stdio: 'inherit',
  shell: false,
});

result.on('exit', (code) => {
  process.exit(code ?? 1);
});
