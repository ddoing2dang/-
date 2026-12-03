@echo off
setlocal
set "MATTO_REPAIR_FILE=%~f0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop';try{$s=[IO.File]::ReadAllText($env:MATTO_REPAIR_FILE);$part=$s.Substring($s.LastIndexOf('::POWERSHELL::')+14);& ([scriptblock]::Create($part));exit 0}catch{Write-Host $_.Exception.Message;exit 1}"
set "repairResult=%errorlevel%"
pause
exit /b %repairResult%
::POWERSHELL::
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$folder=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('66eI65iQIOuPhOyasOuvuA=='))
$cache=Join-Path ([Environment]::GetFolderPath('ApplicationData')) "$folder\web-updates"
$source=Join-Path (Split-Path -Parent $env:MATTO_REPAIR_FILE) 'web'
$revision='16b017bb7c9734b8e0a3766607140b34332332b1'
$version='7e98050cac2a751aa0cefcde3d6c596de2758352'
$manifest=ConvertFrom-Json '{"app.js":"6bc9670e7cfbf7160e3f361292ec3f8643aaf90490e7ccd4b53f020d6f1dbabf","board-data.js":"a15bde67542306821536e26ac52ec92c1cf5912010c57813b0606edd9f207760","codes.js":"83c7e5ac2308558fc781cc4f5b1553e4f202bf5e0633b98ade960bed4e8f7832","config.js":"7649d7b8e93572d4c93a9154232095d9865da5a3f7f6431e9088cf01732162c8","data.js":"89838a3b14ad9dff5b2c52cd8f581e077e9678bd03f324d79099d19620676981","deck-assist.js":"50c4ad2e7b45d2271e9360f5dee3cbc5ad258af45343f2a7a590ccee80c2d2bf","deck-pivots.js":"ad37ecfa071847730d666d7a4995a0be561b93b1b20ed9d523bc73ec5907dde8","desktop-tools.js":"59a4e0564648cb76a1591b40995ac07e75e22d36fdc2b8b1a4d339b421bf3255","engine.js":"b72850d03fd53910bc66dbb3437e79fbe776df15d76065a0d5e9b6fe30f288c0","index.html":"7e9934fdb70f1a2337c0dd6a88f4fc3b70f9d24d64048481d2963b76148c5863","items.js":"27d6e48c1513a2220e7c99e0b5c3460df0b82b07905a2245567c919fc6132c49","loading-font-license.txt":"44a7c6e4c5572392ae122d3b1d8c6ba6fd640a7797e675384585d947f2773e3c","manifest.webmanifest":"012ada47a50909c0b027c7fe1161fecded7df0ca645b9e4f563cbe502b6cd27d","matto-theme-collage.jpg":"9736ecd692c1d0596e773e746f4494c3ac39b3f813d69824aa4c6d2c2915c3ac","matto-theme-portrait.jpg":"422fc506f0bd56615b6c2f12179e0728e1d58c9f85bc3c4a0b479a6b9ca83ad9","matto-wallpaper.jpg":"4f04b1d0bb481efd30e2fb48f374040c48150f166cbcca456bc2b022d25339f7","matto.jpg":"a7dfc0baa2dc026bda1a7800344254adc9a8d03c542076ec6ebc0694e83680d3","original.jpg":"170f25491dc6f88f3a0a44662f5b9b06ab863bc10d6dffb219744ae249aca1f3","pc-level-tips.js":"81b143cf4bbb7168eb2ca8f4f15fea5f29c738ceedc6cbe5761ef282cf547357","pc-mini.css":"2be74b2e682764fab557262992da5e8ddec415b991c35c71f4d1c3bf85a72522","pc-mini.html":"0d473a1a974c07f3a8afceed5fac7732173b05ea6f1f27139e38de47079e822a","pc-mini.js":"49bea2afc5c3119246d087c6123386df9689b119d8cb3d247d275837a8a2cb19","portrait-cache.js":"5c1c134182bbfcb9ec5b6375c090355709224b361526f64b147fec109168f0dc","portraits.js":"effde60e87acea4f07315b34c088d15a6d4bcca39adf500435372e43038a7467","style.css":"7c057237dc2b8f912c56c4c734028ea74fa82d37064d30c7780318ddcb23b9dc","sw.js":"d04291bb47396b2402289ed3ea59983636548428c291b6a1a4b6da5c4b98a8b4","unlock-portraits.jpg":"7b4eeb4ddc3f725087b82b5ad6365411927d25646af04a1d4140d14d64e5110d","unlock-route-extra.jpg":"ed66b735da7d0165e69f6e0bd96bf85b31a8d1a7ec73ee301754f15753f8cc7d"}'
$work=Join-Path ([IO.Path]::GetTempPath()) ('matto-'+[guid]::NewGuid())
$stage=$null
$pointer=$null
try {
 if (!(Test-Path -LiteralPath $source -PathType Container)) {
  [void][IO.Directory]::CreateDirectory($work)
  $zip=Join-Path $work 'source.zip'
  [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing -Uri "https://codeload.github.com/ddoing2dang/-/zip/$revision" -OutFile $zip
  Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $work 'src')
  $dir=Get-ChildItem -LiteralPath (Join-Path $work 'src') -Directory | Select-Object -First 1
  $source=Join-Path $dir.FullName 'web'
 }
 [void][IO.Directory]::CreateDirectory($cache)
 $stage=Join-Path $cache ('pending-repair-'+[guid]::NewGuid())
 [void][IO.Directory]::CreateDirectory($stage)
 foreach ($entry in $manifest.PSObject.Properties) {
  $target=Join-Path $stage $entry.Name
  Copy-Item -LiteralPath (Join-Path $source $entry.Name) -Destination $target
  if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $entry.Value) { throw ('File verification failed: '+$entry.Name) }
 }
 [IO.File]::WriteAllText((Join-Path $stage '.complete'),'')
 $dest=Join-Path $cache $version
 if ([IO.Directory]::Exists($dest)) {
  # Retain any existing cache, including a partially damaged copy.
  $version=[guid]::NewGuid().ToString('N')+'00000000'
  $dest=Join-Path $cache $version
 }
 [IO.Directory]::Move($stage,$dest)
 $stage=$null
 $pointer=Join-Path $cache ('current-'+[guid]::NewGuid())
 [IO.File]::WriteAllText($pointer,$version,[Text.Encoding]::ASCII)
 $current=Join-Path $cache 'current'
 if ([IO.File]::Exists($current)) {
  [IO.File]::Replace($pointer,$current,(Join-Path $cache ('previous-'+[guid]::NewGuid())))
 } else { [IO.File]::Move($pointer,$current) }
 Write-Host 'PC build-up patch installed. Close both Matto windows and reopen Matto PC.'
} finally {
 foreach ($path in @($stage,$pointer,$work)) {
  if ($path -and (Test-Path -LiteralPath $path)) { Remove-Item -LiteralPath $path -Recurse -Force }
 }
}
