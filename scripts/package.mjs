// Creates a portal upload zip from the production build (dist folder).
import { execSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';

if (!existsSync('dist/index.html')) {
  console.error('dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

const cmd = `powershell.exe -NoProfile -Command "if (Test-Path 'deep-dig-web.zip') { Remove-Item 'deep-dig-web.zip' }; Compress-Archive -Path 'dist\\*' -DestinationPath 'deep-dig-web.zip' -Force"`;
execSync(cmd, { stdio: 'inherit' });

const kb = (statSync('deep-dig-web.zip').size / 1024).toFixed(1);
console.log(`\nCreated deep-dig-web.zip (${kb} KB). Upload the zip contents with index.html at the root.`);
