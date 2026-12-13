import {getAccountClient} from './accountAuth';
import {normalizeRelatedUrl} from '../features/relatedUrl';
export type RelatedLinkState={url:string|null;revision:string};
export type RelatedLinkOperation={treasureId:number;url:string|null;expectedRevision:string;operationId:string};
export async function ownerRelatedLink(uid:string,id:number,signal:AbortSignal,operation?:RelatedLinkOperation):Promise<RelatedLinkState>{
 async function token(){const {data,error}=await getAccountClient().auth.getSession();const s=data.session;if(error||!s||s.user.id!==uid||s.user.is_anonymous||s.expires_at&&s.expires_at*1000<=Date.now())throw Error('Googleログインを確認してください。');return s.access_token;}
 const bearer=await token();const controller=new AbortController(),abort=()=>controller.abort();signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();const timer=setTimeout(abort,15000);
 try{const r=await fetch('/api/my-treasures?action=related-url'+(operation?'':'&treasureId='+id),{method:operation?'POST':'GET',headers:{Authorization:'Bearer '+bearer,...(operation?{'Content-Type':'application/json'}:{})},body:operation?JSON.stringify(operation):undefined,signal:controller.signal,cache:'no-store'});const body=await r.json();await token();if(controller.signal.aborted)throw Error();
 if(!r.ok)throw Error(body?.code==='LINK_CHANGED'?'別の操作でURLが変更されています。再読み込みしてください。':body?.code==='RELATED_URL_DISABLED'?'関連URLは現在準備中です。':'URLの保存結果を確認できません。同じ操作を再試行してください。');
 if(!body||typeof body.revision!=='string'||!/^\d+$/.test(body.revision)||!(body.url===null||typeof body.url==='string'))throw Error();return {url:normalizeRelatedUrl(body.url),revision:body.revision};
 }finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}
}
