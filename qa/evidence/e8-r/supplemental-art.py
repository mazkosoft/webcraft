from PIL import Image,ImageDraw,ImageFont
from math import sin,cos,pi
from pathlib import Path
fonts=Path('/usr/share/fonts/truetype/dejavu')
mono=lambda n:ImageFont.truetype(str(fonts/'DejaVuSansMono.ttf'),n)
def setup(bg,ink,grid,k,title,code):
 im=Image.new('RGB',(1120,560),bg);d=ImageDraw.Draw(im)
 for x in range(32,1090,28): d.line((x,32,x,528),fill=grid)
 for y in range(32,540,28):d.line((32,y,1088,y),fill=grid)
 d.rectangle((19,19,1100,540),outline=ink,width=1)
 d.text((51,57),k,font=mono(24),fill=ink)
 d.text((51,94),title,font=mono(14),fill=ink)
 d.text((864,493),code,font=mono(13),fill=ink)
 return im,d
im,d=setup('#191920','#dbdaf4','#2c293d','FIELD RECORD / 02','ARCHIVE PRINT STUDY','SCENE NO.02 / 2026')
for row in range(19):
 y=260+row*8
 points=[(x,y+20*sin(x/83+row/3)+70*sin(x/142+row/10)) for x in range(95,1030,5)]
 d.line(points,fill=('#c5dba4' if row in (4,11,15) else '#736e96'),width=2 if row in (4,11,15) else 1)
for x,y,char in ((139,411,'01'),(585,242,'07'),(975,288,'13')):
 d.ellipse((x-6,y-6,x+6,y+6),fill='#e6f0ba')
 d.text((x+13,y-8),char,font=mono(13),fill='#f1f0db')
im.save('night-index-archive.png')
im,d=setup('#201c2a','#e8d6cc','#30263c','AFTER DARK / ENTRY','VENUE WALKTHROUGH','12 MIN / FROM STREET')
main=[(110,404),(253,404),(253,314),(507,314),(507,235),(826,235),(826,353),(1000,353)]
for x,y in main[1:6]:
 d.rectangle((x-27,y-27,x+27,y+27),outline='#6f617e',width=1)
d.line(main,fill='#d3e49f',width=5,joint='curve')
for x,y,name in ((110,404,'01 STREET'),(507,235,'02 STAIR / LIFT'),(1000,353,'03 DOOR')):
 d.ellipse((x-13,y-13,x+13,y+13),fill='#e3eab6',outline='#17141d',width=2)
 d.text((x-45,y+31),name,font=mono(14),fill='#e8d6cc')
d.line([(507,314),(507,415),(691,415)],fill='#9c7eaa',width=2)
d.text((706,407),'QUIET SPACE',font=mono(13),fill='#e8d6cc')
im.save('night-index-visit.png')
