import axios from 'axios';
import * as cheerio from 'cheerio';

async function test() {
  const { data } = await axios.get('https://en.wikipedia.org/wiki/List_of_current_UFC_fighters', {
    headers: {
      'User-Agent': 'GuessMMA/1.0'
    }
  });
  const $ = cheerio.load(data);
  
  const results = [];
  $('table.wikitable tbody tr').each((i, el) => {
    const tds = $(el).find('td');
    if (tds.length >= 3) {
      const nationalityNode = $(tds[0]).find('.flagicon a');
      const country = nationalityNode.attr('title');
      const name = $(tds[1]).text().trim();
      if (name && country) {
        results.push({ name, country });
      }
    }
  });
  console.log(results.slice(0, 20));
  console.log('Total found:', results.length);
}

test().catch(console.error);
