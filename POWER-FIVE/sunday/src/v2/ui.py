"""Our own screen content for the composited phone and laptop (PIL, Montserrat). Nothing here imitates a real app."""
from PIL import Image, ImageDraw, ImageFont
from config import FONT, MARK
def F(size, w=600):
    f = ImageFont.truetype(FONT, size); f.set_variation_by_axes([w]); return f
def phone(u):                                     # 540 x 1140: a message thread; the reply lands at u = 0.25
    im = Image.new('RGB', (540, 1140), (236, 239, 246)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 540, 130], fill=(250, 251, 254)); d.ellipse([28, 38, 88, 98], fill=(232, 103, 74)); d.text((108, 44), 'the group', font=F(38, 700), fill=(20, 22, 30))
    def bub(y, s, me=False, sz=40):
        f = F(sz, 600); w = int(d.textlength(s, font=f)) + 56; x = 540 - 28 - w if me else 28
        d.rounded_rectangle([x, y, x + w, y + 84], 40, fill=(52, 104, 232) if me else (255, 255, 255)); d.text((x + 28, y + 16), s, font=f, fill=(255, 255, 255) if me else (20, 22, 30)); return y + 104
    y = bub(190, 'lunch today?'); y = bub(y, 'everyone’s here'); y = bub(y, 'come!!')
    if u > .07: bub(y + 30, 'can’t, editing', True, 44)
    d.rounded_rectangle([28, 1030, 512, 1104], 37, fill=(255, 255, 255)); d.text((56, 1048), 'Message', font=F(32, 500), fill=(150, 156, 170))
    return im
def laptop(u):                                    # 1280 x 800: our upload page; the button is pressed at u = 0.45
    im = Image.new('RGB', (1280, 800), (247, 243, 235)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 1280, 110], fill=(11, 11, 13)); mk = Image.open(MARK).convert('RGBA').resize((64, 64)); im.paste(mk, (44, 23), mk); d.text((128, 30), 'POWER', font=F(44, 800), fill=(255, 255, 255))
    d.rounded_rectangle([190, 170, 1090, 520], 36, fill=(255, 255, 255), outline=(227, 23, 55), width=5)
    d.rounded_rectangle([240, 220, 520, 378], 16, fill=(30, 30, 36)); d.polygon([(356, 268), (356, 330), (410, 299)], fill=(255, 255, 255))
    d.text((560, 232), 'Sunday_shoot_raw.mp4', font=F(40, 700), fill=(11, 11, 13)); d.text((560, 296), 'ready to send', font=F(32, 500), fill=(110, 110, 120))
    p = min(1, max(0, (u - .45) / .3)); d.rounded_rectangle([240, 430, 1040, 452], 11, fill=(228, 224, 216))
    if p > 0: d.rounded_rectangle([240, 430, 240 + int(800 * p), 452], 11, fill=(227, 23, 55))
    sent = u > .78; pressed = .42 < u < .5
    d.rounded_rectangle([390, 580, 890, 720], 70, fill=(22, 150, 90) if sent else ((180, 14, 40) if pressed else (227, 23, 55))); s = 'Sent' if sent else 'Send it raw'; f = F(64, 800); w = d.textlength(s, font=f); d.text((640 - w / 2, 608), s, font=f, fill=(255, 255, 255))
    return im
