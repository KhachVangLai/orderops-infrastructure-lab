$settings = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot '../orderops.local.json') | ConvertFrom-Json
$server = [string]$settings.server
$operator = [string]$settings.operator
if ($operator -cnotmatch '^[a-z_][a-z0-9_-]*$' -or
    $server -notmatch '^\d{1,3}(\.\d{1,3}){3}$' -or
    ![System.Net.IPAddress]::TryParse($server, [ref]$null)) {
    throw 'Expected a Linux operator name and IPv4 server address in orderops.local.json'
}
$vm = "$operator@$server"
