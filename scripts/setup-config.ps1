$ErrorActionPreference='Stop'
$projectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$configFile=Join-Path $projectRoot '.env.local'
if(Test-Path -LiteralPath $configFile){Write-Host '.env.local already exists. Existing settings were preserved.';exit 0}
$bytes=New-Object byte[] 32
$rng=[Security.Cryptography.RandomNumberGenerator]::Create()
try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
$secret=[Convert]::ToBase64String($bytes)
$text=@"
# Private local configuration. Never commit or send these values in chat.
AI_ENABLED=false
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=
AI_MODEL=
AI_EMBEDDING_MODEL=text-embedding-3-small

# Local SMTP sink by default. For real Gmail delivery use the settings in docs/INTEGRATIONS.md.
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
MAIL_AUTH=false
MAIL_TLS=false
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_FROM=no-reply@chamtrang.local
OTP_SECRET=$secret
"@
[IO.File]::WriteAllText($configFile,$text,[Text.UTF8Encoding]::new($false))
Write-Host 'Created private .env.local. No API key or Gmail password has been set.'
