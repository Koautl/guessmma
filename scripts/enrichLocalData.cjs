const fs = require('fs');
const { getGender } = require('gender-detection-from-name');

const dataPath = 'src/assets/fighters.json';
const genderOverrides = JSON.parse(fs.readFileSync('data/genderOverrides.json', 'utf8'));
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
  "Nevada": "USA", "New Mexico": "USA", "Nebraska": "USA", "West Virginia": "USA", "Idaho": "USA", "Hawaii": "USA", "Maine": "USA",
  "New Hampshire": "USA", "Rhode Island": "USA", "Montana": "USA", "Delaware": "USA", "South Dakota": "USA", "Alaska": "USA",
  "North Dakota": "USA", "Vermont": "USA", "Wyoming": "USA", "United States": "USA"
};

for (const f of fighters) {
  // 1. Gender detection
  let weightNum = parseInt(f.weight.replace(/[^0-9]/g, ''));
  if (weightNum === 115) {
    f.gender = 'Female';
  } else if (weightNum >= 155) {
    f.gender = 'Male';
  } else {
    const guess = getGender(f.firstName, 'en');
    f.gender = guess === 'female' ? 'Female' : 'Male'; 
  }
  
  // Names alone are unreliable, so checked corrections always win.
  const fullName = `${f.firstName} ${f.lastName}`;
  if (genderOverrides.Female.includes(fullName)) f.gender = 'Female';
  if (genderOverrides.Male.includes(fullName)) f.gender = 'Male';

  // 2. Fix Country from fightsOutOf
  if (f.fightsOutOf) {
    let parts = f.fightsOutOf.split(',');
    let lastPart = parts[parts.length - 1].trim();
    if (stateToCountry[lastPart]) {
      f.country = stateToCountry[lastPart];
    } else {
      f.country = lastPart;
    }
  } else if (!f.country) { // Keep countries added by the other scripts
    f.country = 'N/A'; // Better than Unknown
  }
}

fs.writeFileSync(dataPath, JSON.stringify(fighters, null, 2));
console.log('Enriched fighters.json with gender and fixed country.');
