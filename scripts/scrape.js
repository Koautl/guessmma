import axios from 'axios';
import * as cheerio from 'cheerio';
import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://ufcstats.com/statistics/fighters';

async function scrapeAlphabet(char) {
  const url = `${BASE_URL}?char=${char}&page=all`;
  console.log(`Scraping ${url}...`);
  try {
    const { data } = await axios.get(url);
    const $ = cheerio.load(data);
    const fighters = [];

    $('.b-statistics__table-row').each((i, el) => {
      if (i === 0) return; // Skip header

      const cols = $(el).find('.b-statistics__table-col');
      const firstName = $(cols[0]).text().trim();
      const lastName = $(cols[1]).text().trim();
      const nickname = $(cols[2]).text().trim();
      const height = $(cols[3]).text().trim();
      const weight = $(cols[4]).text().trim();
      const reach = $(cols[5]).text().trim();
      const stance = $(cols[6]).text().trim();
      const wins = $(cols[7]).text().trim();
      const losses = $(cols[8]).text().trim();
      const draws = $(cols[9]).text().trim();
      
      const profileUrl = $(cols[0]).find('a').attr('href');

      if (firstName || lastName) {
        fighters.push({
          firstName,
          lastName,
          nickname,
          height,
          weight,
          reach,
          stance,
          record: `${wins}-${losses}-${draws}`,
          profileUrl
        });
      }
    });

    return fighters;
  } catch (error) {
    console.error(`Error scraping ${char}:`, error.message);
    return [];
  }
}

async function scrapeProfile(url) {
  if (!url) return {};
  try {
    const { data } = await axios.get(url);
    const $ = cheerio.load(data);
    const info = {};
    
    $('.b-list__box-list-item').each((i, el) => {
      const text = $(el).text().trim();
      if (text.includes('Fights out of:')) {
        info.fightsOutOf = text.replace('Fights out of:', '').trim();
      }
      if (text.includes('DOB:')) {
        info.dob = text.replace('DOB:', '').trim();
      }
    });
    
    return info;
  } catch (error) {
    return {};
  }
}

async function main() {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('');
  let allFighters = [];

  for (const char of alphabet) {
    const fighters = await scrapeAlphabet(char);
    allFighters = allFighters.concat(fighters);
    // Be nice to the server
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log(`Total fighters found: ${allFighters.length}`);
  
  const priorityNames = [
    "Islam Makhachev", "Ilia Topuria", "Alexander Volkanovski", "Alex Pereira", "Tom Aspinall",
    "Merab Dvalishvili", "Sean Strickland", "Khamzat Chimaev", "Alexandre Pantoja", "Charles Oliveira",
    "Dricus Du Plessis", "Arman Tsarukyan", "Sean O'Malley", "Max Holloway", "Israel Adesanya",
    "Justin Gaethje", "Dustin Poirier", "Jon Jones", "Conor McGregor", "Amanda Nunes",
    "Valentina Shevchenko", "Zhang Weili", "Rose Namajunas", "Kamaru Usman", "Leon Edwards",
    "Colby Covington", "Gilbert Burns", "Shavkat Rakhmonov", "Ian Machado Garry", "Benoit Saint Denis",
    "Paddy Pimblett", "Bo Nickal", "Michael Chandler", "Robert Whittaker", "Jiří Procházka",
    "Jamahal Hill", "Magomed Ankalaev", "Jan Blachowicz", "Sergei Pavlovich", "Ciryl Gane",
    "Stipe Miocic", "Brandon Moreno", "Deiveson Figueiredo", "Kai Kara-France", "Cory Sandhagen",
    "Petr Yan", "Marlon Vera", "Aljamain Sterling", "Yair Rodriguez", "Brian Ortega"
  ];

  console.log(`Enriching priority fighters...`);
  for (let i = 0; i < allFighters.length; i++) {
    const fullName = `${allFighters[i].firstName} ${allFighters[i].lastName}`;
    if (priorityNames.includes(fullName) || i < 50) {
      const extra = await scrapeProfile(allFighters[i].profileUrl);
      allFighters[i] = { ...allFighters[i], ...extra, isPriority: priorityNames.includes(fullName) };
      if (i % 20 === 0) console.log(`Enriched ${fullName}...`);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  const relevantFighters = allFighters.filter(f => f.lastName !== '' && f.weight !== '--');
  console.log(`Saving ${relevantFighters.length} fighters to data/fighters.json...`);
  
  if (!fs.existsSync('data')) fs.mkdirSync('data');
  fs.writeFileSync('data/fighters.json', JSON.stringify(relevantFighters, null, 2));
}

main();
