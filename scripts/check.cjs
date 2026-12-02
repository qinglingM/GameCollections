'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {Moonpile:g}=require('../dist/games/moonpile/core.js');
for(const fps of [20,30,60,120]){
 const s=g.create(); for(let i=0;i<g.goal;i++){
 assert(g.drop(s));assert(!g.drop(s));
 while(s.phase==='fall')g.advance(s,1/fps);
 assert.equal(s.stack.length,i+1);
 }assert.equal(s.phase,'result');assert(s.won);assert(!g.drop(s));
 const fail=g.create();g.advance(fail,.89);g.drop(fail);
 for(let j=0;j<fps*3;j++)g.advance(fail,1/fps);
 assert.equal(fail.phase,'result');assert(!fail.won);assert.equal(fail.stack.length,0);
}
const root=path.resolve(__dirname,'../dist');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8'),sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
for(const match of index.matchAll(/<li data-slug="([\w-]+)"/g)){
 const dir='games/'+match[1]+'/';for(const asset of ['index.html','icon.png','thumb.webp'])assert(fs.existsSync(path.join(root,dir,asset)));
 assert(sitemap.includes(dir+'</loc>'));const page=fs.readFileSync(path.join(root,dir,'index.html'),'utf8');
 for(const token of ['rel="canonical"','application/ld+json','<main','<h1','data-result='])assert(page.includes(token),token);
}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(v=>v.isDirectory()?walk(path.join(dir,v.name)):[path.join(dir,v.name)]);}
for(const file of walk(root).filter(f=>f.endsWith('.html'))){
 const html=fs.readFileSync(file,'utf8');
 for(const [,raw] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 if(/^(https?:|#|data:)/.test(raw))continue;
 assert(fs.existsSync(path.resolve(path.dirname(file),raw)),file+' -> '+raw);
 }}
console.log('PASS · game rules at 4 frame rates, win/loss, repeat-input guard, catalog, metadata and local links');
