import fs from 'fs';
import axios from 'axios';
import * as cheerio from 'cheerio';
import path from 'path';

const dataPath = path.resolve('src/assets/fighters.json');
const fighters = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

const stateToCountry = {
  "AL": "USA", "AK": "USA", "AZ": "USA", "AR": "USA", "CA": "USA", "CO": "USA", "CT": "USA", "DE": "USA", "FL": "USA", "GA": "USA",
  "HI": "USA", "ID": "USA", "IL": "USA", "IN": "USA", "IA": "USA", "KS": "USA", "KY": "USA", "LA": "USA", "ME": "USA", "MD": "USA",
  "MA": "USA", "MI": "USA", "MN": "USA", "MS": "USA", "MO": "USA", "MT": "USA", "NE": "USA", "NV": "USA", "NH": "USA", "NJ": "USA",
  "NM": "USA", "NY": "USA", "NC": "USA", "ND": "USA", "OH": "USA", "OK": "USA", "OR": "USA", "PA": "USA", "RI": "USA", "SC": "USA",
  "SD": "USA", "TN": "USA", "TX": "USA", "UT": "USA", "VT": "USA", "VA": "USA", "WA": "USA", "WV": "USA", "WI": "USA", "WY": "USA",
  "Florida": "USA", "California": "USA", "Texas": "USA", "New York": "USA", "Nevada": "USA", "Illinois": "USA", "Pennsylvania": "USA",
  "Ohio": "USA", "Georgia": "USA", "Michigan": "USA", "North Carolina": "USA", "New Jersey": "USA", "Virginia": "USA", "Washington": "USA",
  "Arizona": "USA", "Massachusetts": "USA", "Tennessee": "USA", "Indiana": "USA", "Missouri": "USA", "Maryland": "USA", "Wisconsin": "USA",
  "Colorado": "USA", "Minnesota": "USA", "South Carolina": "USA", "Alabama": "USA", "Louisiana": "USA", "Kentucky": "USA", "Oregon": "USA",
  "Oklahoma": "USA", "Connecticut": "USA", "Iowa": "USA", "Mississippi": "USA", "Arkansas": "USA", "Utah": "USA", "Kansas": "USA",
  "New Mexico": "USA", "Nebraska": "USA", "West Virginia": "USA", "Idaho": "USA", "Hawaii": "USA", "Maine": "USA",
  "New Hampshire": "USA", "Rhode Island": "USA", "Montana": "USA", "Delaware": "USA", "South Dakota": "USA", "Alaska": "USA",
  "North Dakota": "USA", "Vermont": "USA", "Wyoming": "USA", "United States": "USA"
};

async function scrapeFightsOutOf(url) {
  if (!url) return null;
  try {
    const { data } = await axios.get(url, { timeout: 10000 });
    const $ = cheerio.load(data);
    let fightsOutOf = null;
    
    $('.b-list__box-list-item').each((i, el) => {
      const text = $(el).text().trim();
      if (text.includes('Fights out of:')) {
        fightsOutOf = text.replace('Fights out of:', '').trim();
      }
    });
    
    return fightsOutOf;
  } catch (error) {
    return null;
  }
}

async function main() {
  const needsUpdate = fighters.filter(f => !f.country || f.country === 'N/A' || !f.fightsOutOf);
  console.log(`Found ${needsUpdate.length} fighters needing country data out of ${fighters.length}`);
  
  let processed = 0;
  let batchSize = 10; // Process 10 at a time to be relatively quick but kind to the server

  for (let i = 0; i < needsUpdate.length; i += batchSize) {
    const batch = needsUpdate.slice(i, i + batchSize);
    
    const promises = batch.map(async (fighter) => {
      if (!fighter.profileUrl) return;
      
      const fightsOutOf = await scrapeFightsOutOf(fighter.profileUrl);
      if (fightsOutOf) {
        fighter.fightsOutOf = fightsOutOf;
        let parts = fightsOutOf.split(',');
        let lastPart = parts[parts.length - 1].trim();
        if (stateToCountry[lastPart]) {
          fighter.country = stateToCountry[lastPart];
        } else {
          fighter.country = lastPart;
        }
      }
    });

    await Promise.all(promises);
    processed += batch.length;
    
    if (processed % 100 === 0) {
      console.log(`Progress: ${processed} / ${needsUpdate.length}`);
      // Save progress incrementally so we don't lose it if it stops
      fs.writeFileSync(dataPath, JSON.stringify(fighters, null, 2));
    }
    
    // Tiny delay between batches
    await new Promise(r => setTimeout(r, 200));
  }

  // Final save
  fs.writeFileSync(dataPath, JSON.stringify(fighters, null, 2));
  console.log('Finished updating countries!');
}

main().catch(err => console.error(err));