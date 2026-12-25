# Aynı resim, köşe kıvrımı mağazanın kesimine göre: altın çerçeve her köşede eşit kalınlıkta kalır, siyah köşe görünmez.
import cv2, numpy as np
im=cv2.imread('kaynak.png').astype(np.float32); S=im.shape[0]
def kose(a, R1, R2, D):
    """a: köşesi sol üstte duran resim. R1: resimdeki kıvrım, R2: istenen kıvrım, D: çerçeve kalınlığı"""
    n=int(np.ceil(R2)); y,x=np.mgrid[0:n,0:n].astype(np.float32); x+=0; y+=0
    vx,vy=R2-x,R2-y; dist=np.hypot(vx,vy); th=np.arctan2(vy,vx); der=R2-dist
    duz=R2-R1; yay=np.pi/2*R1; s=th/(np.pi/2)*(2*duz+yay)
    d=np.clip(der,2.0,None)
    X=np.empty_like(x); Y=np.empty_like(y)
    a1=s<duz; a3=s>duz+yay; a2=~a1&~a3; f=(s-duz)/R1
    X[a1]=d[a1]; Y[a1]=(R2-s)[a1]
    X[a2]=(R1-R1*np.cos(f)+np.cos(f)*d)[a2]; Y[a2]=(R1-R1*np.sin(f)+np.sin(f)*d)[a2]
    X[a3]=(R1+(s-duz-yay))[a3]; Y[a3]=d[a3]
    c=cv2.remap(a,X,Y,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    w=np.clip((D+1.5-der)/3,0,1)[...,None]          # çerçevenin iç kenarında yumuşak geçiş
    out=a.copy(); out[:n,:n]=c*w+a[:n,:n]*(1-w)
    # çerçevenin dışı: düz koyu altın (maske köşeyi az keserse siyah değil, çerçevenin devamı görünür)
    dis=np.clip(-der,0,None)[...,None]; k=np.clip(dis/150,0,1); ren=np.array([6,128,222],np.float32)*(1-k)+np.array([4,92,176],np.float32)*k
    m=np.clip((2.2-der)/3,0,1)[...,None]; out[:n,:n]=ren*m+out[:n,:n]*(1-m); return out
def cerceveli(oran, tas_ustte=True):
    R2=oran*S; a=im.copy()
    a=kose(a,191,R2,49)
    a=kose(a[:,::-1],190,R2,49)[:,::-1]
    a=kose(a[::-1],235.5,R2,56)[::-1]
    a=kose(a[::-1,::-1],230.5,R2,56)[::-1,::-1]
    if tas_ustte:                                   # taşların köşesi çerçevenin üstünde kalır (kasket gibi)
        m=tas_maske(); a=im*m+a*(1-m)
    return np.clip(a,0,255)
_t=None
def tas_maske():
    global _t
    if _t is None:
        y0,y1=840,1254; r=np.clip(im[y0:y1],0,255).astype(np.uint8); m=np.full(r.shape[:2],cv2.GC_BGD,np.uint8)
        for p in ([(219,908),(470,882),(516,1150),(500,1166),(272,1186),(256,1170)],[(498,882),(520,870),(755,870),(772,882),(790,1140),(775,1166),(532,1168),(518,1150)],[(808,890),(822,882),(1040,905),(1054,920),(1040,1166),(1020,1182),(800,1160),(786,1140)]):
            q=np.array(p); c=q.mean(0); dis=((q-c)*1.035+c-[0,y0]).astype(np.int32); ic=((q-c)*0.93+c-[0,y0]).astype(np.int32)
            t=np.zeros_like(m); cv2.fillPoly(t,[dis],1); m[(t==1)&(m==cv2.GC_BGD)]=cv2.GC_PR_FGD
            t[:]=0; cv2.fillPoly(t,[ic],1); m[t==1]=cv2.GC_FGD
        cv2.grabCut(r,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
        b=((m==1)|(m==3)).astype(np.uint8); b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
        f=np.zeros(im.shape[:2],np.float32); f[y0:y1]=cv2.GaussianBlur(b.astype(np.float32),(0,0),0.9); _t=f[...,None]
    return _t
if __name__=='__main__':
    cv2.imwrite('/tmp/tas_maske.png',(tas_maske()*255).astype(np.uint8)[840:])
    a=cerceveli(0.24); b=cerceveli(0.295)
    cv2.imwrite('c_ios.png',a); cv2.imwrite('c_play.png',b)
    k=lambda z,s:cv2.resize(z,(s,s),interpolation=cv2.INTER_AREA)
    cv2.imwrite('/tmp/c_yan.png',np.hstack([k(im,620),k(a,620),k(b,620)]))
