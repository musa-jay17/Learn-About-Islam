import fs from 'node:fs/promises';
const dir=new URL('../supabase/migrations/',import.meta.url),names=(await fs.readdir(dir)).filter(n=>/^\d+_.+\.sql$/.test(n)).sort();
const migrations=await Promise.all(names.map(async name=>({name,sql:await fs.readFile(new URL(name,dir),'utf8')})));
await fs.mkdir(new URL('../.generated/',import.meta.url),{recursive:true});
await fs.writeFile(new URL('../.generated/backup-schema.json',import.meta.url),JSON.stringify(migrations));
