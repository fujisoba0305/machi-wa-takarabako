import {useState} from 'react';
import {safeRelatedUrl} from '../features/relatedUrl';
/** Local cached operator images only; never remote image requests or user-submitted URLs. */
export function CatalogLinkPreview({tags}:{tags:Record<string,string|undefined>}){
 const [failed,setFailed]=useState<string|null>(null),image=tags['catalog:preview_image'],href=safeRelatedUrl(tags['catalog:detail_url']);
 if(!tags['catalog:id']||!href||!image||failed===image||!/^\/__sweets-app\/preview-images\/[a-f0-9]{64}\.(png|jpg)$/.test(image)||tags['catalog:preview_page']!==href||!Number.isFinite(Date.parse(tags['catalog:preview_expires']??''))||Date.parse(tags['catalog:preview_expires']!)<=Date.now())return null;
 return <a className="catalog-link-preview" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${tags.name??'店舗'}の詳しい情報を見る`}><img src={image} alt={`${tags.name??'店舗'}の確認済み代表画像`} loading="lazy" decoding="async" width="640" height="360" referrerPolicy="no-referrer" onError={()=>setFailed(image)}/><span><strong>{tags.name}</strong><small>{new URL(href).hostname} · お店の詳しい情報を見る</small>{tags['catalog:preview_attribution']&&<small>{tags['catalog:preview_attribution']}</small>}</span></a>;
}
