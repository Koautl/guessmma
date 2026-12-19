import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'fs';
import path from 'path';

async function main() {
  const { data } = await axios.get('https://en.wikipedia.org/wiki/List_of_current_UFC_fighters', {
    headers: {
      'User-Agent': 'GuessMMA/1.0'
    }
  });
  const $ = cheerio.load(data);
  
  const results = {};
  $('table.wikitable tbody tr').each((i, el) => {
    const tds = $(el).find('td');
    if (tds.length >= 4) {
      const nationalityNode = $(tds[0]).find('.flagicon a');
      const country = nationalityNode.attr('title');
      const nameNode = $(tds[1]).find('a'); // Name is usually a link
      let name = nameNode.text().trim();
      
      // If it's not a link, just get text, but clean it
      if (!name) name = $(tds[1]).text().trim().replace(/\[.*?\]/g, ''); 
      
      if (name && country && isNaN(parseInt(name))) {
        // Handle names that might have Wikipedia annotations like "John Doe (fighter)"
        name = name.split('(')[0].trim();
        results[name] = country;
      }
    }
  });
  
  console.log('Total Wiki fighters extracted:', Object.keys(results).length);
  
  const dataPath = path.resolve('src/assets/fighters.json');
  const fighters = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  let updatedCount = 0;
  
  for (let f of fighters) {
    const fullName = `${f.firstName} ${f.lastName}`;
    if (results[fullName] && (f.country === 'N/A' || !f.country)) {
      f.country = results[fullName];
      updatedCount++;
    }
  }
  
  fs.writeFileSync(dataPath, JSON.stringify(fighters, null, 2));
  console.log(`Updated ${updatedCount} fighters with country data from Wikipedia.`);
}

main().catch(console.error);
