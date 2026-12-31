# Serves the game on this computer only, with an agent in place of OpenRouter, so it can be played without a key.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/playtest.ps1 -Talk <folder> [-App <folder>] [-Port 47700]
# Each question appears in <folder> as 0001-gm.question.txt. Write the raw answer to 0001-gm.answer.txt beside it.
param([Parameter(Mandatory)][string]$Talk, [string]$App = (Join-Path $PSScriptRoot '..\app'), [int]$Port = 47700)

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($App)
$talkDir = [IO.Path]::GetFullPath($Talk)
[void][IO.Directory]::CreateDirectory($talkDir)
$utf8 = New-Object Text.UTF8Encoding($false)
$types = @{ '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.webmanifest' = 'application/manifest+json; charset=utf-8' }
$count = @([IO.Directory]::GetFiles($talkDir, '*.question.txt')).Count
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Output "Playtest of $root at http://localhost:$Port/"
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    try {
      $res.Headers.Add('Cache-Control', 'no-store')
      $bytes = [byte[]]@()
      $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      if ($path -eq '/playtest/ask' -and $ctx.Request.HttpMethod -eq 'POST') {
        $reader = New-Object IO.StreamReader($ctx.Request.InputStream, $utf8)
        $body = $reader.ReadToEnd() | ConvertFrom-Json
        $count += 1
        $role = [string]$body.response_format.json_schema.name -replace '[^a-z]', ''
        $id = '{0:d4}-{1}' -f $count, $role
        $schema = $body.response_format.json_schema.schema | ConvertTo-Json -Depth 40 -Compress
        $text = "SYSTEM`n$($body.messages[0].content)`n`nANSWER WITH JSON THAT FITS THIS SCHEMA`n$schema`n`nUSER`n$($body.messages[1].content)`n"
        [IO.File]::WriteAllText((Join-Path $talkDir "$id.question.txt"), $text, $utf8)
        $bytes = $utf8.GetBytes($id)
      } elseif ($path -eq '/playtest/answer') {
        $id = [string]$ctx.Request.QueryString['id']
        $file = Join-Path $talkDir "$id.answer.txt"
        if ($id -match '^\d{4}-[a-z]*$' -and [IO.File]::Exists($file)) { $bytes = [IO.File]::ReadAllBytes($file) } else { $res.StatusCode = 204 }
      } elseif ($path -eq '/playtest/shim.js') {
        $res.ContentType = $types['.js']
        $bytes = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'playtest-shim.js'))
      } else {
        $rel = $path.TrimStart('/')
        if ($rel -eq '' -or $rel.EndsWith('/')) { $rel += 'index.html' }
        $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
        $inside = $file.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)
        if ($inside -and [IO.File]::Exists($file)) {
          $type = $types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
          if ($type) { $res.ContentType = $type }
          $bytes = [IO.File]::ReadAllBytes($file)
          if ($rel -eq 'index.html') {
            $bytes = $utf8.GetBytes($utf8.GetString($bytes).Replace('<script type="module"', '<script src="/playtest/shim.js"></script><script type="module"'))
          }
        } else { $res.StatusCode = 404 }
      }
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } catch { try { $res.StatusCode = 500 } catch {} }
    try { $res.Close() } catch {}
  }
} finally { $listener.Stop() }
