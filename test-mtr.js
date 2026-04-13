import { exec } from 'child_process';
exec('mtr --version', (err, stdout, stderr) => {
  console.log('stdout:', stdout);
  console.log('stderr:', stderr);
});
