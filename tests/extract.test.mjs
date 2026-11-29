import test from 'node:test';
import assert from 'node:assert/strict';
import { siteFor, siteOfUrl, facebookTitle, detailHeading, largerPhoto } from '../extension/src/extract.js';

test('search-page thumbnails: eBay photos are asked for at 500 px, other hosts left alone', () => {
  assert.equal(largerPhoto('https://i.ebayimg.com/images/g/ghiJKlMnO5Qr-sTu/s-l140.webp'), 'https://i.ebayimg.com/images/g/ghiJKlMnO5Qr-sTu/s-l500.webp');
  assert.equal(largerPhoto('https://i.ebayimg.com/images/g/h0JKLmNoPQrs9U1~/s-l225.jpg'), 'https://i.ebayimg.com/images/g/h0JKLmNoPQrs9U1~/s-l500.jpg');
  const cl = 'https://images.craigslist.org/d/1001234567/10L2N_4PqrS9uVwxY_5a78DE_600x450.jpg';
  assert.equal(largerPhoto(cl), cl);
});

test('listing links: each marketplace, including Craigslist old and 2026 formats', () => {
  const id = (host, url) => (siteFor(host).item.exec(url) || [])[1] || null;
  assert.equal(id('www.ebay.com', 'https://www.ebay.com/itm/Graco-swing/104567890123?hash=x'), '104567890123');
  assert.equal(id('www.mercari.com', 'https://www.mercari.com/us/item/m12345678901/'), 'm12345678901');
  assert.equal(id('sfbay.craigslist.org', 'https://sfbay.craigslist.org/sfc/bab/d/san-francisco-bassinet/7801234567.html'), '7801234567');
  assert.equal(id('sfbay.craigslist.org', 'https://sfbay.craigslist.org/view/d/san-francisco-snoo-smart-sleeper/5JJ79cTiC2NGjXLGS4HYLv'), '5JJ79cTiC2NGjXLGS4HYLv');
  assert.equal(id('sfbay.craigslist.org', 'https://sfbay.craigslist.org/search/sss?query=d'), null);
  assert.equal(id('still-recalled.web.app', 'https://still-recalled.web.app/try/item/newborn-lounger.html'), 'newborn-lounger');
  assert.equal(id('still-recalled.web.app', 'https://still-recalled.web.app/'), null);
  assert.equal(id('www.facebook.com', 'https://www.facebook.com/marketplace/item/1056789012345678/?ref=search'), '1056789012345678');
  assert.equal(id('www.facebook.com', 'https://www.facebook.com/marketplace/springfield/search?query=baby'), null);
  assert.equal(siteFor('www.amazon.com'), null);
});

test('Facebook Marketplace: only Marketplace pages are read (0.17.0)', () => {
  assert.equal(siteOfUrl('https://www.facebook.com/marketplace/springfield/search?query=baby%20lounger').site, 'facebook');
  assert.equal(siteOfUrl('https://www.facebook.com/marketplace/item/1056789012345678/').site, 'facebook');
  assert.equal(siteOfUrl('https://www.facebook.com/marketplace').site, 'facebook');
  // The feed, messages, profiles and groups: nothing is read.
  for (const u of ['https://www.facebook.com/', 'https://www.facebook.com/messages/t/123', 'https://www.facebook.com/groups/123/', 'https://www.facebook.com/marketplaceinfo'])
    assert.equal(siteOfUrl(u), null, u);
  assert.equal(siteOfUrl('not a url'), null);
});

test('Facebook Marketplace card titles: no price, place or listing number', () => {
  const link = (aria, text, alt = '') => ({ getAttribute: n => n === 'aria-label' ? aria : null, innerText: text, textContent: text, querySelector: () => (alt ? { alt } : null) });
  assert.equal(facebookTitle(link('Baby lounger, $5, Springfield, IL, listing 1056789012345678', '$5\nBaby lounger\nSpringfield, IL')), 'Baby lounger');
  assert.equal(facebookTitle(link('Baby Loungers, Baby Bassinets for newborn, $60, Riverton, IL, listing 1078901234567890', '')), 'Baby Loungers, Baby Bassinets for newborn');
  assert.equal(facebookTitle(link('Crib bumper set, Free, Austin, TX, listing 123456789', '')), 'Crib bumper set');
  // Facebook marks a new listing "Just listed" in the link's name; that is not part of the seller's title.
  assert.equal(facebookTitle(link('Just listed, Infant lounger, $5, Houston, TX, listing 987654321', '')), 'Infant lounger');
  // A price cut shows two prices; with no name on the link, the lines are read.
  assert.equal(facebookTitle(link('', '$15$25\nRock n Play sleeper\nTampa, FL\n12 mi')), 'Rock n Play sleeper');
  assert.equal(facebookTitle(link('', '', 'Infant lounger in Fairview, IL')), 'Infant lounger');
});

test('Facebook item opened over a search: the badge goes beside the dialog heading, not the page heading', () => {
  const h = text => ({ textContent: text });
  const box = hs => ({ querySelector: () => hs[0] || null, querySelectorAll: () => hs });
  const pageH1 = h('Marketplace'), itemH1 = h('Baby rocker/sleeper');
  const doc = { querySelectorAll: sel => (sel === '[role=dialog]' ? [box([]), box([itemH1])] : []), querySelector: () => box([pageH1]), body: box([pageH1]) };
  assert.equal(detailHeading(doc, new URL('https://www.facebook.com/marketplace/item/1067890123456789/')), itemH1);
  // An item page of its own: the first heading that is not Facebook's own.
  const own = { querySelectorAll: () => [], querySelector: () => box([pageH1, itemH1]), body: box([]) };
  assert.equal(detailHeading(own, new URL('https://www.facebook.com/marketplace/item/1067890123456789/')), itemH1);
  assert.equal(detailHeading(doc, new URL('https://www.facebook.com/marketplace/chicago/search?query=x')), null);
});
