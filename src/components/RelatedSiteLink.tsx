import {safeRelatedUrl} from '../features/relatedUrl';
export function RelatedSiteLink({url,label='関連サイトを見る'}:{url?:string|null;label?:string}) {
 const href=safeRelatedUrl(url); if(!href)return null;
 return <p className="related-site-link"><a href={href} target="_blank" rel="noopener noreferrer">{label}</a><br/><small>外部サイト：{new URL(href).host}</small></p>;
}
