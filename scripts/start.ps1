param([switch]$NoBrowser,[switch]$Production)
$ErrorActionPreference='Stop'
$projectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$cacheRoot=Join-Path $projectRoot '.cache'
New-Item -ItemType Directory -Force -Path $cacheRoot | Out-Null
Set-Location -LiteralPath $projectRoot
$secretFile=Join-Path $projectRoot '.env.local'
if(Test-Path -LiteralPath $secretFile){foreach($line in Get-Content -LiteralPath $secretFile){if($line -match '^\s*((?:AI_|MAIL_|OTP_|DATABASE_|APP_|DEMO_|PAYMENT_|PAYOUT_|FINANCE_|SECURITY_)[A-Z0-9_]+)\s*=(.*)$'){$setting=$Matches[1];$value=$Matches[2].Trim().Trim('"').Trim("'");if($value){[Environment]::SetEnvironmentVariable($setting,$value,'Process')}}}}
foreach($port in @(3000,8090)) {
  if(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) { throw "Port $port is already in use. Run stop.cmd for this project or close the conflicting application, then retry." }
}
$jdkCandidates=@($env:JAVA_HOME)+@(Get-ChildItem 'C:\Program Files\Java' -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -ExpandProperty FullName)
$java=$null
foreach($candidate in $jdkCandidates){if($candidate -and (Test-Path (Join-Path $candidate 'bin\javac.exe'))){$java=Join-Path $candidate 'bin\java.exe';$env:JAVA_HOME=$candidate;break}}
if(!$java){throw 'Install JDK 21 or newer and set JAVA_HOME.'}
$npm=(Get-Command npm.cmd -ErrorAction Stop).Source
$node=(Get-Command node.exe -ErrorAction Stop).Source
$env:Path="$env:JAVA_HOME\bin;$env:Path"
$jar=Join-Path $projectRoot 'backend\target\cham-trang-api-0.1.0.jar'
$latestSource=Get-ChildItem (Join-Path $projectRoot 'backend\src') -File -Recurse | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
$needsBuild=!(Test-Path $jar)
if(!$needsBuild){$needsBuild=$latestSource.LastWriteTimeUtc -gt (Get-Item $jar).LastWriteTimeUtc}
if($needsBuild){
  $maven=Get-Command mvn.cmd -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1
  if(!$maven){$maven=Get-ChildItem 'C:\Program Files\JetBrains' -Filter mvn.cmd -Recurse -ErrorAction SilentlyContinue | Where-Object {$_.FullName -like '*\maven3\bin\mvn.cmd'} | Select-Object -ExpandProperty FullName -First 1}
  if(!$maven){throw 'Install Maven 3.9+ or IntelliJ IDEA with bundled Maven.'}
  Push-Location (Join-Path $projectRoot 'backend')
  try { & $maven "-Dmaven.repo.local=$cacheRoot\m2" -s '..\.mvn\settings.xml' -q '-DskipTests' package; if($LASTEXITCODE -ne 0){throw 'Backend build failed.'} } finally {Pop-Location}
}
if(!(Test-Path (Join-Path $projectRoot 'frontend\node_modules\next'))){Push-Location (Join-Path $projectRoot 'frontend');try {& $npm ci;if($LASTEXITCODE -ne 0){throw 'npm ci failed.'}}finally{Pop-Location}}
if($Production){
 $buildId=Join-Path $projectRoot 'frontend\.next\BUILD_ID'
 $webInputs=@(Get-ChildItem (Join-Path $projectRoot 'frontend\src') -File -Recurse)+@(Get-Item (Join-Path $projectRoot 'frontend\package-lock.json'),(Join-Path $projectRoot 'frontend\next.config.ts'))
 $newestWeb=$webInputs | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
 if(!(Test-Path $buildId) -or $newestWeb.LastWriteTimeUtc -gt (Get-Item $buildId).LastWriteTimeUtc){
  Push-Location (Join-Path $projectRoot 'frontend');try {& $npm run build;if($LASTEXITCODE -ne 0){throw 'Production frontend build failed.'}}finally{Pop-Location}
 }
}
$started=@()
try {
 if((!$env:MAIL_HOST -or $env:MAIL_HOST -eq '127.0.0.1') -and !(Get-NetTCPConnection -State Listen -LocalPort 1025 -ErrorAction SilentlyContinue)){
  $mailScript=Join-Path $projectRoot 'scripts\dev-mailbox.mjs'
  $mailbox=Start-Process -FilePath $node -ArgumentList @("`"$mailScript`"") -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $cacheRoot 'mailbox-stdout.log') -RedirectStandardError (Join-Path $cacheRoot 'mailbox-stderr.log')
  $started+=@{id=$mailbox.Id;started=$mailbox.StartTime.ToUniversalTime().ToString('O')}
  Write-Host 'Local development inbox: http://127.0.0.1:8025 (no real email delivery)'
 }
 $api=Start-Process -FilePath $java -ArgumentList @('-jar',"`"$jar`"",'--server.port=8090') -WorkingDirectory (Join-Path $projectRoot 'backend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $cacheRoot 'api-stdout.log') -RedirectStandardError (Join-Path $cacheRoot 'api-stderr.log')
 $started+=@{id=$api.Id;started=$api.StartTime.ToUniversalTime().ToString('O')}
 $cli=Join-Path $projectRoot 'frontend\node_modules\next\dist\bin\next'
 $nextCommand=if($Production){'start'}else{'dev'}
 $web=Start-Process -FilePath $node -ArgumentList @("`"$cli`"",$nextCommand,'--hostname','127.0.0.1','--port','3000') -WorkingDirectory (Join-Path $projectRoot 'frontend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $cacheRoot 'web-stdout.log') -RedirectStandardError (Join-Path $cacheRoot 'web-stderr.log')
 $started+=@{id=$web.Id;started=$web.StartTime.ToUniversalTime().ToString('O')}
 $started | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $cacheRoot 'processes.json')
 Write-Host 'Starting Wain Story. Logs: .cache\api-stdout.log and web-stdout.log'
 $deadline=(Get-Date).AddSeconds(100);$ready=$false
 do {
   try {$health=Invoke-RestMethod 'http://127.0.0.1:8090/actuator/health' -TimeoutSec 2;if($health.status -eq 'UP'){$ready=$true;break}}catch{}
   if($api.HasExited -or $web.HasExited){throw 'A server exited. Read the .cache logs.'}
   Start-Sleep -Milliseconds 500
 }while((Get-Date) -lt $deadline)
 if(!$ready){throw 'Backend startup timed out. Read .cache\api-stderr.log.'}
 Write-Host 'Ready: http://localhost:3000'
 Write-Host 'Demo: reader@chamtrang.local / ChamTrang!2026'
 if(!$NoBrowser){Start-Process 'http://localhost:3000'}
} catch {
 foreach($record in $started){$p=Get-Process -Id $record.id -ErrorAction SilentlyContinue;if($p -and $p.StartTime.ToUniversalTime().ToString('O') -eq $record.started){Stop-Process -Id $p.Id -ErrorAction SilentlyContinue}}
 throw
}
