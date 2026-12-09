"""
Editor: várias imagens, vídeo do YouTube, sublistas, contagem de palavras e o que é gravado ao salvar.
"""

from base import *

with navegador() as b:
    reset()
    pg = abrir(b, 'u1', 'admin', 1200, 900)  # administrador logado
    errs = pg.errs
    B = APP
    bu = []  # avisos do próprio navegador (o de "sair sem salvar" ao recarregar)
    pg.on('dialog', lambda d: (bu.append(d.type), d.accept()))
    ls = lambda: pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('arcar:rascunho'))")  # rascunhos guardados
    val = lambda: pg.evaluate("[document.querySelector('#t').value, document.querySelector('#b').innerText.trim()]")  # [título, texto]
    H=lambda: pg.evaluate("htmlToMd(document.querySelector('#b'))")
    def novo():
        pg.goto(B+"#/"); pg.wait_for_timeout(200)
        if pg.locator('#sairdlg[open]').count(): pg.click('#sairsim'); pg.wait_for_timeout(300)
        pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('arcar:rascunho')).forEach(k=>localStorage.removeItem(k))")
        pg.goto(B+'#/novo'); pg.wait_for_selector('#b'); pg.wait_for_timeout(400); pg.click('#b')
    K=pg.keyboard
    HT=lambda: pg.evaluate("document.querySelector('#b').innerHTML").replace('<br>','')
    def img(url):
        pg.click('[data-a="image"]'); pg.wait_for_selector('#rte-img[open]'); pg.fill('#ri-url',url); pg.click('#ri-ok'); pg.wait_for_timeout(400)
    # ---- várias imagens ----
    novo(); K.type('Primeiro'); img('https://exemplo.com/a.jpg'); pg.click('#b p >> nth=-1'); K.type('Segundo'); img('https://exemplo.com/b.jpg'); pg.click('#b p >> nth=-1'); K.type('Fim')
    chk('I1 duas imagens pelo botão, sem bloqueio', pg.locator('#b figure.fig').count()==2 and H().count('![')==2, repr(H()))
    pg.evaluate("""async()=>{const mk=(c)=>new Promise(r=>{const cv=document.createElement('canvas');cv.width=40;cv.height=30;const x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,40,30);cv.toBlob(b=>r(new File([b],c+'.png',{type:'image/png'})))});
      const dt=new DataTransfer();dt.items.add(await mk('red'));dt.items.add(await mk('blue'));dt.items.add(await mk('green'));
      const b=document.querySelector('#b');b.focus();b.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}"""); pg.wait_for_timeout(1500)
    chk('I2 colar 3 arquivos insere as 3', pg.locator('#b figure.fig').count()==5, pg.locator('#b figure.fig').count())
    ordem=pg.evaluate("[...document.querySelectorAll('#b figure.fig img')].map(i=>i.getAttribute('src').slice(0,5))"); chk('I3 as coladas ficam juntas, em sequência', ''.join('b' if o=='blob:' else 'h' for o in ordem) in ('hhbbb','hbbbh','bbbhh'), ordem)
    for _ in range(3):
        pg.locator('#b figure.fig img[src^="blob:"]').first.click(); K.press('Delete'); pg.wait_for_timeout(250)
    pg.fill('#t','Com duas imagens'); pg.select_option('#catlista select', index=1); pg.click('.ed-topo button[type=submit]'); pg.wait_for_timeout(1500)
    corpo=json.loads(bodies[-1])['body'] if bodies else ''
    chk('I4 salva artigo com duas imagens', len(bodies)==1 and corpo.count('![')==2 and pg.locator('#f').count()==0, repr(corpo)[:200])
    # ---- vídeo ----
    novo(); K.type('Antes do vídeo'); pg.click('[data-a="video"]'); pg.wait_for_selector('#rte-video[open]'); pg.fill('#rv-url','https://exemplo.com/video'); K.press('Enter'); pg.wait_for_timeout(200)
    chk('V1 endereço que não é do YouTube é recusado', pg.locator('#rte-video[open]').count()==1 and 'YouTube' in pg.inner_text('#rv-err'))
    pg.fill('#rv-url','https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42'); K.press('Enter'); pg.wait_for_timeout(400); K.type('Depois do vídeo')
    chk('V2 vídeo entra depois do parágrafo e o cursor segue', H()=='Antes do vídeo\n\n{video} https://youtu.be/dQw4w9WgXcQ?t=42\n\nDepois do vídeo' and pg.locator('#b .rte-video').count()==1, (repr(H()),HT()[:300]))
    chk('V3 no editor é a capa, sem player', pg.locator('#b iframe').count()==0 and 'i.ytimg.com/vi/dQw4w9WgXcQ' in HT())
    pg.fill('#t','T'); pg.wait_for_timeout(1900); d=json.loads(pg.evaluate("localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('arcar:rascunho')))"))
    pg.reload(); pg.wait_for_selector('#b'); pg.wait_for_timeout(500); pg.click('#rascrest'); pg.wait_for_timeout(500)
    chk('V4 rascunho guarda e restaura o vídeo', '{video} https://youtu.be/dQw4w9WgXcQ?t=42' in d['body'] and pg.locator('#b .rte-video').count()==1 and pg.inner_text('#rteconta').startswith('6 palavras'), (d['body'],pg.inner_text('#rteconta')))
    pg.click('.video-rm'); pg.wait_for_timeout(300); chk('V5 botão × remove o vídeo', pg.locator('#b .rte-video').count()==0 and H()=='Antes do vídeo\n\nDepois do vídeo', repr(H()))
    K.press('Control+z'); pg.wait_for_timeout(300); chk('V6 Ctrl+Z traz o vídeo de volta', pg.locator('#b .rte-video').count()==1, HT()[:200])
    r=pg.evaluate("md('{video} https://youtu.be/dQw4w9WgXcQ')"); chk('V7 no artigo sai o player sem cookies', 'youtube-nocookie.com/embed/dQw4w9WgXcQ' in r and '<iframe' in r, r[:120])
    # ---- subitens ----
    novo(); K.type('- um'); K.press('Enter'); K.type('dois'); K.press('Tab'); K.press('Enter'); K.type('três'); K.press('Enter'); K.press('Shift+Tab'); K.type('quatro')
    chk('S1 Tab cria subitem e Shift+Tab volta', H()=='- um\n  - dois\n  - três\n- quatro', (repr(H()),HT()))
    novo(); K.type('- um'); K.press('Tab'); chk('S2 primeiro item não vira subitem', H()=='- um', (repr(H()),HT()))
    novo(); K.type('1. a'); K.press('Enter'); K.type('b'); K.press('Tab'); K.press('Enter'); K.type('c'); K.press('Tab'); K.press('Enter'); K.type('d'); K.press('Tab')
    chk('S3 até 3 níveis', H()=='1. a\n  1. b\n    1. c\n    2. d', (repr(H()),HT()))
    r=pg.evaluate("(()=>{const m='- um\\n  - dois\\n    1. x\\n    2. y\\n- três';const d=document.createElement('div');d.innerHTML=md(m);return [htmlToMd(d)===m, md(m)]})()"); chk('S4 ida e volta do formato', r[0], r[1])
    pg.evaluate("document.querySelector('#b').innerHTML=md('Uma lista com subitens:\\n\\n- Primeiro ponto\\n  - Detalhe do primeiro\\n  - Outro detalhe\\n- Segundo ponto\\n\\n1. Passo um\\n  1. Subpasso\\n2. Passo dois')")
    chk('sem erros de script', errs==[], errs)
fim()
