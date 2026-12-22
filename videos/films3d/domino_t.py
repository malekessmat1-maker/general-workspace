"""When each tile strikes the next one, in film time (same falling law as domino3d.py)."""
import math
NT=17; H=[.34*1.145**i for i in range(NT)]; D=[.46*math.sqrt(h/.6) for h in H]; ST=[0.]
for i in range(NT-1): ST.append(ST[-1]+D[i]*math.sqrt(21/70)*.90)
def hits(T):
    a=[(T['a']+2.35+s,.0) for s in ST[1:] if 2.35+s<3.38]; b=[(T['b']+(s-.25)/.86,i/NT) for i,s in enumerate(ST) if i and s>.25 and (s-.25)/.86<5.4]
    return a+b
