const fs = require('fs');
let content = fs.readFileSync('index.html', 'utf8');

// remove CityFlyer component
const startIdx = content.indexOf('// ------------ City Flyer Game ------------');
const endIdx = content.indexOf('// ------------ Snake Mines Game ------------');
if (startIdx !== -1 && endIdx !== -1) {
    content = content.slice(0, startIdx) + content.slice(endIdx);
}

// remove Hub card
content = content.replace(/<div onClick=\{\(\)=>setGame\('flyer'\)\}[\s\S]*?<\/div>\s*<div onClick=\{\(\)=>setGame\('snake'\)\}/, '<div onClick={()=>setGame(\'snake\')}');

// update grid cols
content = content.replace('className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full"', 'className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl mx-auto"');

// remove from App
content = content.replace(/\{activeGame === 'flyer' && <CityFlyer \/>\}\s*/, '');

fs.writeFileSync('index.html', content);
console.log('done');
