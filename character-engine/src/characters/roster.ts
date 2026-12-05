/** Kế hoạch 10 nhân vật cố định. Giai đoạn 1 chỉ hoàn thiện C01 (Hero); 9 nhân vật còn lại làm sau khi duyệt Hero. */
export interface RosterSlot {
  id: string;
  code: string;
  name: string;
  role: string;
}
export const ROSTER: RosterSlot[] = [
  { id: 'kit', code: 'C01', name: 'Kit', role: 'Hero · người dẫn chuyện tò mò' },
  { id: 'bo', code: 'C02', name: 'Bo', role: 'Bạn đồng hành, hỏi câu của khán giả' },
  { id: 'prof-ada', code: 'C03', name: 'Giáo sư Ada', role: 'Nhà khoa học / nhà phát minh' },
  { id: 'king-otto', code: 'C04', name: 'Vua Otto', role: 'Vua, quan chức, người quyền lực' },
  { id: 'slick', code: 'C05', name: 'Slick', role: 'Kẻ lừa đảo / thương nhân gian' },
  { id: 'mae', code: 'C06', name: 'Mae', role: 'Người lao động, công nhân, nông dân' },
  { id: 'doc-ivo', code: 'C07', name: 'Bác sĩ Ivo', role: 'Chuyên gia hay chế giễu (authority)' },
  { id: 'pip', code: 'C08', name: 'Pip', role: 'Đứa trẻ, người quan sát ngây thơ' },
  { id: 'sarge', code: 'C09', name: 'Sarge', role: 'Lính gác, cảnh sát, quân nhân' },
  { id: 'nana', code: 'C10', name: 'Bà Nana', role: 'Người già, dân làng, nhân chứng' },
];
