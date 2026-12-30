export function readProgramme(form){const value=form.get('program');return typeof value==='string'&&value.trim().length<=120?value.trim():''}
