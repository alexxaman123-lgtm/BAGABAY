import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAQ_ITEMS,
  INFO_PAGE_LIST,
  INFO_PAGES,
  resolveInfoPageFromPath,
  STORE_LEGAL_ENTITY,
} from './legalPages';

test('resolveInfoPageFromPath maps all 7 canonical legal and company routes plus common aliases', () => {
  assert.equal(resolveInfoPageFromPath('/privacy-policy'), 'privacy-policy');
  assert.equal(resolveInfoPageFromPath('/privacy/'), 'privacy-policy');
  assert.equal(resolveInfoPageFromPath('/terms-and-conditions'), 'terms-and-conditions');
  assert.equal(resolveInfoPageFromPath('/terms'), 'terms-and-conditions');
  assert.equal(resolveInfoPageFromPath('/shipping-policy'), 'shipping-policy');
  assert.equal(resolveInfoPageFromPath('/refund-policy'), 'refund-policy');
  assert.equal(resolveInfoPageFromPath('/refund-and-cancellation-policy'), 'refund-policy');
  assert.equal(resolveInfoPageFromPath('/returns'), 'refund-policy');
  assert.equal(resolveInfoPageFromPath('/about-us'), 'about-us');
  assert.equal(resolveInfoPageFromPath('/faq'), 'faq');
  assert.equal(resolveInfoPageFromPath('/faqs'), 'faq');
  assert.equal(resolveInfoPageFromPath('/contact-us'), 'contact-us');
  assert.equal(resolveInfoPageFromPath('/contact'), 'contact-us');
  assert.equal(resolveInfoPageFromPath('/'), null);
  assert.equal(resolveInfoPageFromPath('/unknown-route'), null);
});

test('all 7 BagaBay policy and info pages ship complete, consistent compliance content', () => {
  assert.equal(INFO_PAGE_LIST.length, 7);

  for (const page of INFO_PAGE_LIST) {
    assert.equal(page.path, `/${page.slug}`);
    assert.ok(page.title.length >= 5, `Title missing on ${page.slug}`);
    assert.ok(page.subtitle.length >= 20, `Subtitle missing on ${page.slug}`);
    assert.ok(page.summaryPoints.length >= 3, `Summary points missing on ${page.slug}`);
    if (page.slug !== 'faq') {
      assert.ok(page.sections.length >= 1, `Sections missing on ${page.slug}`);
    }
  }

  // Mandatory e-commerce policy compliance checks
  const privacyText = JSON.stringify(INFO_PAGES['privacy-policy']);
  assert.match(privacyText, /DPDP Act/i);
  assert.match(privacyText, new RegExp(STORE_LEGAL_ENTITY.supportEmail.replace('.', '\\.')));

  const termsText = JSON.stringify(INFO_PAGES['terms-and-conditions']);
  assert.match(termsText, /intellectual property/i);
  assert.match(termsText, /laws of India/i);

  const shippingText = JSON.stringify(INFO_PAGES['shipping-policy']);
  assert.match(shippingText, /48 business hours/i);
  assert.match(shippingText, /included in every listed product price/i);
  assert.doesNotMatch(shippingText, /₹99/);

  const refundText = JSON.stringify(INFO_PAGES['refund-policy']);
  assert.match(refundText, /7 calendar days/i);
  assert.match(refundText, /5–7 business days/i);
  assert.match(refundText, /6 hours/i);
  assert.doesNotMatch(refundText, /Cash on Delivery \(COD\) Orders/i);

  assert.ok(FAQ_ITEMS.length >= 6);
});
