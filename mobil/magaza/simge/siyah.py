# Üçüncü taştaki sarı 1 -> siyah 1 (okeydeki siyah taş gibi). Kabartma, parlak kenar ve beyaz çizgi aynı kalır.
import cv2, numpy as np, os
D=os.path.dirname(os.path.abspath(__file__)); K=4
def siyahla(im):
    x0,y0,x1,y1=858,912,992,1128; r=im[y0:y1,x0:x1]; R=np.clip(cv2.resize(r.astype(np.float32),None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC),0,255); B,G=R[...,0],R[...,1]
    tas=np.median(r[...,0][(r[...,2]>240)&(r[...,0]>150)&(r[...,0]<200)]); a=np.clip((tas-B)/(tas-8),0,1)
    n,et,st,_=cv2.connectedComponentsWithStats((a>0.72).astype(np.uint8),connectivity=8); k=1+int(np.argmax(st[1:,cv2.CC_STAT_AREA])); m=(et==k).astype(np.uint8)
    c_,_h=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); m[:]=0; cv2.drawContours(m,c_,-1,1,-1)      # içindeki parlak çizgiler de rakamın parçası
    m=(cv2.GaussianBlur(m.astype(np.float32),(0,0),3.0)>0.5).astype(np.uint8)                                       # pürüzsüz dış hat
    v=np.interp(G,[40,95,140,162,176,196,222,252],[3,9,17,27,33,74,122,196]).astype(np.float32); siyah=np.stack([v*1.07+1,v*1.01,v],-1); siyah=np.where(m[...,None]>0,siyah,np.array([5,4,4],np.float32))
    dis=1-cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))).astype(np.float32)                        # rakamın altı: taşın kendi rengiyle dolar
    b=lambda z:cv2.GaussianBlur(z,(0,0),4.0); zemin=b(R*dis[...,None])/np.maximum(b(dis),1e-4)[...,None]; zemin=np.where(dis[...,None]>0,R,zemin)
    al=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.6)[...,None]; o=zemin*(1-al)+siyah*al; o=cv2.resize(o,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)
    w=cv2.resize(cv2.dilate(m,np.ones((13,13),np.uint8)).astype(np.float32),(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)[...,None]
    c=im.copy(); c[y0:y1,x0:x1]=np.clip(np.where(w>0,o,r),0,255).astype(np.uint8); return c
if __name__=='__main__':
    im=cv2.imread(D+'/kaynak-sari.png'); c=siyahla(im); cv2.imwrite(D+'/kaynak.png',c); f=np.abs(c.astype(int)-im).max(-1); y,x=np.where(f>0); print('değişen bölge x',x.min(),x.max(),'y',y.min(),y.max())
