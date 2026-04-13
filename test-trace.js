import https from 'https';

https.get('https://api.hackertarget.com/mtr/?q=8.8.8.8', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => console.log(data));
});
