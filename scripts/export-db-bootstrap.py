"""Export/review the empty PostgreSQL schema from canonical Flyway migrations.

Run --check to detect drift; --write deliberately regenerates the two snapshots.
No database connection is made and no user data is read.
"""
from pathlib import Path
import argparse,zlib,hashlib
args=argparse.ArgumentParser()
args.add_argument('--write',action='store_true')
args.add_argument('--check',action='store_true')
mode=args.parse_args()
root=Path(__file__).resolve().parents[1]
migrations=root/'backend/src/main/resources/db/migration'
db=root/'database'
out=['''-- WAIN STORY: empty-database bootstrap, structural contract v1 (V1..V17).
-- Generated from backend/src/main/resources/db/migration. Never run on an existing schema.
-- No application users, stories, chapters, orders, bank accounts or payments are seeded.
-- Only technical lock slots and Flyway bookkeeping rows are initialized.
-- PostgreSQL 17; UTF8; run as the database owner, not the postgres superuser.
BEGIN;
SET LOCAL TIME ZONE 'UTC';
DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public') THEN
   RAISE EXCEPTION 'public schema is not empty. Use Flyway migrations for an existing database; do not replay this bootstrap.';
 END IF;
END $guard$;
''']
rows=[];manifest=[]
files=sorted(migrations.glob('V*__*.sql'),key=lambda p:int(p.name.split('__')[0][1:]))
out[0]=out[0].replace('V1..V17','V1..V'+files[-1].name.split('__')[0][1:])
for rank,p in enumerate(files,1):
    source=p.read_text(encoding='utf-8-sig')
    version=p.name.split('__')[0][1:]
    desc=p.stem.split('__',1)[1].replace('_',' ')
    crc=0
    for line in source.splitlines(): crc=zlib.crc32(line.encode('utf-8'),crc)
    if crc>=2**31: crc-=2**32
    out.append(f'\n-- ===== {p.name} =====\n'+source+'\n')
    esc=lambda s:s.replace("'","''")
    rows.append(f"({rank},'{version}','{esc(desc)}','SQL','{esc(p.name)}',{crc},CURRENT_USER,0,TRUE)")
    manifest.append(f'{p.name}\t{crc}\t{hashlib.sha256(source.encode('utf-8')).hexdigest()}')
out.append('''
-- Flyway history mirrors the migrations executed above; checksums use Flyway's line-based CRC32.
CREATE TABLE public.flyway_schema_history (
 installed_rank INTEGER NOT NULL PRIMARY KEY,
 version VARCHAR(50), description VARCHAR(200) NOT NULL,
 type VARCHAR(20) NOT NULL, script VARCHAR(1000) NOT NULL,
 checksum INTEGER, installed_by VARCHAR(100) NOT NULL,
 installed_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 execution_time INTEGER NOT NULL, success BOOLEAN NOT NULL
);
CREATE INDEX flyway_schema_history_s_idx ON public.flyway_schema_history(success);
INSERT INTO public.flyway_schema_history
 (installed_rank,version,description,type,script,checksum,installed_by,execution_time,success) VALUES
'''+',\n'.join(rows)+';\nCOMMIT;\n')
outputs = {'01_schema.sql': ''.join(out)}
outputs['migration-manifest.tsv']='migration\tflyway_crc32\tsha256_normalized_utf8_lf\n'+'\n'.join(manifest)+'\n'

different=[]
for filename,expected in outputs.items():
    target=db/filename
    if mode.write:
        target.write_text(expected,encoding='utf-8')
    elif not target.exists() or target.read_text(encoding='utf-8')!=expected:
        different.append(filename)
if different:
    raise SystemExit('Generated database snapshot drift: '+', '.join(different)+'. Review migrations, then run --write.')
print('Database bootstrap snapshots '+('regenerated.' if mode.write else 'match canonical migrations.'))
