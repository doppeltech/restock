import fs from 'node:fs';
const read = name => fs.readFileSync(name,'utf8');
const bundle = JSON.stringify({
  service:read('apps-script/Code.gs'),
  block:read('shopify/restock.liquid')
}).replaceAll('<','\\u003c');
const html = read('tools/setup.template.html').replace('/* SOURCES */ null',()=>bundle);
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/setup.html',html);
console.log('Built dist/setup.html');
