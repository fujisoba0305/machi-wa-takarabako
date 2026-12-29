import {bathFromTags} from '../features/bathing';
import {BathFacts} from './BathInfo';
import {catalogPrice,readableCatalogHours} from '../features/catalogPresentation';
import {CatalogRepresentativeMedia} from './CatalogRepresentativeMedia';
import {catalogUrl} from '../features/operatorCatalog';
import {RelatedSiteLink} from './RelatedSiteLink';
export function OperatorCatalogAttribution({spot}:{spot?:{tags?:Record<string,string|undefined>}|null}){
 const t=spot?.tags;if(!t?.['catalog:id'])return null;let source:string|null=null;try{source=catalogUrl(t['catalog:source_url']);}catch{/* Safe links only. */}
 const bath=bathFromTags(t);
 const fields=([['種類',t['catalog:genre']],[t['catalog:bath']?'おすすめ情報':'おすすめ商品',t['catalog:products']],['営業時間'+(bath&&!bath.hoursVerified?'（未確認）':''),t['catalog:hours']||(bath?'未確認':'')],['定休日'+(bath?(bath.closedDaysVerified?'（確認済み）':'（未確認・原本情報）'):''),t['catalog:closed_days']||(bath?'未確認':'')],['最寄り駅',t['catalog:station']]] as const).filter(([,value])=>!!value);
 return <section className="operator-catalog-source" aria-label="店舗情報"><p>運営収集スポット<br/>{t['catalog:address']}</p>{fields.length>0&&<dl className="operator-catalog-facts">{fields.map(([label,value])=><div key={label} className={label==='おすすめ商品'||label.startsWith('営業時間')?'catalog-fact-wide':undefined}><dt>{label}</dt><dd>{label==='おすすめ商品'?value!.split(/[・、]/).filter(Boolean).map((v,i)=><span className="catalog-product-token" key={i}>{v}</span>):label.startsWith('営業時間')?readableCatalogHours(value!):value}</dd></div>)}</dl>}{t['catalog:bath']&&<BathFacts tags={t}/>}
{!t['catalog:bath']&&t['catalog:entry_price']&&<p>単品購入例：{t['catalog:entry_item']} {catalogPrice(t['catalog:entry_price'])}円<br/><small>掲載時点の価格です。変更される場合があります。</small></p>}{!t['catalog:bath']&&t['catalog:budget_max']&&<p>店舗予算目安：{t['catalog:budget_min']?catalogPrice(t['catalog:budget_min'])+'〜':''}{catalogPrice(t['catalog:budget_max'])}円</p>}<CatalogRepresentativeMedia tags={t}/><RelatedSiteLink url={t['catalog:detail_url']||t['catalog:map_info_url']} label={t['catalog:detail_url']?'お店の詳しい情報を見る':'Googleマップで店舗の場所・情報を見る'}/><p><small>収集時点の情報です。最新の営業状況・価格は出発前にリンク先でご確認ください。</small></p><small>{t['catalog:attribution']}{source&&<> · <a href={source} target="_blank" rel="noopener noreferrer">座標の出典</a></>}</small></section>;
}
