#!/usr/bin/env node
// Outlier Medical Consult - backup decrypt and verify tool (Node 18+, no installs needed).
// Usage:   BACKUP_KEY=<base64 key> node tools/decrypt-backup.mjs <file.omcbk> [output.json]
// Run this only on a trusted, private computer. The output contains patient data: store it securely
// and delete it when your check is complete.
import { readFileSync, writeFileSync } from 'node:fs';
import { createDecipheriv } from 'node:crypto';

const [file, out] = process.argv.slice(2);
const keyB64 = process.env.BACKUP_KEY;
if (!file || !keyB64) {
  console.error('Usage: BACKUP_KEY=<base64 key> node tools/decrypt-backup.mjs <file.omcbk> [output.json]');
  process.exit(1);
}
const key = Buffer.from(keyB64, 'base64');
if (key.length !== 32) { console.error('BACKUP_KEY must decode to 32 bytes.'); process.exit(1); }

const bytes = readFileSync(file);
if (bytes.subarray(0, 6).toString('utf8') !== 'OMCBK1') { console.error('Not an Outlier Medical Consult backup (bad header).'); process.exit(1); }
const iv = bytes.subarray(6, 18);
const tag = bytes.subarray(bytes.length - 16);
const body = bytes.subarray(18, bytes.length - 16);

let plain;
try {
  const d = createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(tag);
  plain = Buffer.concat([d.update(body), d.final()]);
} catch {
  console.error('Decryption failed: wrong key or the file has been altered.');
  process.exit(2);
}

const backup = JSON.parse(plain.toString('utf8'));
if (backup.format !== 'omc-backup-v1') { console.error('Unknown backup format.'); process.exit(1); }
console.log(`Backup created: ${backup.created_at}`);
console.log('Records per table:');
for (const [table, n] of Object.entries(backup.counts)) console.log(`  ${table.padEnd(28)} ${n}`);
if (out) { writeFileSync(out, JSON.stringify(backup.tables, null, 2)); console.log(`Written to ${out} (contains patient data: handle with care).`); }
else console.log('Verified: decrypts and parses correctly. Add an output file name to export the records.');
