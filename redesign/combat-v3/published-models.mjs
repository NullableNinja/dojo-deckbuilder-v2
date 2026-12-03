import fs from 'node:fs'; export const designs=JSON.parse(fs.readFileSync(new URL('./published-models.json',import.meta.url),'utf8')).models;
