import { exec } from 'child_process';
exec('ping -c 1 -t 1 -v 8.8.8.8', (err, stdout, stderr) => {
  console.log('stdout:', stdout);
});
