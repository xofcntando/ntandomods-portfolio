import math, sys
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.colors import HexColor, Color
from reportlab.lib.units import mm

NAVY=HexColor('#0b1230'); CYAN=HexColor('#0ea5c6'); VIOLET=HexColor('#6d4be8'); GOLD=HexColor('#b8892b')
INK=HexColor('#2a2a9a'); MUT=HexColor('#4d5a86'); PAPER=HexColor('#fbfcff')

from PIL import Image as _I
SIG_W,SIG_H=_I.open('public/assets/signature.png').size
NAME="Ntandoyenkosi Chisaya"; CERT_ID="NM-ICT-2026-0001"; DATE="13 December 2026"
SKILLS=["Full-stack web development",
"API design and backend services","WhatsApp and Telegram bot development",
"Live streaming platforms","Point-of-sale (till) systems","CCTV and IP camera (RTSP) integration",
"Cloud hosting and deployment","Domain, DNS and email configuration",
"Progressive web apps and mobile-first design","Web scraping and automation",
"Git and GitHub version control","Software testing and troubleshooting"]

def arc_text(c, text, cx, cy, r, center_deg, size, font, inside_bottom=False):
    c.setFont(font, size)
    w=[c.stringWidth(ch,font,size) for ch in text]
    total=sum(w)/r  # radians
    if not inside_bottom:
        ang=math.radians(center_deg)+total/2
        for ch,cw in zip(text,w):
            a=ang-(cw/r)/2
            c.saveState(); c.translate(cx+r*math.cos(a), cy+r*math.sin(a)); c.rotate(math.degrees(a)-90)
            c.drawCentredString(0,0,ch); c.restoreState(); ang-=cw/r
    else:
        ang=math.radians(center_deg)-total/2
        for ch,cw in zip(text,w):
            a=ang+(cw/r)/2
            c.saveState(); c.translate(cx+r*math.cos(a), cy+r*math.sin(a)); c.rotate(math.degrees(a)+90)
            c.drawCentredString(0,0,ch); c.restoreState(); ang+=cw/r

def star(c,cx,cy,R,r=None,fill=1):
    r=r or R*0.45; p=c.beginPath()
    for i in range(10):
        rad=R if i%2==0 else r; a=math.radians(90+i*36)
        x,y=cx+rad*math.cos(a), cy+rad*math.sin(a)
        (p.moveTo if i==0 else p.lineTo)(x,y)
    p.close(); c.drawPath(p,stroke=0,fill=fill)

def stamp(c,cx,cy,R,rot=-12):
    k=R/(26*mm); R0=26*mm
    c.saveState(); c.translate(cx,cy); c.rotate(rot); c.scale(k,k)
    c.setFillAlpha(0.88); c.setStrokeAlpha(0.88)
    c.setStrokeColor(INK); c.setFillColor(INK)
    c.setLineWidth(2.4); c.circle(0,0,R0,stroke=1,fill=0)
    c.setLineWidth(0.9); c.circle(0,0,R0-3*mm,stroke=1,fill=0)
    c.setLineWidth(1.4); c.circle(0,0,15*mm,stroke=1,fill=0)
    arc_text(c,"NTANDOMODS OFFICIAL",0,0,17.2*mm,90,8.5,'Helvetica-Bold')
    arc_text(c,"GWERU \u2022 ZIMBABWE",0,0,20.2*mm,270,8.5,'Helvetica-Bold',inside_bottom=True)
    star(c,-19.2*mm,0,2.2*mm); star(c,19.2*mm,0,2.2*mm)
    c.setFont('Helvetica-Bold',21); c.drawCentredString(0,3.5*mm,"NM")
    c.setLineWidth(0.8); c.line(-9*mm,2*mm,9*mm,2*mm)
    c.setFont('Helvetica-Bold',6.6); c.drawCentredString(0,-2.2*mm,"ICT CERTIFIED")
    c.setFont('Helvetica',5.6); c.drawCentredString(0,-5.6*mm,"EST. 2026")
    for i in (-1,0,1): star(c,i*3.6*mm,-10.2*mm,1.5*mm)
    c.restoreState()

