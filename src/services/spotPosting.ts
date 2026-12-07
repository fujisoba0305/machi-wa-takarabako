import {getAccountClient} from './accountAuth';
import {parseSpotOptions} from '../features/spotPosting';
export async function spotPostingEnabled(signal:AbortSignal){const c=new AbortController(),abort=()=>c.abort(),timer=setTimeout(abort,10000);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();try{const r=await fetch('/api/treasure-post?action=spot-capabilities',{signal:c.signal,cache:'no-store'});if(!r.ok)throw Error('投稿先の設定を確認できません。');const data=await r.json();if(typeof data.enabled!=='boolean')throw Error('投稿先の設定を確認できません。');return data.enabled;}finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}}
export async function nearbyPostingSpots(uid:string,latitude:number,longitude:number,signal:AbortSignal){
 const session=async()=>{const {data,error}=await getAccountClient().auth.getSession();if(error||!data.session||data.session.user.id!==uid||data.session.user.is_anonymous)throw Error('Googleログインを確認してください。');return data.session;};
 const before=await session(),params=new URLSearchParams({action:'spot-options',latitude:String(latitude),longitude:String(longitude)});const r=await fetch('/api/treasure-post?'+params,{headers:{Authorization:'Bearer '+before.access_token},signal,cache:'no-store',redirect:'error'});await session();if(!r.ok)throw Error('近くの投稿先を確認できません。');return parseSpotOptions((await r.json()).items);
}
