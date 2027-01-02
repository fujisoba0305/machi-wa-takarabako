/** One URL only. Research annotations belong in researchNotes, never in URL fields. */
export function catalogEvidenceUrl(value:unknown):string|null{
 if(value===null||value===undefined||value==='')return null;
 if(typeof value!=='string'||value.length>2048)throw Error('有効なhttp・https URLが必要です');
 const text=value.trim();
 if(/[\s\u0000-\u0020\u007f\\]/u.test(text)||!/^https?:\/\//i.test(text))throw Error('URLと調査メモは別々に入力してください');
 let decoded=text;try{decoded=decodeURIComponent(text);}catch{throw Error('URLの文字コードを確認してください');}
 if(/(?:;|；)\s*(?:rewritten\s+summary\s+of|調査メモ|確認メモ)|(?:^|[\s;；])(?:rewritten\s+summary\s+of)/i.test(decoded))throw Error('URLに調査メモを含められません');
 const url=new URL(text);if(!url.hostname||url.username||url.password||url.href.length>2048)throw Error('URLを確認してください');return url.href;
}
export function validCatalogEvidenceUrl(value:unknown):boolean{try{return catalogEvidenceUrl(value)!==null;}catch{return false;}}
