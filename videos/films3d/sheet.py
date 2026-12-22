import sys,glob,cv2,numpy as np
f=sorted(glob.glob(f'/home/user/supakoto/r4/out/{sys.argv[1]}/test_{sys.argv[2] if len(sys.argv)>2 else ""}*.jpg')); I=[cv2.resize(cv2.imread(x),(640,360)) for x in f]
for i,x in zip(I,f): cv2.putText(i,x.split('test_')[1][:-4],(8,350),0,.5,(0,255,255),1)
while len(I)%3: I.append(I[0]*0)
cv2.imwrite(f'/home/user/supakoto/r4/out/{sys.argv[1]}_sheet.jpg',np.vstack([np.hstack(I[i:i+3]) for i in range(0,len(I),3)]))
