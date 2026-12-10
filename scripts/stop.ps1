$ErrorActionPreference='Stop'
$projectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$recordPath=Join-Path $projectRoot '.cache\processes.json'
if(!(Test-Path -LiteralPath $recordPath)){Write-Host 'No launcher process record. No processes were stopped.';exit 0}
$records=Get-Content -LiteralPath $recordPath -Raw | ConvertFrom-Json
foreach($record in $records){
 $process=Get-Process -Id $record.id -ErrorAction SilentlyContinue
 if(!$process){continue}
 $recordStart=if($record.started -is [datetime]){$record.started.ToUniversalTime()}else{[datetime]::Parse([string]$record.started).ToUniversalTime()}
 if([Math]::Abs(($process.StartTime.ToUniversalTime()-$recordStart).TotalSeconds) -gt 1){continue}
 $owned=Get-CimInstance Win32_Process -Filter "ProcessId=$($record.id)"
 if(!$owned.CommandLine -or !$owned.CommandLine.Contains($projectRoot)){Write-Warning "Skipped process $($record.id): ownership could not be verified.";continue}
 $tree=Get-CimInstance Win32_Process
 $ids=[Collections.Generic.List[int]]::new();$ids.Add([int]$record.id)
 for($i=0;$i -lt $ids.Count;$i++){foreach($child in $tree | Where-Object {$_.ParentProcessId -eq $ids[$i]}){$ids.Add([int]$child.ProcessId)}}
 $ids | Sort-Object -Descending | ForEach-Object {Stop-Process -Id $_ -ErrorAction SilentlyContinue}
 Write-Host "Stopped project process $($record.id)."
}
Remove-Item -LiteralPath $recordPath
