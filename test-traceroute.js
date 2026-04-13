import { exec } from 'child_process';
exec('traceroute 8.8.8.8', (err, stdout, stderr) => {
  console.log('err:', err?.message);
  console.log('stdout:', stdout);
  console.log('stderr:', stderr);
});
