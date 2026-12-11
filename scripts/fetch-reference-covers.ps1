$ErrorActionPreference='Stop'
$projectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$assets=Join-Path $projectRoot 'frontend\public\covers\reference'
New-Item -ItemType Directory -Force -Path $assets | Out-Null
$items=@(
 @{slug='hai-dua-tre';page='https://nxbvanhoc.com.vn/hai-dua-tre';caption='Bìa ấn bản Hai đứa trẻ · NXB Văn Học'},
 @{slug='gio-lanh-dau-mua';page='https://nxbkimdong.com.vn/gio-lanh-dau-mua-26';caption='Bìa ấn bản Gió lạnh đầu mùa · NXB Kim Đồng'},
 @{slug='duoi-bong-hoang-lan';page='https://waka.vn/ebook/duoi-bong-hoang-lan-thach-lam-bnMDWW.html';caption='Ảnh bìa ấn bản Dưới bóng hoàng lan · Waka'},
 @{slug='nha-me-le';page='https://adcbook.net.vn/danh-tac-viet-nam-thach-lam-tuyen-tap';caption='Bìa tuyển tập Thạch Lam, có truyện Nhà mẹ Lê · ADCBook'},
 @{slug='song-chet-mac-bay';page='https://portal.vilib.vn/books/1245';caption='Ảnh bìa Sống chết mặc bay · thư viện ViLIB'}
)
foreach($item in $items){
 $html=(Invoke-WebRequest -Uri $item.page -TimeoutSec 15).Content
 $match=[regex]::Match($html,'<meta[^>]+property=["'']og:image["''][^>]+content=["'']([^"'']+)')
 if(!$match.Success){throw "No cover image metadata for $($item.slug)"}
 $url=[Net.WebUtility]::HtmlDecode($match.Groups[1].Value).Replace('http://','https://') -replace '/thumb/(medium|grande)/','/'
 Invoke-WebRequest -Uri $url -TimeoutSec 20 -OutFile (Join-Path $assets ($item.slug+'.jpg'))
 $item.image=$url;$item.local='/covers/reference/'+$item.slug+'.jpg'
 Write-Host "Saved reference cover: $($item.slug)"
}
$items | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $projectRoot 'data\cover-sources.json') -Encoding UTF8
