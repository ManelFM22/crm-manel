const fs = require('fs');

const html = fs.readFileSync('app/index.html', 'utf8');
const js = fs.readFileSync('app/app.js', 'utf8');
const config = fs.readFileSync('app/config.js', 'utf8');

if (!html.includes('./styles.css')) throw new Error('Missing stylesheet link');
if (!html.includes('./config.js')) throw new Error('Missing config script');
if (!html.includes('./app.js')) throw new Error('Missing app script');

new Function(config);
new Function(js);

console.log('checks ok');
