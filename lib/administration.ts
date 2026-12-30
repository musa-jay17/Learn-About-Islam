export type StaffMember = {
  name: string;
  role: string;
  area?: string;
  image?: string;
};

export const academicStaff: StaffMember[] = [
  { name:"Sheikh Fuhad Mohamed Bangura", role:"Programme Director", image:"/images/ceo-sheikh-fuhad.png" },
  { name:"Sheku Gibril Fofanah", role:"Head of Lecturers", area:"Fiqh, Arabic Language, Tafsir and Imla Wal-Khat", image:"/images/sheikh-gibril.png" },
  { name:"Yusu Kebbie", role:"Lecturer", area:"Hadith, Umdatul Ahkam and Arabic", image:"/images/staff/yusu-kebbie.jpg" },
  { name:"Alie Ibn Abdullah Jalloh", role:"Lecturer", area:"Nuurul Bayan and Qiraah", image:"/images/staff/alie-ibn-abdullah-jalloh.jpg" },
  { name:"Alieu Ibrahim Kamara", role:"Lecturer", area:"Tajwid and Quran", image:"/images/staff/alieu-ibrahim-kamara.jpg" },
  { name:"Alpha M. Bangura", role:"Lecturer", area:"Arabic Language", image:"/images/staff/alpha-m-bangura.jpg" },
  { name:"Hassan Alhassan Sesay", role:"Lecturer", area:"Quran", image:"/images/staff/hassan-alhassan-sesay.jpg" },
  { name:"Aminata Tamba Bangia", role:"Examination Officer", image:"/images/staff/aminata-tamba-bangia.jpg" },
];

export const administrativeStaff: StaffMember[] = [
  { name:"Alhassan Bakarr-Conteh", role:"Welfare Officer", image:"/images/staff/alhassan-bakarr-conteh.jpg" },
  { name:"Mariama Serray Conteh", role:"Resource Mobilisation and External Relations", image:"/images/staff/mariama-serray-conteh.jpg" },
  { name:"Mohamed Thoronka", role:"Estate Officer", image:"/images/staff/mohamed-thoronka.jpg" },
  { name:"Abubakarr Kpakima", role:"Public Relations Officer", image:"/images/staff/abubakarr-kpakima.jpg" },
  { name:"Alhaji Unisa Bangura", role:"Students Warden", image:"/images/staff/alhaji-unisa-bangura.jpg" },
  { name:"Musa Samura", role:"Students Affairs Officer", image:"/images/staff/musa-samura.jpg" },
  { name:"Haja Kadiatu Sesay", role:"Female Student Warden", image:"/images/staff/haja-kadiatu-sesay.jpg" },
  { name:"Alhaji Umar Jalloh", role:"Deputy Finance Officer", image:"/images/staff/alhaji-unaru-jalloh.jpg" },
];

export function initials(name:string) {
  return name.split(/\s+/).filter(part=>!/^sheikh$|^alhaji$|^haja$/i.test(part)).slice(0,2).map(part=>part[0]).join("").toUpperCase();
}
