import fs from 'node:fs';
import sharp from 'sharp';
const sources=JSON.parse(fs.readFileSync('output/catalog-submitted/source-files.json','utf8'));
const inputs=JSON.parse(fs.readFileSync('output/catalog-submitted/inputs.json','utf8'));
async function pixels(file){return sharp(file).rotate().flatten({background:'#fff'}).resize(32,48,{fit:'fill'}).removeAlpha().raw().toBuffer();}
const samples=[];
for(let i=0;i<sources.length;i+=8){samples.push(...await Promise.all(sources.slice(i,i+8).map(async file=>({file,pixels:await pixels(file)}))));}
const results=[];
for(const input of inputs){const sample=await pixels(input.path);const ranked=samples.map(source=>{let distance=0;for(let i=0;i<sample.length;i++){const delta=(sample[i]-source.pixels[i])/255;distance+=delta*delta;}return{source:source.file,score:Math.sqrt(distance/sample.length)};}).sort((a,b)=>a.score-b.score).slice(0,3);results.push({...input,matches:ranked});console.log(`${input.number}: ${ranked.map(x=>x.source.replace('D:\\ALL JPG\\ALL JPG\\','')+' ['+x.score.toFixed(3)+']').join(' | ')}`);}
fs.writeFileSync('output/catalog-submitted/matches.json',JSON.stringify(results,null,2));
