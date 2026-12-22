from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
with sync_playwright() as p:
 b=p.chromium.launch(headless=True)
 t=b.new_page()
 errors=[];calls=[]
 def handler(r):
  u=urlparse(r.request.url);f=Path('NIS Open2026 Tennis') / u.path.lstrip('/')
  if 'supabase.co' in u.hostname:
   calls.append(r.request.url)
   assert r.request.method=='GET'
   if u.path.endswith('tournaments'):return r.fulfill(json=[dict(id=1,name='Test',registration_open=True)])
   if u.path.endswith('players'):return r.fulfill(json=[dict(id=1,display_name='Test player',category='boys')])
   assert 'is_published=eq.true' in u.query
   return r.fulfill(json=games)
  if f.is_file():return r.fulfill(path=f)
  r.abort()
 t.route('**/*',handler)
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_default_timeout(5000)
 for width in [1440,768,390,320]:
  t.set_viewport_size({'width':width,'height':880})
  t.goto('https://preview.invalid/index.html')
  t.add_style_tag(content='*{animation:none!important;scroll-behavior:auto!important}')
  t.evaluate("document.getElementById('draw').scrollIntoView()")
  t.wait_for_timeout(500)
  assert not calls and not errors,(errors,calls)
  assert t.evaluate('document.querySelector("#grid").scrollWidth<=document.querySelector("#grid").clientWidth')
  t.click('[data-cat=girls]')
  if width<980:t.click('[data-size="2"]')
  assert 'К. Ахметова' in t.locator('.draw-column:last-child').inner_text()
  assert t.locator('.public-match').count()==(7 if width>=980 else 3 if width>=660 else 1)
  print(width,'PASS')
 games=[]
 t.clock.install()
 t.goto('https://nis-open-2026.vercel.app/index.html')
 t.wait_for_selector('#grid p')
 games.extend([dict(category='boys',round_size=64,match_number=1,status='bye',player1_id=1,winner_id=1),dict(category='boys',round_size=64,match_number=2,status='live',player1_id=2,player2_id=3,player1_score=0,player2_score=1)])
 t.clock.fast_forward(31000)
 t.wait_for_selector('.public-match.live')
 assert 'Test player' in t.inner_text('#grid') and 'Участник' in t.inner_text('#grid')
 assert t.locator('.public-match').count()==32
 t.click('[data-size="2"]')
 assert t.locator('.public-match').count()==1
 assert not errors,errors
 print('PASS empty, polling, BYE, unpublished names, 64, final')
