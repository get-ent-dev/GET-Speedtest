import { exec } from 'child_process';
exec('ping -c 1 8.8.8.8', (err, stdout, stderr) => {
  console.log('err:', err);
  console.log('stdout:', stdout);
  console.log('stderr:', stderr);
});
