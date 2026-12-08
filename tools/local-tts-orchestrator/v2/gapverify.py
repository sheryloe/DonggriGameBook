import glob, os, json
import numpy as np, soundfile as sf
R="F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator"
def stats(path):
    x, sr = sf.read(path, dtype="float32")
    if x.ndim>1: x=x.mean(1)
    n=int(sr*0.01); k=len(x)//n
    db=20*np.log10(np.sqrt((x[:k*n].reshape(k,n)**2).mean(1)+1e-12)); sil=db<max(-40.0,db.max()-35)
    act=np.where(~sil)[0]; a,b=act[0],act[-1]
    best=cur=0
    for s in sil[a:b+1]:
        cur=cur+1 if s else 0; best=max(best,cur)
    return best*0.01, (~sil).sum()*0.01, len(x)/sr, float(np.abs(x).max())
rows=[]
for ch in ["CH01","CH02","CH03","CH04","CH05"]:
    for f in sorted(glob.glob(f"{R}/production-b2/{ch}/lines/*.wav")):
        i=os.path.basename(f)[:-4]
        if not os.path.exists(f"{R}/production-v4b/{ch}/lines/{i}.wav"): continue
        g=f"F:/temp/b2-gapfix-nar/{ch}/lines/{i}.wav"
        if not os.path.exists(g): g=f
        rows.append((stats(f), stats(g), stats(f"{R}/production-v4b/{ch}/lines/{i}.wav")))
A=np.array([[r[0][0],r[1][0],r[2][0],r[0][1],r[1][1],r[0][2],r[1][2],r[2][2],r[1][3]] for r in rows])
for nm,c in (("B2 원본",0),("B2 무음정리",1),("현행",2)):
    g=A[:,c]; print(f"{nm}: 줄 안 최장 무음 중앙 {np.median(g):.2f}s p90 {np.percentile(g,90):.2f}s  >1.0s {int((g>1.0).sum())}  >1.2s {int((g>1.2).sum())}")
print(f"발화 구간 합 변화(정리 전→후) 평균 {np.mean(A[:,4]-A[:,3]):+.3f}s, 최대 차 {np.max(np.abs(A[:,4]-A[:,3])):.2f}s")
print(f"길이 중앙: 원본 {np.median(A[:,5]):.2f}s → 정리 {np.median(A[:,6]):.2f}s / 현행 {np.median(A[:,7]):.2f}s;  정리본 최대 피크 {A[:,8].max():.3f}")
