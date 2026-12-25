import cv2, numpy as np
from cerceve import cerceveli, S
from sahne import P
kucult=lambda a,n:cv2.resize(np.clip(a,0,255).astype(np.uint8),(n,n),interpolation=cv2.INTER_AREA)
cv2.imwrite('icon.png',kucult(cerceveli(0.23),1024))          # iPhone
cv2.imwrite('play-512.png',kucult(cerceveli(0.28),512))      # Play Store
sc=cv2.imread('sahne.png'); k=0.515; h=int(round(540/k)); cx,cy=627+P,665+P
ad=sc[cy-h:cy+h,cx-h:cx+h]; assert ad.shape[0]==2*h==ad.shape[1],ad.shape
cv2.imwrite('adaptive-icon.png',kucult(ad,1024))              # Android ana ekran
print('hazır',ad.shape)
