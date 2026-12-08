import {useEffect,useState} from 'react';
import {clientTreasureReleaseFlags,fetchTreasureRelease,treasureReleaseOff} from '../services/treasureRelease';

export function useTreasureRelease(active:boolean){
 const client=clientTreasureReleaseFlags(),requested=Object.values(client).some(Boolean);
 const [attempt,retry]=useState(0);
 const [state,setState]=useState(()=>({...treasureReleaseOff(),confirmed:false,loading:requested,failed:false}));
 useEffect(()=>{
  const c=new AbortController();
  if(!active||!requested)return()=>c.abort();
  // Keep the last confirmed display during refresh; it is not permission to save.
  setState(previous=>({...previous,loading:true,failed:false}));
  void fetchTreasureRelease(client,c.signal).then(flags=>{
   if(!c.signal.aborted)setState({...flags,confirmed:true,loading:false,failed:false});
  }).catch(()=>{
   if(!c.signal.aborted)setState(previous=>({...previous,loading:false,failed:true}));
  });
  return()=>c.abort();
 },[active,requested,attempt,client.categoryHierarchy,client.automaticPublication,client.publicMap]);
 const loading=active&&requested&&(state.loading||!state.confirmed&&!state.failed);
 const failed=active&&requested&&state.failed,allowed=active&&!loading&&!failed;
 return {
  categoryHierarchy:allowed&&state.categoryHierarchy,
  automaticPublication:allowed&&state.automaticPublication,
  publicMap:allowed&&state.publicMap,
  // Transport failure and a successful explicit OFF response are different states.
  categoryHierarchyForDisplay:state.confirmed?state.categoryHierarchy:client.categoryHierarchy,
  loading,failed,retry:()=>retry(value=>value+1),
 };
}
