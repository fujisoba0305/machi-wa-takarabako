import {getAccountClient} from './accountAuth';
export type SearchAuthorizationCode='AUTH_TIMEOUT'|'AUTH_UNAVAILABLE'|'CANCELLED';
export type SearchAuthorizationStage='session'|'verification'|'response';
export class SearchAuthorizationFailure extends Error{
 constructor(public readonly code:SearchAuthorizationCode,public readonly stage:SearchAuthorizationStage,public readonly status?:number){super(code==='CANCELLED'?'検索を中止しました。条件を保って再試行できます。':code==='AUTH_TIMEOUT'?'ログイン確認の通信に時間がかかっています。ログイン情報と条件を保ったまま、もう一度お試しください。':'ログイン確認の通信を完了できませんでした。ログイン情報と条件を保ったまま再試行してください。');this.name='SearchAuthorizationFailure';}
}
/** Fresh server verification on every call. One checked GET retry shares the original total 10s deadline. */
export async function authorizeStandardSearchAccess(signal?:AbortSignal):Promise<boolean>{
 if(signal?.aborted)throw new SearchAuthorizationFailure('CANCELLED','session');
 const controller=new AbortController();let timedOut=false,stage:SearchAuthorizationStage='session';
 const timer=setTimeout(()=>{timedOut=true;controller.abort();},10000),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
 const aborted=()=>new SearchAuthorizationFailure(timedOut?'AUTH_TIMEOUT':'CANCELLED',stage);
 function bounded<T>(task:Promise<T>):Promise<T>{return new Promise((resolve,reject)=>{let done=false;const finish=(value:T|undefined,error?:unknown)=>{if(done)return;done=true;controller.signal.removeEventListener('abort',cancel);error?reject(error):resolve(value as T);};const cancel=()=>finish(undefined,aborted());controller.signal.addEventListener('abort',cancel,{once:true});task.then(value=>controller.signal.aborted?cancel():finish(value),error=>finish(undefined,error));if(controller.signal.aborted)cancel();});}
 try{
  const {data,error}=await bounded(getAccountClient().auth.getSession());if(error||!data.session?.access_token||data.session.expires_at&&data.session.expires_at*1000<=Date.now())return false;
  for(let attempt=0;attempt<2;attempt++){
   stage='verification';let response:Response;
   try{response=await bounded(fetch('/api/walking-trial-access?mode=straight',{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store',signal:controller.signal}));}
   catch(error){if(controller.signal.aborted)throw aborted();if(attempt===0&&error instanceof TypeError)continue;throw error;}
   if(response.status===401||response.status===403)return false;
   if(!response.ok){if(attempt===0&&[502,503,504].includes(response.status))continue;throw new SearchAuthorizationFailure('AUTH_UNAVAILABLE',stage,response.status);}
   stage='response';const config=await bounded(response.json());return config?.allowed===true&&config.mode==='straight';
  }
  throw new SearchAuthorizationFailure('AUTH_UNAVAILABLE',stage);
 }catch(error){if(error instanceof SearchAuthorizationFailure)throw error;if(controller.signal.aborted)throw aborted();throw new SearchAuthorizationFailure('AUTH_UNAVAILABLE',stage);}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
