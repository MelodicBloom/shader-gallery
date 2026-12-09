from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':1280,'height':1000},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(url); page.wait_for_function('!!window.opticalQA')
    version=b.version
    report=page.evaluate('window.opticalQA.test()');report['browser']=version
    Path('five-frame-receipt.json').write_text(json.dumps(report,indent=2)+'\n')
    page.locator('#yaw').evaluate("(e)=>{e.value=35;e.dispatchEvent(new Event('input',{bubbles:true}));}")
    for side in ['a','b']:
        png=page.locator('#'+side).evaluate("(e)=>e.toDataURL('image/png')")
        import base64
        Path(f'fallback-{side}.png').write_bytes(base64.b64decode(png.split(',')[1]))
    page.screenshot(path='desktop-35deg.png',full_page=True)
    assert page.locator('#out').inner_text()=='35°'
    page.get_by_role('button',name='Reset angle').click()
    assert page.locator('#out').inner_text()=='0°'
    page.evaluate('window.opticalQA.lose()')
    page.wait_for_function("document.querySelector('#status').textContent.includes('context was lost')")
    assert page.locator('#fallback').is_visible() and page.locator('#reset').is_disabled()
    assert page.locator('#fallback img').evaluate_all('(imgs)=>imgs.every(im=>im.complete && im.naturalWidth===640)')
    mob=b.new_page(viewport={'width':390,'height':844},device_scale_factor=1,reduced_motion='reduce',is_mobile=True,has_touch=True)
    mob.goto(url);mob.wait_for_function('!!window.opticalQA')
    mob.get_by_role('button',name='Surface anchored').click()
    assert mob.locator('#b').is_visible() and not mob.locator('#a').is_visible()
    assert mob.evaluate('document.documentElement.scrollWidth===window.innerWidth')
    mob.screenshot(path='mobile-390.png',full_page=True)
    soft=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--disable-webgl','--disable-dev-shm-usage'])
    fallback=soft.new_page(viewport={'width':390,'height':844})
    fallback.goto(url);fallback.wait_for_function("document.querySelector('#status').textContent.includes('WebGL2 is unavailable')")
    assert fallback.locator('#fallback img').evaluate_all('(imgs)=>imgs.every(im=>im.complete && im.naturalWidth===640)')
    fallback.screenshot(path='no-webgl-fallback.png',full_page=True)
    soft.close()
    assert not errors,errors
    print(json.dumps(report['summary']['gates'],indent=2));print(report['renderer'])
    assert all(report['summary']['gates'].values()), report['summary']
    all_frames=mob.evaluate('window.opticalQA.test(Array.from({length:121},(_,i)=>i))')
    Path('full-sweep-receipt.json').write_text(json.dumps(all_frames,indent=2)+'\n')
    print(json.dumps(all_frames['summary']['gates'],indent=2))
    assert all(all_frames['summary']['gates'].values()), all_frames['summary']
