# หลังบ้าน (torpenguin.com/admin)

| ส่วน | อยู่ที่ |
|---|---|
| หน้าจอ | `src/pages/admin`, `src/cms` (ทำงานในเบราว์เซอร์ทั้งหมด) |
| รายการและเนื้อหาบทความของเว็บชุดปัจจุบัน | `/admin/posts.json`, `/admin/content/*.json` สร้างตอน build |
| ผู้ใช้ ฉบับร่าง คิวเผยแพร่ | Supabase project `torpenguin`, ตาราง `cms_*` (`supabase/migrations/20261224_cms.sql`) |
| ทุกการเขียนข้อมูล | edge function `cms` (`supabase/functions/cms`) |
| ส่งขึ้นเว็บ | `.github/workflows/cms-publish.yml` → `scripts/cms-sync.mjs` |

## ลำดับการเผยแพร่

1. Editor กดเผยแพร่ บทความเข้าคิวในฐานข้อมูล
2. GitHub workflow ทุก 5 นาที (GitHub อาจช้ากว่านี้ตอนระบบแน่น) ดึงคิว ตรวจข้อมูล ย้ายรูปเข้า `public/articles/cms` แล้ว build ทั้งเว็บ
3. ถ้า build ผ่านจึง commit เข้า `main` และ Railway นำขึ้นเว็บ ถ้าไม่ผ่าน เว็บเดิมไม่กระทบ และบทความขึ้นสถานะ "ขึ้นเว็บไม่สำเร็จ"

บทความในเว็บยังเป็นไฟล์ `src/content/post/*.md` ใน git เหมือนเดิม แก้ในโค้ดได้ตามปกติ ถ้าไฟล์ถูกแก้หลังจาก editor เปิดบทความ ระบบจะไม่เขียนทับเอง แต่ให้ editor เลือก

## ให้ขึ้นเว็บทันทีที่กด (ไม่บังคับ)

สร้าง GitHub fine-grained token เฉพาะ repo นี้ สิทธิ์ Actions: Read and write แล้วใส่เป็น secret ชื่อ `GH_DISPATCH_TOKEN` ใน Supabase → Edge Functions → Secrets

## อีเมล (ลืมรหัสผ่าน และเชิญคนเข้าทีม)

ส่งผ่าน Resend ต้องมี secret `RESEND_API_KEY` ใน Supabase และผู้ส่ง (`MAIL_FROM` ค่าเริ่มต้น `Torpenguin <info@torpenguin.com>`) ต้องอยู่บนโดเมนที่ยืนยันใน Resend แล้ว ระหว่างที่ยังไม่มี แอดมินคัดลอกลิงก์ส่งให้เองได้จากหน้าทีม

## สิทธิ์

- **Editor** เขียน แก้ เผยแพร่ ตั้งเวลา
- **แอดมิน** เพิ่มเติม: ซ่อนบทความจากเว็บ เชิญคน ตั้งรหัสใหม่ เปลี่ยนสิทธิ์ ปิดบัญชี

ประวัติการเผยแพร่และจัดการทีมอยู่ในตาราง `cms_log`

## เพิ่มช่องใหม่ในบทความ

แก้ `src/lib/post-schema.mjs` (ใช้ร่วมกันทั้งเว็บ หน้าจอ และตัวส่งขึ้นเว็บ) แล้วเพิ่มช่องใน `src/cms/article.ts`
