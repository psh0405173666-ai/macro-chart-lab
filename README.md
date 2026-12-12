# 씩씩꿀단지

## 실행
    npm install
    npm run dev      # 로컬 확인
    npm run build    # dist/ 생성 → 정적 호스팅(Cloudflare, Netlify 등)에 배포

## 검색엔진 등록
1. index.html, public/robots.txt, public/sitemap.xml 안의 https://YOUR-DOMAIN 을 실제 주소로 모두 바꾸고 배포합니다.
2. Google Search Console: 속성 추가 → 소유확인 "HTML 태그" → 받은 코드를 index.html의 google-site-verification 주석을 풀어 넣고 재배포 → 확인 → 사이트맵(sitemap.xml) 제출
3. 네이버 서치어드바이저: 사이트 등록 → 소유확인 "HTML 태그" → naver-site-verification 주석을 풀어 넣고 재배포 → 확인 → 요청 > 사이트맵 제출
