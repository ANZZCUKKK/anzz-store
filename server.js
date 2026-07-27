const express = require('express');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'dashboard.html'));
});

app.get('/api/test', (req, res) => {
  res.json({ status: 'ok', message: 'Server ANZZ STORE berjalan!' });
});

app.listen(port, () => {
  console.log('🚀 ANZZ STORE running on port ' + port);
});
