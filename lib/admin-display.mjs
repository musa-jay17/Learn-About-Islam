export function scopeApplications(rows,archived=false){return rows.filter(r=>archived?r.isCurrent===false:r.isCurrent!==false)}
export function countApplications(rows){return {all:rows.length,new:rows.filter(r=>r.status==='new').length,approved:rows.filter(r=>r.status==='approved').length,rejected:rows.filter(r=>r.status==='rejected').length,amendment_requested:rows.filter(r=>r.status==='amendment_requested').length}}
export function canReadApplicationDocument(app,key){return typeof key==='string'&&(key===app.photoKey||key.startsWith('application-documents/'+app.submittedById+'/'))}
