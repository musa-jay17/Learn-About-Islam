import{zipSync,strToU8}from'fflate';
export function safeBackupKey(key){if(typeof key!=='string'||!key||key.includes('\\')||key.includes(':')||key.split('/').some(v=>!v||v==='.'||v==='..'))throw Error('Unsafe backup file path.');return 'files/'+key}
export async function buildApplicationBackup(bundle,fetchFile,hash){
 const snapshot=bundle.snapshot;if(snapshot?.kind!=='lai-application-backup'||snapshot.version!==1||snapshot.authRecoveryIncluded!==false)throw Error('Unsupported backup format.');
 const objects=snapshot.storage||[];if(objects.length>250)throw Error('Too many files for a browser backup.');
 const entries={},files=[];let total=0;
 for(const object of objects){const path=safeBackupKey(object.name);if(entries[path])throw Error('Duplicate backup file.');const link=bundle.downloads.find(f=>f.key===object.name);if(!link)throw Error('A private file is missing from the backup.');const bytes=await fetchFile(link.url);total+=bytes.length;if(total>64*1024*1024)throw Error('Backup exceeds 64 MB.');if(bytes.length!==Number(object.metadata?.size))throw Error('A private file size did not match.');entries[path]=bytes;files.push({key:object.name,path,size:bytes.length,sha256:await hash(bytes)});}
 const json=strToU8(JSON.stringify(snapshot,null,2));entries['snapshot.json']=json;
 const schema=[];for(const m of bundle.migrations){if(!/^\d+_[a-z0-9_]+\.sql$/.test(m.name))throw Error('Invalid backup migration.');const path='migrations/'+m.name,bytes=strToU8(m.sql);entries[path]=bytes;schema.push({path,sha256:await hash(bytes)})}
 const manifest={kind:snapshot.kind,version:1,createdAt:snapshot.createdAt,project:snapshot.project,authRecoveryIncluded:false,snapshotSha256:await hash(json),files,schema};entries['manifest.json']=strToU8(JSON.stringify(manifest,null,2));
 entries['RECOVERY.txt']=strToU8('PRIVATE LAI APPLICATION BACKUP\nContains institute records, private configuration, schema migrations and private uploaded files.\nKeep this archive in a private backup folder. It is not password-encrypted.\nManaged Auth passwords, MFA secrets, sessions, provider credentials and unrelated legacy tables are excluded.\nThis archive alone cannot recover existing login credentials. A separate full managed-database recovery process is required.\nTest recovery only in an isolated destination; never overwrite production for a drill.\n');
 return{bytes:zipSync(entries,{level:0}),summary:{tables:Object.keys(snapshot.tables).length,rows:Object.values(snapshot.tables).reduce((n,r)=>n+r.length,0),files:files.length,fileBytes:total,migrations:schema.length}};
}
