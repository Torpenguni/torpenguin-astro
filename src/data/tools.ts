// Free tools for restaurant owners, shown in the homepage band and given in exchange for an email.
// To add one: put the file in public/downloads, then add an item here with its own `gate` id
// (the id is saved with each email, so we know which tool brought the person in).
export interface Tool {
  gate: string;
  title: string;
  ask: string; // the question the tool answers
  description: string;
  url: string;
  label: string;
  bill?: { head: string; rows: [string, string][]; total: string };
}

// Our own web apps, linked from the same band. `status` is what a visitor should know before clicking.
export const platforms = [
  {
    stage: 'กำลังจะเปิดร้าน',
    name: 'เจ๊งในกระดาษ',
    description: 'ลองคิดเงินลงทุน รายได้ และเวลาคืนทุนให้ครบก่อนเปิดจริง ใช้เวลาราว 30 นาที',
    status: 'รุ่นทดลอง ถ้ายังไม่มีรหัส สมัครเข้าคิวได้',
    cta: 'ลองคิดตัวเลข',
    url: 'https://jeng-nai-kradaat-production.up.railway.app/',
  },
  {
    stage: 'มีร้านแล้ว',
    name: 'Restaurant Health Check',
    description: 'บันทึกรายรับและต้นทุนของร้าน แล้วดูว่าสุขภาพธุรกิจเป็นยังไงเมื่อเทียบกับเกณฑ์',
    status: 'ต้องสมัครสมาชิกก่อนใช้',
    cta: 'เช็กสุขภาพร้าน',
    url: 'https://restaurant-health-check-production.up.railway.app/',
  },
];

export const tools: Tool[] = [
  {
    gate: 'cost-structure',
    title: 'ไฟล์คำนวณต้นทุนร้านอาหาร',
    ask: 'ขายดี แล้วเงินหายไปไหน',
    description: 'กรอกรายได้กับต้นทุนของเดือนนี้ ไฟล์คิดเป็น % ให้ทุกหมวด แล้วขึ้นสีบอกว่าตรงไหนปกติ ตรงไหนต้องรีบแก้',
    url: '/downloads/restaurant-cost-structure-template.xlsx',
    label: 'ขอไฟล์ฟรี',
    bill: {
      head: 'ต้นทุนควรอยู่ที่กี่ %',
      rows: [
        ['วัตถุดิบ', '30–35'],
        ['ค่าแรง', '15–20'],
        ['ค่าเช่า', '10–15'],
        ['น้ำ ไฟ แก๊ส', '2–5'],
        ['การตลาด', '2–5'],
        ['ส่วนกลาง', '3–5'],
      ],
      total: 'ร้านเราเหลือ',
    },
  },
];
