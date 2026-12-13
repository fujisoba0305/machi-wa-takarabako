import {describe,it,expect} from 'vitest';
import {normalizeRelatedUrl,safeRelatedUrl} from './relatedUrl';
describe('optional related URL',()=>{
 it.each(['',null,undefined,'  '])('keeps empty optional input empty: %s',v=>expect(normalizeRelatedUrl(v)).toBeNull());
 it.each(['https://example.com/menu?q=1#lunch','http://example.com/','https://例え.jp/紹介',' HTTPS://EXAMPLE.COM '])('accepts a valid absolute link %s',v=>expect(new URL(normalizeRelatedUrl(v)!).protocol).toMatch(/^https?:$/));
 it.each(['javascript:alert(1)','data:text/html,test','file:///a','//example.com','https://name:pass@example.com','https://example.com/\nattack','https://example.com\\@evil.invalid','https://','https://example.com/'+ 'x'.repeat(2048),{},42])('rejects unsafe or malformed input %s',v=>{expect(()=>normalizeRelatedUrl(v)).toThrow();expect(safeRelatedUrl(v)).toBeNull();});
});
