import {getAccountClient} from './accountAuth';
import {parseOwnerPublicationState,type OwnerPublicationConnection} from '../features/ownerMapPublication';
export function ownerMapPublicationConnection(request:typeof fetch=fetch):OwnerPublicationConnection{
 async function read(uid:string,id:number,signal:AbortSignal,operation?:Parameters<OwnerPublicationConnection['change']>[1]){
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(uid))throw Error('Googleログインを確認してください。');
  async function token(){const {data,error}=await getAccountClient().auth.getSession();const s=data.session;if(error||!s||s.user.id!==uid||s.user.is_anonymous||s.expires_at&&s.expires_at*1000<=Date.now())throw Error('Googleログインを確認してください。');return s.access_token;}
  const bearer=await token();if(signal.aborted)throw Error('操作を中止しました。');
  const response=await request('/api/my-treasures?action=publication'+(operation?'':'&treasureId='+id),{method:operation?'POST':'GET',headers:{Authorization:'Bearer '+bearer,...(operation?{'Content-Type':'application/json'}:{})},body:operation?JSON.stringify(operation):undefined,signal,cache:'no-store'});
  const body=await response.json().catch(()=>null);await token();if(signal.aborted)throw Error('操作を中止しました。');
  if(!response.ok){const messages:Record<string,string>={OWNER_PUBLICATION_DISABLED:'公開操作は現在準備中です。',PUBLICATION_NOT_FOUND:'本人の投稿と確認できません。',PUBLICATION_CHANGED:'公開状態が変更されています。状態を再確認してください。',PUBLICATION_HELD:'確認待ちの投稿はここから公開できません。'};throw Error(messages[body?.code]??'操作結果を確認できませんでした。同じ操作を再試行するか、状態を再確認してください。');}
  return parseOwnerPublicationState(body);
 }
 return {status:(uid,id,signal)=>read(uid,id,signal),change:(uid,op,signal)=>read(uid,op.treasureId,signal,op)};
}