def build(out):
    W,H=landscape(A4); c=canvas.Canvas(out,pagesize=(W,H))
    c.setTitle(f"Certificate of ICT Proficiency - {NAME}"); c.setAuthor("Ntandomods"); c.setSubject("ICT skills certificate")
    c.setFillColor(PAPER); c.rect(0,0,W,H,stroke=0,fill=1)
    # borders
    c.setStrokeColor(NAVY); c.setLineWidth(5); c.rect(9*mm,9*mm,W-18*mm,H-18*mm)
    for i,col in enumerate([CYAN,VIOLET]):
        c.setStrokeColor(col); c.setLineWidth(1.6); c.rect((13+i*1.8)*mm,(13+i*1.8)*mm,W-(26+i*3.6)*mm,H-(26+i*3.6)*mm)
    # corner accents
    c.setFillColor(NAVY)
    for x,y in [(9,9),(W/mm-9,9),(9,H/mm-9),(W/mm-9,H/mm-9)]:
        c.circle(x*mm,y*mm,3.2*mm,stroke=0,fill=1)
    # header band + logo
    c.drawImage('public/assets/icon-192.png',W/2-12*mm,H-39*mm,24*mm,24*mm,mask='auto')
    c.setFillColor(NAVY); c.setFont('Helvetica-Bold',11); c.drawCentredString(W/2,H-45*mm,"N T A N D O M O D S")
    c.setFillColor(MUT); c.setFont('Helvetica',8.5); c.drawCentredString(W/2,H-50*mm,"SOFTWARE STUDIO  \u2022  GWERU, ZIMBABWE")
    c.setFillColor(NAVY); c.setFont('Times-Bold',31); c.drawCentredString(W/2,H-66*mm,"CERTIFICATE OF ICT PROFICIENCY")
    c.setStrokeColor(GOLD); c.setLineWidth(1.2); c.line(W/2-45*mm,H-70*mm,W/2+45*mm,H-70*mm)
    c.setFillColor(MUT); c.setFont('Times-Italic',13); c.drawCentredString(W/2,H-79*mm,"This is to certify that")
    c.setFillColor(VIOLET); c.setFont('Times-BoldItalic',38); c.drawCentredString(W/2,H-94*mm,NAME)
    c.setStrokeColor(NAVY); c.setLineWidth(0.8); c.line(W/2-80*mm,H-98*mm,W/2+80*mm,H-98*mm)
    c.setFillColor(NAVY); c.setFont('Times-Roman',12.5)
    c.drawCentredString(W/2,H-107*mm,"has demonstrated practical competence across information and communication technology (ICT),")
    c.drawCentredString(W/2,H-113*mm,"through building and operating live software products for real users. Ntandomods certifies skill in:")
    # skills grid 3 cols x 4 rows
    c.setFont('Helvetica',8.6)
    colw=(W-60*mm)/3; x0=30*mm; y0=H-124*mm
    for i,s in enumerate(SKILLS):
        col=i//4; row=i%4; x=x0+col*colw; y=y0-row*6.0*mm
        c.setFillColor(CYAN); c.circle(x+1.2*mm,y+1*mm,1.1*mm,stroke=0,fill=1)
        c.setFillColor(NAVY)
        # simple wrap
        words=s.split(); line=""; lines=[]
        for w_ in words:
            t=(line+" "+w_).strip()
            if c.stringWidth(t,'Helvetica',8.6)>colw-8*mm: lines.append(line); line=w_
            else: line=t
        lines.append(line)
        for k,l in enumerate(lines): c.drawString(x+4.5*mm,y-k*3.4*mm,l)
    c.setFillColor(MUT); c.setFont('Times-Italic',10.5)
    c.drawCentredString(W/2,59*mm,"and related ICT disciplines.")
    # footer: id/date left, signature centre, stamp right
    c.setFillColor(NAVY); c.setFont('Helvetica-Bold',8.5)
    c.drawString(26*mm,42*mm,"CERTIFICATE NO.")
    c.setFont('Helvetica',9.5); c.drawString(26*mm,37.5*mm,CERT_ID)
    c.setFont('Helvetica-Bold',8.5); c.drawString(26*mm,31*mm,"DATE OF ISSUE")
    c.setFont('Helvetica',9.5); c.drawString(26*mm,26.5*mm,DATE)
    sw=46*mm; sh=sw*SIG_H/SIG_W
    c.drawImage('public/assets/signature.png',W/2-sw/2,37.8*mm,sw,sh,mask='auto')
    c.setStrokeColor(NAVY); c.setLineWidth(0.8); c.line(W/2-35*mm,37*mm,W/2+35*mm,37*mm)
    c.setFont('Helvetica-Bold',9); c.drawCentredString(W/2,32.5*mm,"Authorised Signatory")
    c.setFont('Helvetica',8.5); c.setFillColor(MUT); c.drawCentredString(W/2,28.5*mm,"For and on behalf of Ntandomods")
    c.setFont('Helvetica',7); c.drawCentredString(W/2,22*mm,"Verify this certificate on the Ntandomods website (Certificates section) with the certificate number.")
    stamp(c,W-52*mm,42*mm,22*mm)
    c.showPage(); c.save()

if __name__=='__main__':
    build(sys.argv[1])
