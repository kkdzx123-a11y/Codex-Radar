import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import metadata from '../src/seo-metadata.json' with {type:'json'};
import guides from '../src/radar-guides.json' with {type:'json'};

const entries = ['countdown','banked','alerts','sources'];
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const template = readFileSync('dist/index.html','utf8')
  .replace(/<meta (?:property="og:|name="twitter:|name="description").*?>/g,'');
function page(lang,path,title,description) {
  const dir = 'dist/' + (lang === 'en' ? '' : lang + '/') + path;
  mkdirSync(dir,{recursive:true});
  const html = template.replace('<html lang="en">','<html lang="'+lang+'">')
    .replace(/<title>.*?<\/title>/, '<title>'+escape(title)+'</title>\n    <meta name="description" content="'+escape(description)+'"/>\n    <meta property="og:title" content="'+escape(title)+'"/>\n    <meta property="og:description" content="'+escape(description)+'"/>\n    <meta property="og:site_name" content="Codex Radar"/>');
  writeFileSync(dir+'index.html',html);
}
for (const [lang,copy] of Object.entries(guides)) {
  const {home,history} = metadata[lang];
  page(lang,'',home.title,home.description);
  page(lang,'history/',history.title,history.description);
  page(lang,'guides/',copy.label+' | Codex Radar',copy.intro);
  entries.forEach((slug,i) => {
    const [title,summary] = copy.articles[i];
    page(lang,'guides/'+slug+'/',title+' | Codex Radar',summary);
  });
}
mkdirSync('dist/data',{recursive:true});
for (const file of ['orbit.svg','ripple.svg','sky.svg','push-sw.js','site.webmanifest','data/current.json','data/history.json']) {
  copyFileSync('public/'+file,'dist/'+file);
}
