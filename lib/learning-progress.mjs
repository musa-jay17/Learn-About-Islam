/**
 * @template {{id:number,type:string}} T
 * @param {T[]} content
 * @param {{contentId:number,completed:boolean}[]} progress
 */
export function learningProgress(content,progress){
 const materials=content.filter(item=>!['announcement','assignment'].includes(item.type));
 const ids=new Set(materials.map(item=>item.id));
 const completed=new Set(progress.filter(item=>item.completed&&ids.has(item.contentId)).map(item=>item.contentId));
 return{materials,completed,total:materials.length,percentage:materials.length?Math.round(completed.size/materials.length*100):0};
}
