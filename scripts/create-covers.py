from pathlib import Path
import html,textwrap
root=Path(__file__).resolve().parent.parent/'frontend/public/covers'
root.mkdir(parents=True,exist_ok=True)
books=[
('hai-dua-tre','HAI ĐỨA TRẺ','THẠCH LAM','#26394b','#d6b780','night'),
('gio-lanh-dau-mua','GIÓ LẠNH ĐẦU MÙA','THẠCH LAM','#d2b698','#493e42','leaves'),
('duoi-bong-hoang-lan','DƯỚI BÓNG HOÀNG LAN','THẠCH LAM','#577e72','#f3e2bd','leaves'),
('nha-me-le','NHÀ MẸ LÊ','THẠCH LAM','#a77866','#f5e8ca','house'),
('song-chet-mac-bay','SỐNG CHẾT MẶC BAY','PHẠM DUY TỐN','#486579','#e7d4a8','water'),
('thanh-pho-sau-trang-giay','THÀNH PHỐ SAU TRANG GIẤY','MINH AN','#69628a','#ece1bd','city')]
for slug,title,author,bg,ink,kind in books:
    if kind=='night':art=f'<circle cx="490" cy="570" r="65" fill="{ink}" opacity=".7"/><path d="M90 830Q350 760 630 850V1020H90Z" fill="#152537"/><path d="M0 940L720 1010M0 960L720 1030" stroke="{ink}" stroke-width="5"/><rect x="80" y="793" width="420" height="80" rx="10" fill="{ink}" opacity=".7"/>'+''.join(f'<rect x="{100+i*61}" y="810" width="38" height="29" rx="2" fill="{bg}"/>' for i in range(6))
    elif kind=='leaves':art=f'<path d="M170 1030Q360 820 430 540M350 870Q260 670 170 650M390 740Q540 650 590 550" fill="none" stroke="{ink}" stroke-width="6" opacity=".65"/>'+''.join(f'<ellipse cx="{x}" cy="{y}" rx="32" ry="75" transform="rotate({a} {x} {y})" fill="{ink}" opacity=".35"/>' for x,y,a in [(220,710,-40),(280,800,-35),(400,670,20),(440,580,25),(520,620,50),(330,940,45)])+f'<circle cx="500" cy="920" r="75" fill="none" stroke="{ink}" stroke-width="2" opacity=".3"/>'
    elif kind=='house':art=f'<circle cx="350" cy="675" r="150" fill="{ink}" opacity=".15"/><path d="M100 860L360 650L620 860" stroke="{ink}" stroke-width="7" fill="none"/><path d="M160 820V1020H560V820M320 1020V870H410V1020" stroke="{ink}" stroke-width="5" fill="none"/><rect x="200" y="850" width="65" height="85" fill="{ink}" opacity=".3"/><path d="M80 1040H640M120 1060H600" stroke="{ink}" stroke-width="2" opacity=".5"/>'
    elif kind=='water':art=f'<circle cx="360" cy="650" r="110" fill="{ink}" opacity=".25"/>'+''.join(f'<path d="M0 {760+i*46} Q180 {710+i*46} 360 {760+i*46} T720 {760+i*46}" fill="none" stroke="{ink}" stroke-width="{3+i}" opacity=".4"/>' for i in range(7))+f'<path d="M300 710L500 710L445 760L355 760Z" fill="{ink}" opacity=".7"/>'
    else:art=f'<circle cx="360" cy="700" r="145" fill="{ink}" opacity=".15"/><path d="M160 980V650L280 590V980M280 980V720L400 650V980M400 980V540L540 620V980" fill="none" stroke="{ink}" stroke-width="4"/>'+''.join(f'<rect x="{x}" y="{y}" width="20" height="35" fill="{ink}" opacity=".55"/>' for x,y in [(195,700),(235,700),(195,780),(235,780),(315,780),(355,780),(450,680),(490,720),(450,800),(490,860)])+f'<path d="M120 1010Q360 950 600 1010M120 1030Q360 970 600 1030" fill="none" stroke="{ink}" stroke-width="3"/>'
    lines=textwrap.wrap(title,width=17)
    title_svg=''.join(f'<text x="360" y="{245+i*78}" text-anchor="middle" font-family="Georgia,serif" font-size="{48 if len(lines)>2 else 54}" letter-spacing="2" fill="{ink}">{html.escape(line)}</text>' for i,line in enumerate(lines))
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280"><rect width="720" height="1280" fill="{bg}"/><rect x="25" y="25" width="670" height="1230" fill="none" stroke="{ink}" opacity=".35"/><path d="M42 25V1255" stroke="#000" opacity=".14" stroke-width="9"/><text x="360" y="112" text-anchor="middle" font-family="Arial,sans-serif" letter-spacing="7" font-size="20" fill="{ink}">CHẠM TRANG</text><path d="M290 145H430" stroke="{ink}" opacity=".5"/>{title_svg}<text x="360" y="{280+len(lines)*78}" text-anchor="middle" font-family="Arial,sans-serif" letter-spacing="4" font-size="22" fill="{ink}">{author}</text>{art}<text x="360" y="1180" text-anchor="middle" font-family="Arial,sans-serif" letter-spacing="5" font-size="16" fill="{ink}">{'TRUYỆN MẪU' if kind=='city' else 'VĂN HỌC VIỆT NAM'}</text></svg>'''
    (root/f'{slug}.svg').write_text(svg,encoding='utf-8')
print('Created six original 9:16 SVG covers')
