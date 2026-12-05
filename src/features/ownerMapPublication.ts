export type OwnerPublicationState={status:'unchecked'|'public'|'withdrawn';revision:string;held:boolean;canPublish:boolean;canWithdraw:boolean;aiConsented:boolean};
export type OwnerPublicationOperation={action:'publish'|'withdraw';treasureId:number;operationId:string;expectedRevision:string;mapConsent:boolean;aiConsent:boolean};
export type OwnerPublicationConnection={status(uid:string,id:number,signal:AbortSignal):Promise<OwnerPublicationState>;change(uid:string,operation:OwnerPublicationOperation,signal:AbortSignal):Promise<OwnerPublicationState>};
export function parseOwnerPublicationState(value:unknown):OwnerPublicationState{
 const s=value as OwnerPublicationState;
 if(!s||!['unchecked','public','withdrawn'].includes(s.status)||typeof s.revision!=='string'||s.revision.length>100||!s.revision.length||['held','canPublish','canWithdraw','aiConsented'].some(k=>typeof (s as unknown as Record<string,unknown>)[k]!=='boolean')||s.held&&s.canPublish||s.status==='public'&&s.canPublish)throw Error('公開状態を確認できませんでした。');
 return {status:s.status,revision:s.revision,held:s.held,canPublish:s.canPublish,canWithdraw:s.canWithdraw,aiConsented:s.aiConsented};
}
