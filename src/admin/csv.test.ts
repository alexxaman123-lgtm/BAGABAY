import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInitialProducts } from '../catalog/products';
import { BOM, csvToProducts, productsToCsv } from './csv';

test('artworks go out to a spreadsheet and come back as the same changes', () => {
  const products = createInitialProducts().slice(0, 2);
  products[0].title = 'Mahadev, "in Dhyana"';
  products[0].description = '=HYPERLINK("x")\nsecond line';
  const csv = BOM + productsToCsv(products);
  assert.ok(csv.includes("'=HYPERLINK"), 'formulas are defused for spreadsheet programs');
  const back = csvToProducts(csv);
  assert.ok(!('error' in back));
  if ('error' in back) return;
  assert.equal(back.products.length, 2);
  assert.equal(back.products[0].id, products[0].id);
  assert.equal(back.products[0].title, 'Mahadev, "in Dhyana"');
  assert.equal(back.products[0].description, '=HYPERLINK("x")\nsecond line');
  assert.deepEqual(Object.keys(back.products[0].variants as object).sort(), Object.keys(products[0].variants).sort());
  assert.ok(!('priceInr' in Object.values(back.products[0].variants as Record<string, object>)[0]), 'the computed price is not imported');
  assert.ok('error' in csvToProducts('just one line'));
});
