# One-off import of the uploaded Memories/ folder into assets/memories/trip/ + src/trip-media.js.
# Reads metadata collected with mdls/magick/ffprobe (see the meta.json step in the session) and
# converts media with ImageMagick/ffmpeg; kept for provenance, not part of the build.
import json, os, re, subprocess, datetime as dt
from zoneinfo import ZoneInfo
TORONTO_TZ=ZoneInfo('America/Toronto')
TZ_BY_CITY={'barcelona':ZoneInfo('Europe/Madrid'),'delhi':ZoneInfo('Asia/Kolkata'),'toronto':TORONTO_TZ,'waterloo':TORONTO_TZ}
ROOT=os.getcwd(); SRC='Memories'; OUT='assets/memories/trip'
meta=json.load(open('work/trip-meta.json'))
os.makedirs(OUT, exist_ok=True)
CITY_BASE={'toronto':(-79.3832,43.6479,'Toronto'),'barcelona':(2.1701,41.3870,'Barcelona'),'delhi':(77.2167,28.6315,'New Delhi'),'waterloo':(-80.5432,43.4706,'Waterloo')}
def city_of(lon,lat):
    if 41.1<lat<41.6 and 1.9<lon<2.4: return 'barcelona','Barcelona'
    if 28.3<lat<29.0 and 76.8<lon<77.5: return 'delhi','New Delhi'
    if 43.3<lat<43.6 and -80.7<lon<-80.3: return 'waterloo','Waterloo'
    if lat>43.78: return 'toronto','Richmond Hill'
    return 'toronto','Toronto'
items=[]
def coarse_city(r):
    if r['lat'] is not None: return city_of(r['lon'],r['lat'])[0]
    off=r.get('offset') or ''
    return {'+01:00':'barcelona','+05:30':'delhi'}.get(off)
for r in meta:
    spotlight=dt.datetime.strptime(r['created'][:19],'%Y-%m-%d %H:%M:%S').replace(tzinfo=dt.timezone.utc)
    if r['ext'] in ('MP4','MOV'):
        utc=spotlight                     # QuickTime creation dates are stored in UTC
    else:
        # Spotlight reads the camera's wall-clock time as if it were in this Mac's zone
        # (America/Toronto); recover the wall time, then apply the photo's real offset.
        wall=spotlight.astimezone(TORONTO_TZ).replace(tzinfo=None)
        off=r.get('offset')
        if off and re.match(r'[+-]\d\d:\d\d$',off) and off!='+00:00':
            sign=1 if off[0]=='+' else -1; h,m=map(int,off[1:].split(':'))
            utc=(wall-sign*dt.timedelta(hours=h,minutes=m)).replace(tzinfo=dt.timezone.utc)
        else:
            city=coarse_city(r)
            if city is None:
                d=wall.date().isoformat()
                city='barcelona' if '2026-11-04'<=d<='2026-11-08' else 'delhi' if '2026-11-09'<=d<='2026-11-16' else 'toronto'
            utc=wall.replace(tzinfo=TZ_BY_CITY[city]).astimezone(dt.timezone.utc)
    items.append(dict(r, utc=utc))
gps=[i for i in items if i['lat'] is not None]
def window_city(i):
    off=(i.get('offset') or '')
    if off=='+01:00': return 'barcelona'
    if off=='+05:30': return 'delhi'
    d=i['utc'].date().isoformat()
    if '2026-11-04'<=d<='2026-11-08': return 'barcelona'
    if '2026-11-09'<=d<='2026-11-16': return 'delhi'
    return 'toronto'
records=[]
for i in sorted(items,key=lambda x:x['utc']):
    stem=os.path.splitext(i['file'])[0]; slug=re.sub(r'[^a-z0-9]+','-',stem.lower()).strip('-')
    video=i['ext'] in ('MP4','MOV')
    if i['lat'] is not None:
        lon,lat=i['lon'],i['lat']; city,area=city_of(lon,lat); exact=True
    else:
        city=window_city(i); exact=False
        same=[g for g in gps if city_of(g['lon'],g['lat'])[0]==city]
        near=min(same,key=lambda g:abs((g['utc']-i['utc']).total_seconds()),default=None)
        if near and abs((near['utc']-i['utc']).total_seconds())<12*3600:
            lon,lat=near['lon'],near['lat']; area=city_of(lon,lat)[1]
        else:
            lon,lat,area=CITY_BASE[city]
    src=os.path.join(SRC,i['file'])
    if video:
        out=f'{OUT}/{slug}.mp4'; poster=f'{OUT}/{slug}-poster.jpg'
        if not os.path.exists(out): subprocess.run(['ffmpeg','-loglevel','error','-y','-i',src,'-vf',"scale='if(gt(iw,ih),min(1080,iw),-2)':'if(gt(iw,ih),-2,min(1080,ih))'",'-c:v','libx264','-preset','veryfast','-crf','27','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-map_metadata','-1','-movflags','+faststart',out],check=True)
        if not os.path.exists(poster): subprocess.run(['ffmpeg','-loglevel','error','-y','-ss','0.5','-i',out,'-frames:v','1','-q:v','4',poster],check=True)
        dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',out],capture_output=True,text=True).stdout.strip())
    else:
        out=f'{OUT}/{slug}.jpg'; q=80
        while not os.path.exists(out):
            subprocess.run(['magick',src+'[0]','-auto-orient','-resize','1600x1600>','-strip','-quality',str(q),out],check=True)
            if os.path.getsize(out)<=400*1024 or q<=50: break
            q-=6
    local=i['utc'].astimezone(TZ_BY_CITY[city]).date().isoformat()
    rec=dict(id=f'trip-{slug}', type='video' if video else 'photo', cityId=city,
        src='/'+out, thumbnail='/'+(poster if video else out),
        alt=f"{'Video' if video else 'Photo'} from {area}",
        location=dict(longitude=round(lon,5), latitude=round(lat,5), placeName=area, context=CITY_BASE[city][2],
            nameSource='capture-metadata' if exact else 'inferred', verified=exact),
        locationSource='capture-metadata' if exact else 'inferred-from-nearby-photo',
        locationPrecision='exact' if exact else 'city', provenance='team',
        experienceDate=i['utc'].date().isoformat(), demoTimestamp=int(i['utc'].timestamp()*1000),
        capturedAt=i['utc'].strftime('%Y-%m-%dT%H:%M:%SZ'), dateSource='capture-metadata',
        sourceExperienceDate=local, sourceDateSource='capture-metadata-local', sourceFile=i['file'])
    if video: rec['duration']=round(dur,3)
    records.append(rec)
    print(f"{rec['id'][:22]:23}{rec['experienceDate']} {area:14}{'gps' if exact else 'inferred':9}{os.path.getsize(out)//1024}KB")
js="""// GENERATED by a one-off import of the 75 photos/videos in the (gitignored) Memories/
// upload, 2026-11-28. Dates and positions come from each file's capture metadata
// (Spotlight/EXIF/QuickTime). Items without GPS take the city implied by their time
// zone and the nearest GPS item in time: locationPrecision 'city', nameSource
// 'inferred'. experienceDate is the UTC day of capture so cards appear as the
// timeline's dot reaches them; sourceExperienceDate keeps the local calendar date.
// The committed media files are resized copies with metadata stripped.
export const TRIP_MEDIA = Object.freeze("""+json.dumps(records,indent=2,ensure_ascii=False)+""");
"""
open('src/trip-media.js','w').write(js)
print(len(records),'records')
