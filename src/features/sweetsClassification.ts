export const sweetsClassifications=['和菓子','洋菓子','ケーキ','プリン','シュークリーム','ドーナツ','クレープ','アイス・ジェラート','かき氷','たい焼き・大判焼き','団子・大福','チョコレート','韓国スイーツ','台湾スイーツ','その他のスイーツ'] as const;
export function classifySweets(sub:string|null,tags:string[],specialties:string[]):string[]{
 const text=[sub,...tags,...specialties].join(' '),rules:[RegExp,string][]=[[/和菓子/,'和菓子'],[/洋菓子/,'洋菓子'],[/ケーキ|パティスリ/,'ケーキ'],[/プリン/,'プリン'],[/シュークリーム/,'シュークリーム'],[/ドーナツ/,'ドーナツ'],[/クレープ/,'クレープ'],[/アイス|ジェラート|ソフトクリーム/,'アイス・ジェラート'],[/かき氷|カキ氷/,'かき氷'],[/たい焼|鯛焼|大判焼|今川焼/,'たい焼き・大判焼き'],[/団子|大福/,'団子・大福'],[/チョコ/,'チョコレート'],[/韓国/,'韓国スイーツ'],[/台湾/,'台湾スイーツ']];const found=rules.filter(([pattern])=>pattern.test(text)).map(([,label])=>label);return found.length?found:['その他のスイーツ'];
}

