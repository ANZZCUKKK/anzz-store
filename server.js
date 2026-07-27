const express = require('express');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

app.get('/api/test', (req, res) => {
  res.json({ status: 'ok', message: 'Server berjalan!' });
});

app.get('/admin', (req, res) => {
  res.sendFile(__dirname + '/public/admin/dashboard.html');
});

app.listen(port, () => {
  console.log('Server running on port ' + port);
});
