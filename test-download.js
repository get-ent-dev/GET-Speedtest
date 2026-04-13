import http from 'http';

const req = http.get('http://localhost:3000/api/download', (res) => {
  console.log('Status:', res.statusCode);
  console.log('Headers:', res.headers);
  
  let bytes = 0;
  res.on('data', (chunk) => {
    bytes += chunk.length;
    if (bytes > 1024 * 1024 * 10) { // 10MB
      console.log('Received 10MB, aborting');
      req.destroy();
    }
  });
  
  res.on('end', () => {
    console.log('End');
  });
});

req.on('error', (e) => {
  console.log('Error:', e.message);
});
