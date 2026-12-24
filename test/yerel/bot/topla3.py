import json,sys,math
fs=[json.load(open(f)) for f in sys.argv[1:]]; P=fs[0]['polS']
print('dağıtım',sum(f['n'] for f in fs))
for k,p in enumerate(P):
  for tur in (0,1,2):
    y=[r for f in fs for r in f['Y'][k] if tur==2 or r[8]==tur]; n=len(y)
    if not n: continue
    o=lambda j: sum(r[j] for r in y)/n
    se=lambda j: math.sqrt(sum((r[j]-o(j))**2 for r in y)/n/n)
    print(p.get('ad'),['seri','çift','hepsi'][tur],n,'| puan farkı %.1f ± %.1f'%(o(0),se(0)),'| yenen yan ceza eski %.1f yeni %.1f (fark %.1f ± %.1f)'%(o(2),o(3),o(1),se(1)),'| ceza sayısı/100 el eski %.0f yeni %.0f'%(100*o(4),100*o(5)))
