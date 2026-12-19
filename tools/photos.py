import hashlib, urllib.parse
def wm(name, w=500):
    f=name.replace(" ","_"); h=hashlib.md5(f.encode()).hexdigest(); q=urllib.parse.quote(f)
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{w}px-{q}"
def ph(name,cap,lic): return {"u":wm(name),"cap":cap,"src":"Wikimedia Commons"+(" · "+lic if lic else "")}
PH={
 "gct":[ph("GCT information booth.jpg","중앙홀 한가운데 안내소. 그 위 공 모양 황금 시계(네 면에 시계 얼굴)가 뉴요커 약속 장소 1위예요.",""),
        ph("Zodiac (28991648683).jpg","중앙홀 천장 별자리. 좌우가 뒤집혀 그려졌어요.",""),
        ph("Whispering Gallery.jpg","아래층 '속삭이는 아치'. 대각선 모서리에 서서 벽에 대고 속삭이면 반대편에 들려요.","CC BY-SA 4.0")],
 "amnh":[ph("AMNHTitanosaur.jpg","4층 티타노사우루스(37m). 머리가 전시실 밖 복도로 삐져나와 있어요.","CC0"),
         ph("AMNH Akeley Hall.jpg","2층 아프리카 포유류관 가운데 코끼리 무리(1936).","CC BY-SA 4.0")],
 "dom":[ph("Historic Domino Sugar Refinery.jpg","공원이 되기 전 도미노 설탕공장(2012). 지금 공원 뒤 'DOMINO SUGARS' 간판 건물이 이거예요.","CC BY-SA 3.0")],
 "멀베리 스트리트":[ph("Mulberry Street NYC c1900 LOC 3g04637u edit.jpg","1900년 무렵 멀베리 스트리트. 이탈리아 이민자 노점으로 꽉 찬 모습이에요.","Public domain")],
}
