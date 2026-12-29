// How a story is told. The same three words are used on the news shelf, on the AI's angles and in what the AI is asked to write.
export const FORMS = {
  news: { n: 'รายงานข่าว', d: 'สรุปว่าเกิดอะไรขึ้น ตัวเลขสำคัญ และที่มา ไม่ใส่ความเห็น' },
  story: { n: 'เล่าเรื่อง', d: 'เล่าผ่านคนหรือแบรนด์ ให้เห็นลำดับเหตุการณ์และสิ่งที่ร้านเอาไปใช้ได้' },
  view: { n: 'บทวิเคราะห์', d: 'อธิบายว่าทำไม และหมายความว่าอะไรกับเจ้าของร้าน แยกข้อเท็จจริงออกจากความเห็นให้ชัด' },
};
/** The scout's own style letters (TPG-AGENT-01, section 8) in those words. */
export const STYLES = { A: ['view', 'ตั้งคำถาม'], B: ['view', 'เจาะตัวเลข'], C: ['story', ''], D: ['view', 'เปรียบเทียบ'], E: ['story', 'คุยสบาย ๆ'], F: ['view', 'มุมเห็นต่าง'] };
export const formOf = v => Object.hasOwn(FORMS, v) ? v : '';
export const formName = (form, sub) => FORMS[form] ? FORMS[form].n + (sub ? ' · ' + sub : '') : '';
