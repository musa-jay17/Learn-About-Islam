import fs from'node:fs/promises';import{restoreApplicationArchive}from'./application-backup-restore.mjs';
if(process.argv.length!==3)throw Error('Usage: node scripts/verify-application-backup.mjs /absolute/path/backup.zip');
const report=await restoreApplicationArchive(new Uint8Array(await fs.readFile(process.argv[2])));console.log(JSON.stringify(report,null,2));
