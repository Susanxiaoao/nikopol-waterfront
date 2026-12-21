from pathlib import Path
import json,shutil,hashlib
root=Path(__file__).resolve().parents[1]
x=json.loads((root/'docs/inventory.json').read_text())[0]['objects']
slopes=[]
for k in [0,1]:
 rows=[o for o in x if o['name'].startswith('Bank_stair_'+str(k)+'_tread_')]
 high,low=rows[0],rows[-1]
 def center(o,edge):
  a,b=o['bounds'];return [b[0] if edge=='high' else a[0],b[2],-(a[1]+b[1])/2]
 slopes.append(dict(id='bank-flight-'+str(k),**{'from':center(low,'low'),'to':center(high,'high')},width=2.1,sourceIds=[o['id'] for o in rows]))
slopes.append(dict(id='landing-transition',**{'from':slopes[1]['to'],'to':slopes[0]['from']},width=2.1,sourceIds=[o['id'] for o in x if o['name']=='Bank_stair_intermediate_landing']))
(root/'src/data/collision-slopes.json').write_text(json.dumps(slopes,indent=2))
existing={p['id']:p for p in json.loads((root/'src/data/photos.json').read_text())} if (root/'src/data/photos.json').exists() else {}
photos=[];target=root/'public/assets/photos';target.mkdir(exist_ok=True)
leads=['328870','328401','335723','328416','328409','268875','328903','268876','328898']
coords=[[47.554251,34.408264],[47.554129,34.408488],[47.554170,34.409072],[47.554044,34.408160],[47.553841,34.408117],[47.549637,34.408814],[47.549394,34.408873],[47.551400,34.408800],[47.548340,34.410030]]
for i,lead in enumerate(leads):
 file=next((root/'photos').glob(lead+'*'))
 shutil.copyfile(file,target/(lead+'.jpg'))
 photos.append(dict(id='photo_%02d'%(i+1),lead=lead,originalFilename=file.name,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),image='/assets/photos/'+lead+'.jpg',originalCaption=None,filenameLabel=file.stem[len(lead)+1:],translation=None,date=None,sourceUrl='https://pastvu.com/p/'+lead,attribution='Unverified; user-supplied local image. Usage rights unresolved.',userCoordinate=coords[i],verificationStatus='Local file present; filename association only; source caption and date not verified.',supportingNotes='User coordinate is a lead, not calibrated to model coordinates.'))
for photo in photos:
 if photo['id'] in existing:
  for field in ['originalCaption','translation','date','attribution','verificationStatus','supportingNotes','usageStatus','captionScreenshot','captionSummary']:
   photo[field]=existing[photo['id']].get(field,photo.get(field))
(root/'src/data/photos.json').write_text(json.dumps(photos,indent=2,ensure_ascii=False))
print('Prepared source-derived collision slopes and photo register. Original photos unchanged.')

# Checkpoint positions/trigger settings are authored in src/data/checkpoints.json; do not overwrite them.
