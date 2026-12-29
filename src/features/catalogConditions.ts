/** Optional search refinements never become mandatory publication fields. */
export function catalogBudgetCeiling(budget?:string):number|null|undefined{
 if(!budget||['おまかせ','気にしない','無制限','指定なし'].includes(budget))return null;
 const amounts=budget.replace(/,/g,'').match(/\d+/g)?.map(Number);
 return budget==='無料'?0:amounts?.[amounts.length-1];
}
export function catalogTimeUnrestricted(time?:string){return !time||['おまかせ','指定なし','気にしない'].includes(time);}
export function catalogHasRefinements(choices:{budget?:string;time?:string}){return catalogBudgetCeiling(choices.budget)!==null||!catalogTimeUnrestricted(choices.time);}
