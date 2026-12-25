# Video için yatay (16:9) ilk kare: aynı sahne, çerçevesiz, iki yana doğru devam ettirilmiş kahvehane
import cv2, numpy as np
from cerceve import im, S, tas_maske
import sahne as sh
def gc(x0,y0,x1,y1,ic,dis,it=6):
    """dikdörtgen parçadan nesne kes (ic: kesin nesne çokgeni, dis: olası sınır çokgeni)"""
    r=np.clip(im[y0:y1,x0:x1],0,255).astype(np.uint8); m=np.full(r.shape[:2],cv2.GC_BGD,np.uint8); t=np.zeros_like(m)
    cv2.fillPoly(t,[np.array(dis)-[x0,y0]],1); m[t==1]=cv2.GC_PR_FGD; t[:]=0; cv2.fillPoly(t,[np.array(ic)-[x0,y0]],1); m[t==1]=cv2.GC_FGD
    cv2.grabCut(r,m,None,np.zeros((1,65)),np.zeros((1,65)),it,cv2.GC_INIT_WITH_MASK); b=((m==1)|(m==3)).astype(np.float32); return r.astype(np.float32),cv2.GaussianBlur(b,(0,0),1.1)
LAMBA=gc(76,236,306,504,[(180,252),(205,252),(215,300),(240,335),(285,378),(238,392),(236,440),(215,455),(212,480),(188,495),(165,480),(160,455),(140,440),(138,392),(92,380),(140,330),(165,300)],[(172,238),(212,238),(224,300),(262,335),(300,372),(298,392),(250,404),(246,446),(224,462),(222,488),(188,502),(156,488),(150,462),(130,446),(128,404),(80,392),(80,372),(128,328),(158,298)])
_r=im[311:460,873:923]; RESIM=(np.hstack([_r,_r[:,::-1]]),None)          # sağ yarısında çay bardağı var: temiz yarı aynalandı
def genis(y0=-262,H=1892):
    W=int(round(H*16/9)); x0=int(round(627-W/2)); y,x=np.mgrid[0:H,0:W].astype(np.float32); x+=x0; y+=y0
    # tente
    ol=lambda q:(q+1200)/1415.0
    yf=np.maximum(y,-420); u=627+(x-627)/ol(yf); sol=u<75; t=(75-u)/108; k=np.floor(t); f=(t-k)*108; u=np.where(sol,np.where(k%2==0,75+f,183-f),u)
    sag=u>1191; t=(u-1191)/113; k=np.floor(t); f=(t-k)*113; u=np.where(sag,np.where(k%2==0,1191-f,1078+f),u)
    ys=np.where(y>=74,y,74+(74-y).clip(0,120)*0.18); o=(u>333)&(u<690)&(y<120); u=np.where(o,u+461,u); u=np.where((u>=690)&(u<748)&~o&(y<120),748,u)
    gec=np.zeros((S,S),np.float32); yy,xx=np.mgrid[0:S,0:S].astype(np.float32); ic=(xx>62)&(xx<1190)&(yy>60)&(yy<1186)
    for (cx,cy,r,sx,sy) in ((191,194,128,-1,-1),(1064,193,126,1,-1),(236,1017,164,-1,1),(1022,1021,160,1,1)): ic&=~(((xx-cx)*sx>0)&((yy-cy)*sy>0)&(np.hypot(xx-cx,yy-cy)>r))
    gec=ic.astype(np.float32)
    for _ in range(80):
        xs=627+(u-627)*ol(ys); g=cv2.remap(gec,xs.astype(np.float32),ys.astype(np.float32),cv2.INTER_NEAREST); kk=(g<0.5)&(ys<200)
        if not kk.any(): break
        ys=np.where(kk,ys+2,ys)
    tente=cv2.remap(im,(627+(u-627)*ol(ys)).astype(np.float32),ys.astype(np.float32),cv2.INTER_CUBIC)*np.clip(1-(60-y)/900,0.72,1)[...,None]
    # duvar: yeşil, hafif ışık; ahşap direkler; kırmızı sedir; koyu zemin
    dy=np.array([230,300,450,650]); dv=np.array([[2,34,20],[4,50,30],[9,70,42],[8,66,44]],np.float32)
    duv=np.stack([np.interp(y.ravel(),dy,dv[:,c]).reshape(y.shape) for c in range(3)],-1).astype(np.float32)
    kol=cv2.GaussianBlur(im[:,62:74].mean(1,keepdims=True),(1,13),0)[:,0]; iy=np.clip(y,0,1040).astype(int); alt=kol[iy]*np.interp(y,[1036,1052,1400],[1,0.42,0.12])[...,None].astype(np.float32)
    a=np.clip((y-648)/4,0,1)[...,None]; yan=duv*(1-a)+alt*a
    direk=im[:,58:92].mean(0); 
    for px in (58,-455,-968,1322,1835,2348):
        q=(x-px)/42; m=np.clip((1-np.abs(q))*21,0,1)*(y<655); c=np.stack([np.interp(((q+1)/2*33).clip(0,33).ravel(),np.arange(34),direk[:,c]).reshape(q.shape) for c in range(3)],-1); c=c*np.interp(y,[250,320,460,655],[0.5,0.8,1.05,0.9])[...,None]
        yan=yan*(1-m[...,None])+c.astype(np.float32)*m[...,None]
    def yapistir(par,al,cx,cy,ol_=1.0,ay=False):
        h,w=par.shape[:2]; h2,w2=int(h*ol_),int(w*ol_); p=cv2.resize(par,(w2,h2),interpolation=cv2.INTER_AREA if ol_<1 else cv2.INTER_CUBIC); A=cv2.resize(al,(w2,h2))
        if ay: p=p[:,::-1]; A=A[:,::-1]
        X=int(cx-x0-w2/2); Y=int(cy-y0-h2/2); a0,a1=max(0,X),min(W,X+w2)
        if a1<=a0: return
        s=(slice(Y,Y+h2),slice(a0,a1)); A=A[:,a0-X:a1-X,None]; yan[s]=yan[s]*(1-A)+p[:,a0-X:a1-X]*A
    rh,rw=RESIM[0].shape[:2]; ra=np.ones((rh,rw),np.float32); ra=cv2.GaussianBlur(cv2.copyMakeBorder(ra[3:-3,3:-3],3,3,3,3,cv2.BORDER_CONSTANT,value=0),(0,0),1.4)
    for cx,cy,o_,ay in ((-95,392,1.25,True),(-330,352,1.0,False),(-335,520,0.86,True),(-620,400,1.3,False),(-850,372,1.0,True),(1235,300,0.01,False),(1445,372,1.3,True),(1680,400,1.0,False),(1950,372,1.25,False),(2200,392,1.0,True)): yapistir(RESIM[0]*0.92,ra,cx,cy,o_,ay)
    lm=[(-205,1.0),(-735,1.0),(1560,1.0),(2075,1.0)]
    for cx,o_ in lm:
        isi=np.exp(-(((x-cx)/210)**2+((y-420)/170)**2))[...,None]*np.array([6,46,58],np.float32); yan+=isi*(y>240)[...,None]
    # dikiş: uzatma, resmin kenarındaki renge yumuşakça bağlanır (resim çerçevelerinin satırları atlanır)
    ys_=np.arange(250,1046); ko=cv2.GaussianBlur(im[:,1178:1190].mean(1,keepdims=True),(1,11),0)[:,0]; iyi=np.array([q for q in ys_ if not (252<=q<=432 or 468<=q<=592 or 600>q>590)])
    satir=(ys_-y0).astype(int); kx=int(1194-x0); fark=ko[ys_]-yan[satir,kx]; fark=np.stack([np.interp(ys_,iyi,fark[iyi-250,c]) for c in range(3)],-1); fark=cv2.GaussianBlur(fark[:,None].astype(np.float32),(1,15),0)[:,0]
    e=np.exp(-((x[0]-1190).clip(0)/90))*(x[0]>=1180); yan[satir]+=fark[:,None,:]*e[None,:,None]
    yan=cv2.GaussianBlur(yan,(0,0),2.2)
    for cx,o_ in lm: yapistir(LAMBA[0],LAMBA[1],cx,370,o_,cx>627)
    uz=np.where(x<627,40-x,x-1214).clip(0); yan=yan*np.clip(1-(uz-500).clip(0)/1500,0.55,1)[...,None]
    w2=np.clip((252-y)/3,0,1)[...,None]
    # tentenin dalgalı altı: aynalanan parçada altı koyu duvar; kendi duvarımız görünsün
    par=tente.max(-1); w3=np.clip((par-72)/30,0,1)*np.clip((262-y)/6,0,1); w3=np.where(y<196,1,w3); w3=cv2.GaussianBlur(w3.astype(np.float32),(0,0),0.8)[...,None]
    dolgu=tente*w3+yan*(1-w3)
    # çuha masa
    kenar=np.where(x<627,1046+(60-x).clip(0)*0.13+((60-x).clip(0)/1100)**2*120,1050+(x-1190).clip(0)*0.13+((x-1190).clip(0)/1100)**2*120); d=y-kenar
    kn=np.array([0,60,140,190,320,520]); kv=np.array([[8,110,20],[5,92,12],[3,74,6],[3,66,4],[2,52,3],[1,38,2]],np.float32)
    N=max(H,W); dk=sh.doku_uret(N)[:H,:W]; taban=np.stack([np.interp(d.ravel(),kn,kv[:,c]).reshape(d.shape) for c in range(3)],-1).astype(np.float32); cuha=taban*(1+dk/np.array([14,95,20],np.float32)*0.75)
    cuha+=np.exp(-((d-1.5)/2.6)**2)[...,None]*np.array([20,96,90],np.float32)*0.8; cm=np.clip(d/3,0,1)[...,None]; dolgu=dolgu*(1-cm)+cuha*cm
    gx=np.clip(x,0,S-1); gy=np.clip(y,0,S-1); asil=cv2.remap(im,gx,gy,cv2.INTER_NEAREST); ag=(cv2.remap(gec,gx,gy,cv2.INTER_NEAREST)*((x>=0)&(x<S)&(y>=0)&(y<S))).astype(np.float32)
    w=np.clip((cv2.GaussianBlur(cv2.erode(ag,np.ones((9,9),np.uint8)),(0,0),4.0)-0.05)/0.9,0,1)[...,None]; out=asil*w+dolgu*(1-w)
    for m in (sh.kasket(),tas_maske()):
        M=np.zeros((H,W,1),np.float32); Z=np.zeros_like(out); a,b=-y0,-x0; M[a:a+S,b:b+S]=m; Z[a:a+S,b:b+S]=im; out=Z*M+out*(1-M)
    vin=1-0.30*np.clip((((x-627)/(W/2))**2*0.8+((y-(y0+H/2))/(H/2))**2*0.35)-0.25,0,1); return np.clip(out*vin[...,None],0,255)
if __name__=='__main__':
    a=genis(); print(a.shape); cv2.imwrite('genis.png',cv2.resize(a.astype(np.uint8),(1920,1080),interpolation=cv2.INTER_AREA)); cv2.imwrite('/tmp/genis_k.jpg',cv2.resize(a.astype(np.uint8),(1280,720),interpolation=cv2.INTER_AREA),[1,92])
