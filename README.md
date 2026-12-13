# 씩씩꿀단지 (Vite + React + Supabase)

1. Supabase SQL Editor에서 supabase/schema.sql ①을 실행, 관리자 계정을 만든 뒤 ②를 실행
2. .env.example을 .env로 복사해 값 입력 (로컬) / Vercel > Settings > Environment Variables에 같은 2개 입력
3. npm install → npm run dev (로컬) / npm run build (배포)
4. 관리자 로그인: 사이트주소/admin

뉴스 자동 수집: scripts/fetch-news.mjs + .github/workflows/news.yml (GitHub Secrets: SUPABASE_URL, SUPABASE_SECRET_KEY)
