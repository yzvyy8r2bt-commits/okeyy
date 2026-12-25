# Android ana ekran simgesi: çerçevesiz, kenarları devam ettirilmiş sahne (telefon daire de kesse kare de kesse Dayı ve 101 tam görünür)
import cv2, numpy as np
from cerceve import im, S, tas_maske
P=470                                                  # her yana eklenen pay
def doku_uret(N):                                      # gerçek çuha parçasının dokusu, tekrar etmeden büyütülür (rastgele evre)
    pr=im[1062:1126,112:232]; hp=pr-cv2.GaussianBlur(pr,(0,0),9); wy=np.hanning(hp.shape[0])[:,None,None]; wx=np.hanning(hp.shape[1])[None,:,None]
    big=np.zeros((N,N,3),np.float32); big[:hp.shape[0],:hp.shape[1]]=hp*wy*wx
    ev=np.exp(1j*np.random.default_rng(7).uniform(0,2*np.pi,(N,N//2+1))); o=np.stack([np.fft.irfft2(np.abs(np.fft.rfft2(big[...,c]))*ev,s=(N,N)) for c in range(3)],-1)
    return (o/o.std((0,1))*hp.std((0,1))).astype(np.float32)
def sahne():
    N=S+2*P; y,x=np.mgrid[0:N,0:N].astype(np.float32); x-=P; y-=P; src=im
    yy,xx=np.mgrid[0:S,0:S].astype(np.float32); ic=(xx>62)&(xx<1190)&(yy>60)&(yy<1186)
    for (cx,cy,r,sx,sy) in ((191,194,128,-1,-1),(1064,193,126,1,-1),(236,1017,164,-1,1),(1022,1021,160,1,1)):
        ic&=~(((xx-cx)*sx>0)&((yy-cy)*sy>0)&(np.hypot(xx-cx,yy-cy)>r))
    gec=ic.astype(np.float32)
    # 1) tente: yelpaze şeritler yukarı ve yanlara aynı düzende devam eder
    ol=lambda q:(q+1200)/1415.0
    u=627+(x-627)/ol(y); sol=u<75; t=(75-u)/108; k=np.floor(t); f=(t-k)*108; u=np.where(sol,np.where(k%2==0,75+f,183-f),u)
    sag=u>1191; t=(u-1191)/113; k=np.floor(t); f=(t-k)*113; u=np.where(sag,np.where(k%2==0,1191-f,1078+f),u)
    ys=np.where(y>=74,y,74+(74-y).clip(0,120)*0.18)
    ort_=(u>333)&(u<690); u=np.where(ort_,u+461,u); u=np.where((u>=690)&(u<748)&~ort_,748,u)   # kasketin arkasında kalan şeritler: iki şerit takımı sağdan
    for _ in range(80):
        xs=627+(u-627)*ol(ys); g=cv2.remap(gec,xs.astype(np.float32),ys.astype(np.float32),cv2.INTER_NEAREST); kk=(g<0.5)&(ys<200)
        if not kk.any(): break
        ys=np.where(kk,ys+2,ys)
    tente=cv2.remap(src,(627+(u-627)*ol(ys)).astype(np.float32),ys.astype(np.float32),cv2.INTER_CUBIC)
    tente*=np.clip(1-(60-y)/420,0.72,1)[...,None]      # yukarı doğru hafif gölge
    # 2) yanlar
    kolS=cv2.GaussianBlur(src[:,62:74].mean(1,keepdims=True),(1,9),0)[:,0]; kolG=cv2.GaussianBlur(src[:,1178:1190].mean(1,keepdims=True),(1,9),0)[:,0]
    dy=np.array([230,300,450,650]); dv=np.array([[2,34,22],[4,46,32],[9,64,44],[9,72,58]],np.float32)
    for c in range(3): kolG[230:648,c]=np.interp(np.arange(230,648),dy,dv[:,c])
    iy=np.clip(y,0,S-1).astype(int); yan=np.where((x<627)[...,None],kolS[iy],kolG[iy])
    uz=np.where(x<627,62-x,x-1190).clip(0); yan=yan*np.clip(1-uz/520,0.5,1)[...,None]
    dolgu=np.where((y<252)[...,None],tente,yan)
    w2=np.clip((252-y)/3,0,1)[...,None]; dolgu=tente*w2+yan*(1-w2)
    # 3) çuha
    kenar=np.where(x<627,1046+(60-x).clip(0)*0.2,1050+(x-1190).clip(0)*0.2); d=(y-kenar)
    kn=np.array([0,60,140,190,320,520]); kv=np.array([[8,110,20],[5,92,12],[3,72,5],[3,64,3],[2,46,3],[1,26,1]],np.float32)
    taban=np.stack([np.interp(d.ravel(),kn,kv[:,c]).reshape(d.shape) for c in range(3)],-1).astype(np.float32)
    cuha=taban*(1+doku_uret(N)/np.array([14,95,20],np.float32)*0.75)
    cizgi=np.exp(-((d-1.5)/2.6)**2)[...,None]*np.array([20,96,90],np.float32); cuha=cuha+cizgi*0.8
    cm=np.clip(d/3,0,1)[...,None]; dolgu=dolgu*(1-cm)+cuha*cm
    # birleştir
    gx=np.clip(x,0,S-1); gy=np.clip(y,0,S-1); asil=cv2.remap(src,gx,gy,cv2.INTER_NEAREST); ag=cv2.remap(gec,gx,gy,cv2.INTER_NEAREST)*((x>=0)&(x<S)&(y>=0)&(y<S))
    ag=ag.astype(np.float32); w=np.clip((cv2.GaussianBlur(cv2.erode(ag,np.ones((9,9),np.uint8)),(0,0),4.0)-0.05)/0.9,0,1)[...,None]
    out=asil*w+dolgu*(1-w)
    for m in (kasket(),tas_maske()):
        M=np.zeros((N,N,1),np.float32); M[P:P+S,P:P+S]=m; Z=np.zeros_like(out); Z[P:P+S,P:P+S]=im; out=Z*M+out*(1-M)
    return np.clip(out,0,255)
def kasket():
    x0,y1=330,110; r=np.clip(im[:y1,x0:780],0,255).astype(np.uint8)
    p=np.array([(395,92),(419,63),(442,50),(465,38.5),(488.5,30.8),(511.5,23.8),(534.6,18.5),(557.7,15.4),(580.8,13.5),(603.8,12.7),(627,13.5),(650,16.5),(669,21),(684.6,28.8),(698,38.5),(709.6,50),(717,63),(722,77),(726,109),(380,109)])-[x0,0]
    m=np.full(r.shape[:2],cv2.GC_BGD,np.uint8); t=np.zeros_like(m); cv2.fillPoly(t,[p.astype(np.int32)],1); ic=cv2.erode(t,np.ones((9,9),np.uint8)); dis=cv2.dilate(t,np.ones((9,9),np.uint8)); m[dis==1]=cv2.GC_PR_FGD; m[ic==1]=cv2.GC_FGD
    cv2.grabCut(r,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK); b=((m==1)|(m==3)).astype(np.uint8); b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
    f=np.zeros(im.shape[:2],np.float32); g=cv2.GaussianBlur(b.astype(np.float32),(0,0),0.9); g[70:]=0 if False else g[70:]; f[:y1,x0:780]=g; f[y1:]=0; return f[...,None]
if __name__=='__main__':
    a=sahne(); cv2.imwrite('sahne.png',a.astype(np.uint8)); cv2.imwrite('/tmp/sahne_k.png',cv2.resize(a,(1000,1000),interpolation=cv2.INTER_AREA).astype(np.uint8))
