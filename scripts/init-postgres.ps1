param([string]$PgBin='C:\Program Files\PostgreSQL\17\bin',[string]$HostName='127.0.0.1',[int]$Port=5432)
$ErrorActionPreference='Stop'
$projectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$psql=Join-Path $PgBin 'psql.exe'
if(!(Test-Path -LiteralPath $psql)){throw 'psql.exe was not found. Install PostgreSQL 17 or pass -PgBin with its bin directory.'}
Write-Host 'Creates a NEW mongthucac role/database. Existing databases are never deleted. Passwords are requested by psql.'
& $psql -X -h $HostName -p $Port -U postgres -d postgres -v ON_ERROR_STOP=1 -f (Join-Path $projectRoot 'database/00_create_database.psql')
if($LASTEXITCODE -ne 0){throw 'Database creation stopped. Inspect the message; do not delete an existing database.'}
& $psql -X -h $HostName -p $Port -U mongthucac -d mongthucac -v ON_ERROR_STOP=1 -f (Join-Path $projectRoot 'database/01_schema.sql')
if($LASTEXITCODE -ne 0){throw 'Schema creation failed and was rolled back. Correct the cause before retrying 01_schema.sql.'}
& $psql -X -h $HostName -p $Port -U mongthucac -d mongthucac -v ON_ERROR_STOP=1 -f (Join-Path $projectRoot 'database/02_verify.sql')
if($LASTEXITCODE -ne 0){throw 'Verification failed.'}
Write-Host 'Created and checked mongthucac. No application sample data was inserted.'
