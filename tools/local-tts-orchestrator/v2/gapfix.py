# Shorten long silent runs inside narration/system lines (never touches lead/tail, never touches speech frames).
#   python gapfix.py <src production-b2 dir> <out dir> [maxpause=0.70] [keep=0.50]
import sys, os, glob, json
import numpy as np, soundfile as sf
src, out = sys.argv[1], sys.argv[2]
V4B="F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v4b"  # narration+system lines only; dialogue stays untouched
if os.environ.get("GAPFIX_SET") == "dialogue": V4B="F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator/production-v4"  # dialogue lines only (GAPFIX_SET=dialogue)
MAXP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.70
KEEP = float(sys.argv[4]) if len(sys.argv) > 4 else 0.50
FR = 0.01
def process(x, sr):
    n = int(sr*FR); k = len(x)//n
    rms = np.sqrt((x[:k*n].reshape(k, n)**2).mean(1)+1e-12); db = 20*np.log10(rms)
    sil = db < max(-40.0, db.max()-35)
    act = np.where(~sil)[0]
    if len(act) < 2: return x, 0, 0.0
    a, b = act[0], act[-1]
    pieces=[x[:a*n]]; i=a; cuts=0; cut_s=0.0
    while i <= b:
        if not sil[i]:
            j=i
            while j<=b and not sil[j]: j+=1
            pieces.append(x[i*n:j*n]); i=j
        else:
            j=i
            while j<=b and sil[j]: j+=1
            run=(j-i)*FR
            seg=x[i*n:j*n]
            if run > MAXP:
                h=int(KEEP/2*sr); seg=np.concatenate([seg[:h], seg[-h:]]); cuts+=1; cut_s+=run-KEEP
            pieces.append(seg); i=j
    pieces.append(x[(b+1)*n:])
    y=pieces[0]; xf=int(0.008*sr)
    for p in pieces[1:]:
        if len(p)==0: continue
        if len(y)>xf and len(p)>xf:
            w=np.linspace(0,1,xf,dtype=np.float32); y=np.concatenate([y[:-xf], y[-xf:]*(1-w)+p[:xf]*w, p[xf:]])
        else: y=np.concatenate([y,p])
    return y, cuts, cut_s
rep=[]; changed=0
for ch in ["CH01","CH02","CH03","CH04","CH05"]:
    for f in sorted(glob.glob(f"{src}/{ch}/lines/*.wav")):
        i=os.path.basename(f)[:-4]
        if not os.path.exists(f"{V4B}/{ch}/lines/{i}.wav"): continue
        x, sr = sf.read(f, dtype="float32"); info=sf.info(f)
        mono = x.mean(1) if x.ndim>1 else x
        y, cuts, cut_s = process(mono, sr)
        if cuts:
            os.makedirs(f"{out}/{ch}/lines", exist_ok=True)
            sf.write(f"{out}/{ch}/lines/{i}.wav", y, sr, subtype=info.subtype); changed+=1
        rep.append({"id":i,"cuts":cuts,"cut_s":round(cut_s,2),"dur_before":round(len(mono)/sr,2),"dur_after":round(len(y)/sr,2)})
json.dump(rep, open(f"{out}/gapfix-report.json","w"), indent=1)
tot=sum(r["cut_s"] for r in rep); print(f"lines {len(rep)} changed {changed} total cut {tot:.0f}s; mean cut per changed line {tot/max(changed,1):.2f}s")
