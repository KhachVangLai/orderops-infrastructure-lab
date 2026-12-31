$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lab-config.ps1"
$ca = Join-Path $env:TEMP 'orderops-ca.crt'
scp -q -B "${vm}:/etc/orderops/ca.crt" $ca
if ($LASTEXITCODE) { throw 'CA transfer failed' }
curl.exe --ssl-revoke-best-effort --noproxy '*' --resolve "orderops.lab:443:$server" --cacert $ca -fsS https://orderops.lab/actuator/health
if ($LASTEXITCODE) { throw 'TLS probe failed' }
