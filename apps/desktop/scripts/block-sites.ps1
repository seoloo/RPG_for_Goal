#Requires -RunAsAdministrator
<#
  사이트 차단 (docs/GAME_DESIGN.md "리셋", "차단 사이트")
  Hourforge(예전 RPG for Goal) 감시 앱이 꺼져 있어도 성인 사이트와 X(트위터)가 열리지 않게 Windows 자체에 차단을 넣는다.

  1. 모든 실제 네트워크 어댑터(유선·Wi-Fi)의 DNS를 Cloudflare 가족용(1.1.1.3)으로 고정한다.
     성인·악성 사이트 주소를 0.0.0.0으로 돌려줘서 어떤 브라우저·앱에서도 열리지 않는다.
  2. Chrome·Edge·Brave·Whale·Firefox가 자체 "보안 DNS"로 이 차단을 우회하지 못하게 같은 필터로 고정하고,
     Google·Bing 세이프서치를 강제한다. (브라우저에 "조직에서 관리" 표시가 뜬다)
  3. X(트위터)는 같은 브라우저들의 주소 차단 목록에 넣고, 다른 앱을 위해 hosts 파일에도 넣는다.

  여러 번 실행해도 결과는 같다. 되돌리는 스위치는 일부러 만들지 않았다. 감시 앱은 차단이 풀리면 경고한다.
  실행: 관리자 권한 PowerShell에서
    powershell -ExecutionPolicy Bypass -File apps\desktop\scripts\block-sites.ps1
#>

$ErrorActionPreference = 'Stop'

$dnsServers = @('1.1.1.3', '1.0.0.3', '2606:4700:4700::1113', '2606:4700:4700::1003')
$dohTemplate = 'https://family.cloudflare-dns.com/dns-query'
# Blocked outright. In the browser lists each entry also covers its subdomains.
$blockedDomains = @('x.com', 'twitter.com')
# hosts has no wildcards: the names the apps and sites actually use.
$blockedHosts = @(
  'x.com', 'www.x.com', 'mobile.x.com', 'api.x.com', 'pro.x.com',
  'twitter.com', 'www.twitter.com', 'mobile.twitter.com', 'api.twitter.com'
)

function Set-PolicyValue([string]$Path, [string]$Name, $Value, [string]$Type) {
  if (-not (Test-Path $Path)) { New-Item -Path $Path -Force | Out-Null }
  New-ItemProperty -Path $Path -Name $Name -Value $Value -PropertyType $Type -Force | Out-Null
}

# A list policy is a key whose values are named 1, 2, 3, ...; it is replaced whole.
function Set-PolicyList([string]$Path, [string[]]$Items) {
  if (Test-Path $Path) { Remove-Item -Path $Path -Recurse -Force }
  New-Item -Path $Path -Force | Out-Null
  for ($i = 0; $i -lt $Items.Count; $i++) {
    New-ItemProperty -Path $Path -Name ($i + 1).ToString() -Value $Items[$i] -PropertyType String -Force | Out-Null
  }
}

# 1. System DNS on every physical adapter, connected or not (Wi-Fi turned on later is covered too).
$adapters = @(Get-NetAdapter -Physical)
if ($adapters.Count -eq 0) { throw '실제 네트워크 어댑터를 찾지 못했습니다.' }
foreach ($adapter in $adapters) {
  Set-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -ServerAddresses $dnsServers
  Write-Host "DNS 고정: $($adapter.Name)"
}

# 2. Browser policies: secure DNS pinned to the same family filter, SafeSearch forced, X blocked.
$chromiumPolicyPaths = @(
  'HKLM:\SOFTWARE\Policies\Google\Chrome',
  'HKLM:\SOFTWARE\Policies\Microsoft\Edge',
  'HKLM:\SOFTWARE\Policies\BraveSoftware\Brave',
  'HKLM:\SOFTWARE\Policies\Naver\Whale'
)
foreach ($path in $chromiumPolicyPaths) {
  Set-PolicyValue $path 'DnsOverHttpsMode' 'secure' 'String'
  Set-PolicyValue $path 'DnsOverHttpsTemplates' $dohTemplate 'String'
  Set-PolicyValue $path 'ForceGoogleSafeSearch' 1 'DWord'
  Set-PolicyList "$path\URLBlocklist" $blockedDomains
}
Set-PolicyValue 'HKLM:\SOFTWARE\Policies\Microsoft\Edge' 'ForceBingSafeSearch' 2 'DWord'

$firefoxDoh = 'HKLM:\SOFTWARE\Policies\Mozilla\Firefox\DNSOverHTTPS'
Set-PolicyValue $firefoxDoh 'Enabled' 1 'DWord'
Set-PolicyValue $firefoxDoh 'ProviderURL' $dohTemplate 'String'
Set-PolicyValue $firefoxDoh 'Fallback' 0 'DWord'
Set-PolicyValue $firefoxDoh 'Locked' 1 'DWord'
$firefoxBlock = @($blockedDomains | ForEach-Object { "*://$_/*"; "*://*.$_/*" })
Set-PolicyList 'HKLM:\SOFTWARE\Policies\Mozilla\Firefox\WebsiteFilter\Block' $firefoxBlock
Write-Host '브라우저 정책 적용: Chrome, Edge, Brave, Whale, Firefox'

# 3. hosts, for apps that do not read the browser lists. Our block sits between the
#    markers and is rewritten on every run. (Browsers pinned to secure DNS skip hosts;
#    the lists above cover them.)
$hostsPath = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
$begin = '# >>> RPG for Goal blocked sites'
$end = '# <<< RPG for Goal blocked sites'
$kept = New-Object System.Collections.Generic.List[string]
$inBlock = $false
foreach ($line in [System.IO.File]::ReadAllLines($hostsPath)) {
  if ($line -eq $begin) { $inBlock = $true; continue }
  if ($line -eq $end) { $inBlock = $false; continue }
  if (-not $inBlock) { $kept.Add($line) }
}
$kept.Add($begin)
foreach ($name in $blockedHosts) { $kept.Add("0.0.0.0 $name") }
$kept.Add($end)
[System.IO.File]::WriteAllLines($hostsPath, $kept, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "hosts 차단: $($blockedHosts -join ', ')"
Clear-DnsClientCache

# 4. Check: a family filter answers an adult domain with 0.0.0.0.
$answer = Resolve-DnsName -Name 'pornhub.com' -Type A -DnsOnly -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress } | Select-Object -First 1
if ($answer -and $answer.IPAddress -eq '0.0.0.0') {
  Write-Host '확인: 성인 사이트·X 차단이 켜졌습니다. 열려 있는 브라우저는 모두 닫았다가 다시 여세요.'
} else {
  Write-Warning '성인 사이트 차단 확인에 실패했습니다. VPN이나 다른 DNS 프로그램이 켜져 있는지 확인하세요.'
}
