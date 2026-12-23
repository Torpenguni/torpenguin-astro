import { defineConfig } from 'tinacms';

// Tina Cloud credentials — set via env vars in Railway (or .env locally)
const branch =
  process.env.GITHUB_BRANCH ||
  process.env.VERCEL_GIT_COMMIT_REF ||
  process.env.HEAD ||
  'main';

export default defineConfig({
  branch,
  clientId: process.env.TINA_PUBLIC_CLIENT_ID || '',
  token: process.env.TINA_TOKEN || '',

  build: {
    outputFolder: 'admin',
    publicFolder: 'public',
  },
  media: {
    tina: {
      mediaRoot: 'images',
      publicFolder: 'public',
    },
  },

  schema: {
    collections: [
      {
        name: 'post',
        label: 'บทความ',
        path: 'src/content/post',
        format: 'md',
        ui: {
          filename: {
            slugify: (values) =>
              (values?.title || 'untitled')
                .toLowerCase()
                .replace(/[^a-z0-9ก-๙]+/g, '-')
                .replace(/^-|-$/g, ''),
          },
        },
        fields: [
          { type: 'string', name: 'title', label: 'หัวข้อ', isTitle: true, required: true },
          {
            type: 'string',
            name: 'category',
            label: 'หมวด',
            required: true,
            description: 'เลือกหมวดเดียว ไล่ถามตามลำดับ: งานของเราเอง? ข่าวหรือเทรนด์? เรื่องของแบรนด์หรือเจ้าของร้าน? ก่อนเปิดร้าน? เรื่องเงิน? เรื่องลูกค้า? เรื่องคน ครัว ระบบ? ถ้าไม่ใช่ทั้งหมดคือ แนวคิดเจ้าของร้าน',
            options: [
              { value: 'start-business', label: 'เริ่มต้นธุรกิจ: ก่อนเปิดร้าน ซื้อแฟรนไชส์ หรือขยายสาขา' },
              { value: 'operations', label: 'บริหารร้าน: คน ครัว สูตร สต๊อก ระบบ' },
              { value: 'cost-profit', label: 'ต้นทุนและกำไร: ต้นทุน ราคา เงินสด บัญชี ภาษี' },
              { value: 'marketing', label: 'การตลาด: ให้คนเข้าร้าน ซื้อ และกลับมาอีก' },
              { value: 'mindset', label: 'แนวคิดเจ้าของร้าน' },
              { value: 'case-studies', label: 'เคสและสัมภาษณ์: เรื่องของแบรนด์หรือเจ้าของร้านคนหนึ่ง' },
              { value: 'news', label: 'ข่าวและเทรนด์' },
              { value: 'events', label: 'กิจกรรม: งานและประกาศของเราเอง' },
              { value: 'supplier-guides', label: 'Supplier Guides' },
            ],
          },
          {
            type: 'boolean',
            name: 'featured',
            label: 'เรื่องเด่นหน้าแรก',
            description: 'เปิดเพื่อล็อกเป็นเรื่องเด่น ถ้าเปิดหลายบทความ ระบบใช้บทความที่ใหม่ที่สุด',
          },
          {
            type: 'string',
            name: 'format',
            label: 'รูปแบบ (ถ้ามี)',
            description: 'เลือกเมื่อเป็นบทสัมภาษณ์ (หมวดเคสและสัมภาษณ์) หรือเทรนด์ (หมวดข่าวและเทรนด์)',
            options: [
              { value: 'interview', label: 'บทสัมภาษณ์' },
              { value: 'trend', label: 'เทรนด์' },
            ],
          },
          {
            type: 'string',
            name: 'excerpt',
            label: 'เกริ่น / Meta description',
            required: true,
            ui: { component: 'textarea' },
          },
          { type: 'string', name: 'keyPoints', label: 'Key Points (สรุปต้นบทความ)', list: true, ui: { component: 'textarea' } },
          { type: 'string', name: 'tags', label: 'แท็ก', list: true, description: 'How-to ใช้ cost / marketing / team / systems / menu / recipes' },
          { type: 'string', name: 'author', label: 'ผู้เขียน', options: ['torpenguin', 'desk'] },
          { type: 'datetime', name: 'publishedAt', label: 'วันที่เผยแพร่', required: true },
          { type: 'datetime', name: 'updatedAt', label: 'อัปเดตล่าสุด' },
          { type: 'string', name: 'metaTitle', label: 'SEO Title (override)' },
          { type: 'string', name: 'metaDescription', label: 'SEO Description (override)', ui: { component: 'textarea' } },
          { type: 'image', name: 'image', label: 'รูปหน้าปก' },
          { type: 'string', name: 'youtubeUrl', label: 'ลิงก์ YouTube (ฝังในบทความ)' },
          { type: 'string', name: 'youtubeTitle', label: 'ชื่อคลิป YouTube' },
          { type: 'datetime', name: 'youtubeDate', label: 'วันที่ลงคลิป' },
          { type: 'boolean', name: 'isSponsored', label: 'เนื้อหาสนับสนุน' },
          { type: 'string', name: 'sponsorName', label: 'ชื่อผู้สนับสนุน' },
          {
            type: 'object',
            name: 'sources',
            label: 'แหล่งที่มา (อย่างน้อย 1)',
            list: true,
            ui: { itemProps: (i) => ({ label: i?.label || 'แหล่งที่มา' }) },
            fields: [
              { type: 'string', name: 'label', label: 'ชื่อ/คำอธิบาย' },
              { type: 'string', name: 'url', label: 'ลิงก์' },
            ],
          },
          {
            type: 'object',
            name: 'faq',
            label: 'คำถามที่พบบ่อย',
            list: true,
            ui: { itemProps: (i) => ({ label: i?.q || 'คำถาม' }) },
            fields: [
              { type: 'string', name: 'q', label: 'คำถาม' },
              { type: 'string', name: 'a', label: 'คำตอบ', ui: { component: 'textarea' } },
            ],
          },
          {
            type: 'string',
            name: 'whyItMatters',
            label: 'ทำไมเจ้าของร้านต้องรู้ (1–2 ประโยค ขึ้นต้นบทความ)',
            ui: { component: 'textarea' },
          },
          {
            type: 'string',
            name: 'torTake',
            label: 'มุมของต่อเพนกวิน (ใส่เฉพาะความเห็นของต่อเองเท่านั้น)',
            ui: { component: 'textarea' },
          },
          {
            type: 'string',
            name: 'otherSide',
            label: 'อีกมุม (มุมที่เห็นต่าง / ข้อโต้แย้ง)',
            ui: { component: 'textarea' },
          },
          { type: 'string', name: 'actions', label: 'ร้านคุณควรทำอะไรต่อ (ข้อละบรรทัด)', list: true },
          {
            type: 'object',
            name: 'resource',
            label: 'เทมเพลต/เครื่องมือให้ดาวน์โหลด',
            fields: [
              { type: 'string', name: 'title', label: 'ชื่อไฟล์/เครื่องมือ' },
              { type: 'string', name: 'description', label: 'คำอธิบายสั้น', ui: { component: 'textarea' } },
              { type: 'string', name: 'url', label: 'ลิงก์ดาวน์โหลด' },
              { type: 'string', name: 'label', label: 'ข้อความบนปุ่ม (ค่าเริ่มต้น: ดาวน์โหลด)' },
            ],
          },
          {
            type: 'string',
            name: 'disclosure',
            label: 'แจ้งผลประโยชน์ทับซ้อน (ถ้ามี)',
            description: 'เช่น "Penguin X ขายบริการนี้ร่วมกับพาร์ทเนอร์" — แสดงด้านบนบทความ',
            ui: { component: 'textarea' },
          },
          {
            type: 'object',
            name: 'guide',
            label: 'Supplier Guide (เฉพาะหมวด Supplier Guides)',
            fields: [
              { type: 'string', name: 'productCategory', label: 'หมวดสินค้า/บริการ (เช่น POS, หมูสด, อุปกรณ์ครัว)' },
              { type: 'datetime', name: 'lastReviewed', label: 'ตรวจข้อมูลล่าสุดเมื่อ' },
              {
                type: 'object',
                name: 'criteria',
                label: 'เกณฑ์การเลือก',
                list: true,
                ui: { itemProps: (i) => ({ label: i?.name || 'เกณฑ์' }) },
                fields: [
                  { type: 'string', name: 'name', label: 'เกณฑ์' },
                  { type: 'string', name: 'why', label: 'ทำไมสำคัญ', ui: { component: 'textarea' } },
                  { type: 'string', name: 'check', label: 'เช็กยังไง', ui: { component: 'textarea' } },
                ],
              },
              { type: 'string', name: 'questions', label: 'คำถามที่ต้องถามซัพพลายเออร์', list: true },
              {
                type: 'object',
                name: 'options',
                label: 'ตัวเลือกในตลาด',
                description: 'ห้ามเรียงตามการจ่ายเงิน — ใส่ความสัมพันธ์กับ Penguin X ให้ตรงความจริงทุกเจ้า',
                list: true,
                ui: { itemProps: (i) => ({ label: i?.name || 'ตัวเลือก' }) },
                fields: [
                  { type: 'string', name: 'name', label: 'ชื่อ' },
                  { type: 'string', name: 'url', label: 'ลิงก์' },
                  { type: 'string', name: 'bestFor', label: 'เหมาะกับร้านแบบไหน', ui: { component: 'textarea' } },
                  { type: 'string', name: 'notes', label: 'ข้อสังเกต', ui: { component: 'textarea' } },
                  {
                    type: 'string',
                    name: 'relationship',
                    label: 'ความสัมพันธ์กับ Penguin X',
                    options: [
                      { value: 'none', label: 'ไม่มี' },
                      { value: 'sponsored', label: 'ผู้สนับสนุน (จ่ายเงิน)' },
                      { value: 'affiliate', label: 'Affiliate (ได้ค่าคอมมิชชัน)' },
                      { value: 'penguinx', label: 'พาร์ทเนอร์ / Penguin X ขายร่วม' },
                    ],
                  },
                ],
              },
            ],
          },
          { type: 'boolean', name: 'draft', label: 'ฉบับร่าง (ซ่อนจากเว็บ)' },
          { type: 'rich-text', name: 'body', label: 'เนื้อหา', isBody: true },
        ],
      },
      {
        name: 'promo',
        label: 'โปรโมตหน้าแรก',
        path: 'src/data/promo',
        format: 'json',
        ui: { allowedActions: { create: false, delete: false } },
        fields: [
          {
            type: 'object',
            name: 'items',
            label: 'งาน หลักสูตร หรือโปรโมชัน (หน้าแรกวน 3 รายการแรก อันละ 15 วินาที)',
            list: true,
            ui: { itemProps: (i) => ({ label: i?.title || 'รายการ' }) },
            fields: [
              { type: 'string', name: 'kind', label: 'ประเภท เช่น งานอีเวนต์ หลักสูตร โปรโมชัน', required: true },
              { type: 'string', name: 'title', label: 'ชื่อ', required: true },
              { type: 'string', name: 'detail', label: 'วันที่และสถานที่ (ถ้ามี)' },
              { type: 'image', name: 'poster', label: 'โปสเตอร์สำเร็จรูป 1200x800 (ถ้ามี จะแสดงเต็มช่อง)' },
              { type: 'image', name: 'image', label: 'รูปประกอบ (ใช้เมื่อไม่มีโปสเตอร์)' },
              { type: 'string', name: 'url', label: 'ลิงก์ (บทความในเว็บหรือเว็บอื่น)', required: true },
              { type: 'datetime', name: 'showUntil', label: 'แสดงถึงวันที่ (ซ่อนเองเมื่อเลยกำหนด)' },
              { type: 'boolean', name: 'active', label: 'แสดงบนหน้าแรก' },
            ],
          },
        ],
      },
    ],
  },
});
