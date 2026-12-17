const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8');
const images = {};
for(const file of fs.readdirSync(path.join(__dirname,'src/art')).sort()) {
  const {name,ext} = path.parse(file);
  const type = ext === '.svg' ? 'svg+xml' : ext.slice(1);
  const bytes = fs.readFileSync(path.join(__dirname,'src/art',file));
  images[name] = 'data:image/'+type+';base64,'+bytes.toString('base64');
}
const app = read('src/app.js');
const lib = JSON.parse(read('src/icons.json'));
const data = {images,icons:lib,...JSON.parse(read('src/content.json'))};
const html = read('src/layout.html')
  .replace('/* STYLES */',()=>read('src/app.css'))
  .replace('/* APP */',()=>app)
  .replace('/* DATA */',()=>`const content = ${JSON.stringify(data).replaceAll('<','\\u003c')};`)
  .replace('<!-- LICENSE -->',()=>`<!-- Lucide icons\n${read('LUCIDE-LICENSE.txt')}\n-->`);
fs.writeFileSync(path.join(__dirname,'index.html'),html);
console.log(`Built index.html (${Math.ceil(Buffer.byteLength(html)/1024)} KiB)`);
