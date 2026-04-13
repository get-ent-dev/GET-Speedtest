import https from 'https';

https.get('https://stat.ripe.net/data/network-info/data.json?resource=8.8.8.8', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => console.log(data));
});
