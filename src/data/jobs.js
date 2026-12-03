// Dữ liệu việc làm của KJT — trung tâm giới thiệu việc làm quảng bá đơn tuyển cho các công ty đối tác.
//
// Mỗi việc có:
//   type     'short' (ngắn hạn, vài tuần) | 'long' (dài hạn, vài tháng đến 1 năm)
//   termDays thời hạn hợp đồng (ngày)
//   salary   lương mỗi ca (WCC)
//   degree   bằng cấp tối thiểu (khóa trong src/data/education.js), null = không yêu cầu bằng
//   exp      kinh nghiệm tối thiểu (tổng số ca đã làm)
//   fee      phí hồ sơ nộp cho KJT khi ứng tuyển
//   bonus    thưởng khi hoàn thành hợp đồng (đủ số ca tối thiểu)
// Thêm công ty hoặc việc mới chỉ cần thêm vào hai mảng dưới đây.
//
// Lưu ý: công việc không yêu cầu bằng (degree = null) được đặt lên đầu danh sách để người chơi dễ tìm.

const COMPANIES = [
  { key: 'luagao', name: 'Lúa Gạo VinaRice', emoji: '🌾', industry: 'Nông sản', desc: 'Tập đoàn VinaFTY — xay xát, đóng gói và xuất khẩu gạo.' },
  { key: 'thuysan', name: 'JinFPS', emoji: '🐟', industry: 'Chế biến thủy sản', desc: 'Tập đoàn VinaFTY — chế biến cá tra, tôm đông lạnh xuất khẩu.' },
  { key: 'detmay', name: 'Tập Đoàn Công Nghiệp Thủ Công Tây Tạng', emoji: '🧵', industry: 'Dệt may', desc: 'May mặc thủ công và công nghiệp.' },
  { key: 'caphe', name: 'CFFood', emoji: '☕', industry: 'Đồ uống', desc: 'Tập đoàn VinaFTY — chuỗi quán cà phê và thức ăn nhanh.' },
  { key: 'xaydung', name: 'Tập đoàn xây dựng Thạnh Thế', emoji: '🏗️', industry: 'Xây dựng', desc: 'Thi công cầu, đường và công trình dân dụng.' },
  { key: 'nganhang', name: 'BankVina', emoji: '🏦', industry: 'Tài chính', desc: 'Ngân hàng thương mại.' },
  { key: 'benhvien', name: 'Bệnh Viện Dương 1', emoji: '🏥', industry: 'Y tế', desc: 'Số la mã — khám và điều trị đa khoa.' },
  { key: 'truong', name: 'Trường liên cấp Bình Thành Tây Lạc', emoji: '🏫', industry: 'Giáo dục', desc: 'Trường liên cấp từ tiểu học đến THPT.' },
  { key: 'congnghe', name: 'Tập đoàn đa quốc gia FPC — Chi nhánh Khu công nghiệp công nghệ cao FPC', emoji: '💻', industry: 'Phần mềm', desc: 'Phát triển phần mềm và dịch vụ số.' },
  { key: 'vantai', name: 'Vận Tải Công minh', emoji: '🚢', industry: 'Logistics', desc: 'Vận chuyển hàng hóa đường thủy.' },
  { key: 'khachsan', name: 'Mường Thanh', emoji: '🏨', industry: 'Du lịch', desc: 'Khách sạn và dịch vụ du lịch.' },
  { key: 'dienmay', name: 'Điện máy Hồng hà', emoji: '📺', industry: 'Bán lẻ', desc: 'Chuỗi cửa hàng điện máy.' },
  { key: 'llk', name: 'Công ty LLK', emoji: '🏪', industry: 'Bán lẻ', desc: 'Công ty vô danh — thu ngân và dịch vụ bán lẻ.' },
];

const JOBS = [
  // ========== Việc ngắn hạn KHÔNG yêu cầu bằng cấp (đặt lên đầu để dễ tìm) ==========

  // Tập Đoàn Công Nghiệp Thủ Công Tây Tạng
  { key: 'detmay_thucong', company: 'detmay', title: 'Dệt mai thủ công nghiệp gian gian', type: 'short', termDays: 14, salary: 110, degree: null, exp: 0, fee: 0, bonus: 300, desc: 'Dệt may thủ công tại xưởng gia gian, không yêu cầu bằng cấp.' },

  // Tập đoàn đa quốc gia FPC — CCD Công nghiệp
  { key: 'fpc_vit', company: 'congnghe', title: 'Bắt óc vít linh kiện', type: 'short', termDays: 21, salary: 140, degree: null, exp: 0, fee: 0, bonus: 400, desc: 'Lắp ráp và bắt óc vít linh kiện tại Khu công nghiệp công nghệ cao FPC, không yêu cầu bằng cấp.' },

  // Công ty LLK (vô danh)
  { key: 'llk_thungan', company: 'llk', title: 'Thu ngân', type: 'short', termDays: 7, salary: 120, degree: null, exp: 0, fee: 0, bonus: 250, desc: 'Làm thu ngân tại công ty LLK, không yêu cầu bằng cấp.' },
  { key: 'llk_khohang', company: 'llk', title: 'Nhân viên kho hàng', type: 'short', termDays: 7, salary: 110, degree: null, exp: 0, fee: 0, bonus: 250, desc: 'Sắp xếp hàng hóa trong kho tại Công ty LLK, không yêu cầu bằng cấp.' },

  // Lúa Gạo VinaRice
  { key: 'luagao_tukho', company: 'luagao', title: 'Thủ kho gạo', type: 'short', termDays: 10, salary: 130, degree: null, exp: 0, fee: 0, bonus: 350, desc: 'Nhập xuất kho gạo tại Lúa Gạo VinaRice, không yêu cầu bằng cấp.' },

  // JinFPS
  { key: 'thuysan_donglop', company: 'thuysan', title: 'Đóng lốp thủy sản', type: 'short', termDays: 14, salary: 140, degree: null, exp: 0, fee: 0, bonus: 450, desc: 'Đóng lốp và đóng gói sản phẩm thủy sản tại JinFPS, không yêu cầu bằng cấp.' },

  // CFFood
  { key: 'caphe_shipper', company: 'caphe', title: 'Shipper giao hàng', type: 'short', termDays: 7, salary: 110, degree: null, exp: 0, fee: 0, bonus: 300, desc: 'Giao hàng thức ăn và đồ uống cho CFFood, không yêu cầu bằng cấp.' },

  // Tập đoàn xây dựng Thạnh Thế
  { key: 'xaydung_vattu', company: 'xaydung', title: 'Nhân viên kho vật tư', type: 'short', termDays: 14, salary: 150, degree: null, exp: 0, fee: 0, bonus: 500, desc: 'Quản lý và phân phối vật tư xây dựng tại Tập đoàn Thạnh Thế, không yêu cầu bằng cấp.' },

  // Vận Tải Công minh
  { key: 'vantai_laitai', company: 'vantai', title: 'Lái tải nội bộ', type: 'short', termDays: 10, salary: 160, degree: null, exp: 0, fee: 0, bonus: 500, desc: 'Lái xe tải nội bộ cho Vận Tải Công minh, không yêu cầu bằng cấp.' },

  // Mường Thanh
  { key: 'khachsan_dauphong', company: 'khachsan', title: 'Nhân viên đậu phòng', type: 'short', termDays: 14, salary: 130, degree: null, exp: 0, fee: 0, bonus: 400, desc: 'Đậu xe và chào đón khách hàng tại Mường Thanh, không yêu cầu bằng cấp.' },

  // Điện máy Hồng hà
  { key: 'dienmay_giaohang', company: 'dienmay', title: 'Nhân viên giao hàng', type: 'short', termDays: 14, salary: 140, degree: null, exp: 0, fee: 0, bonus: 400, desc: 'Giao hàng thiết bị điện máy cho Điện máy Hồng hà, không yêu cầu bằng cấp.' },

  // ========== Việc yêu cầu bằng cấp ==========

  // Lúa Gạo VinaRice
  { key: 'luagao_donggoi', company: 'luagao', title: 'Công nhân đóng gói', type: 'short', termDays: 14, salary: 120, degree: 'tieu_hoc', exp: 0, fee: 50, bonus: 400, desc: 'Đóng gói gạo thành phẩm theo ca.' },
  { key: 'luagao_kiemhang', company: 'luagao', title: 'Kiểm hàng nông sản', type: 'long', termDays: 180, salary: 200, degree: 'thcs', exp: 10, fee: 100, bonus: 4000, desc: 'Kiểm tra chất lượng và số lượng gạo nhập kho.' },

  // JinFPS
  { key: 'thuysan_soche', company: 'thuysan', title: 'Sơ chế thủy sản', type: 'short', termDays: 21, salary: 150, degree: 'tieu_hoc', exp: 0, fee: 50, bonus: 500, desc: 'Làm sạch, cắt và phân loại cá, tôm.' },
  { key: 'thuysan_qc', company: 'thuysan', title: 'Kỹ thuật viên QC', type: 'long', termDays: 365, salary: 450, degree: 'cao_dang', exp: 40, fee: 300, bonus: 9000, desc: 'Kiểm soát chất lượng sản phẩm đông lạnh.' },

  // Tập Đoàn Công Nghiệp Thủ Công Tây Tạng
  { key: 'detmay_thomay', company: 'detmay', title: 'Thợ may', type: 'short', termDays: 28, salary: 180, degree: 'tieu_hoc', exp: 5, fee: 50, bonus: 600, desc: 'May ráp sản phẩm theo chuyền.' },
  { key: 'detmay_thietke', company: 'detmay', title: 'Thiết kế mẫu', type: 'long', termDays: 270, salary: 600, degree: 'cao_dang', exp: 60, fee: 300, bonus: 12000, desc: 'Thiết kế mẫu trang phục mới.' },

  // CFFood
  { key: 'caphe_phucvu', company: 'caphe', title: 'Phục vụ quán', type: 'short', termDays: 7, salary: 100, degree: 'tieu_hoc', exp: 0, fee: 0, bonus: 300, desc: 'Pha chế và phục vụ khách.' },
  { key: 'caphe_quanly', company: 'caphe', title: 'Quản lý quán', type: 'long', termDays: 180, salary: 380, degree: 'thpt', exp: 30, fee: 150, bonus: 7600, desc: 'Quản lý nhân sự, doanh thu và kho.' },

  // Tập đoàn xây dựng Thạnh Thế
  { key: 'xaydung_phuho', company: 'xaydung', title: 'Phụ hồ', type: 'short', termDays: 14, salary: 160, degree: 'tieu_hoc', exp: 0, fee: 50, bonus: 500, desc: 'Hỗ trợ thợ chính tại công trường.' },
  { key: 'xaydung_giamsat', company: 'xaydung', title: 'Kỹ sư giám sát', type: 'long', termDays: 365, salary: 1100, degree: 'dai_hoc', exp: 80, fee: 500, bonus: 22000, desc: 'Giám sát tiến độ và chất lượng thi công.' },

  // BankVina
  { key: 'nganhang_giaodich', company: 'nganhang', title: 'Giao dịch viên', type: 'short', termDays: 28, salary: 500, degree: 'cao_dang', exp: 20, fee: 300, bonus: 1500, desc: 'Tiếp nhận và xử lý giao dịch của khách.' },
  { key: 'nganhang_rui_ro', company: 'nganhang', title: 'Quản trị rủi ro', type: 'long', termDays: 365, salary: 1800, degree: 'dai_hoc', exp: 120, fee: 800, bonus: 36000, desc: 'Phân tích và kiểm soát rủi ro tín dụng.' },

  // Bệnh Viện Dương 1
  { key: 'benhvien_hoily', company: 'benhvien', title: 'Hộ lý', type: 'short', termDays: 21, salary: 220, degree: 'thcs', exp: 0, fee: 100, bonus: 600, desc: 'Chăm sóc và hỗ trợ bệnh nhân.' },
  { key: 'benhvien_bacsi', company: 'benhvien', title: 'Bác sĩ đa khoa', type: 'long', termDays: 365, salary: 2000, degree: 'dai_hoc', exp: 100, fee: 800, bonus: 40000, desc: 'Khám và điều trị bệnh nhân.' },

  // Trường liên cấp Bình Thành Tây Lạc
  { key: 'truong_baomau', company: 'truong', title: 'Bảo mẫu', type: 'short', termDays: 14, salary: 200, degree: 'thcs', exp: 0, fee: 100, bonus: 500, desc: 'Chăm sóc học sinh tiểu học.' },
  { key: 'truong_giaovien', company: 'truong', title: 'Giáo viên', type: 'long', termDays: 270, salary: 900, degree: 'dai_hoc', exp: 50, fee: 500, bonus: 18000, desc: 'Giảng dạy và chấm bài.' },

  // Tập đoàn đa quốc gia FPC
  { key: 'congnghe_tester', company: 'congnghe', title: 'Kiểm thử phần mềm', type: 'short', termDays: 28, salary: 600, degree: 'cao_dang', exp: 20, fee: 300, bonus: 2000, desc: 'Viết và chạy kiểm thử cho sản phẩm.' },
  { key: 'congnghe_kientruc', company: 'congnghe', title: 'Kiến trúc sư hệ thống', type: 'long', termDays: 365, salary: 2600, degree: 'thac_si', exp: 150, fee: 1000, bonus: 52000, desc: 'Thiết kế kiến trúc hệ thống phần mềm.' },
  { key: 'congnghe_nghiencuu', company: 'congnghe', title: 'Nghiên cứu AI', type: 'long', termDays: 365, salary: 3500, degree: 'tien_si', exp: 200, fee: 1500, bonus: 70000, desc: 'Nghiên cứu và phát triển mô hình AI.' },

  // Vận Tải Công minh
  { key: 'vantai_bocxep', company: 'vantai', title: 'Bốc xếp hàng', type: 'short', termDays: 7, salary: 130, degree: 'tieu_hoc', exp: 0, fee: 50, bonus: 400, desc: 'Bốc xếp hàng hóa lên xuồng, tàu.' },
  { key: 'vantai_dieuhanh', company: 'vantai', title: 'Điều hành vận tải', type: 'long', termDays: 180, salary: 420, degree: 'thpt', exp: 40, fee: 200, bonus: 8400, desc: 'Điều phối tàu, xuồng và lịch giao hàng.' },

  // Mường Thanh
  { key: 'khachsan_buongphong', company: 'khachsan', title: 'Nhân viên buồng phòng', type: 'short', termDays: 21, salary: 170, degree: 'tieu_hoc', exp: 0, fee: 50, bonus: 500, desc: 'Dọn dẹp và chuẩn bị phòng.' },
  { key: 'khachsan_letan', company: 'khachsan', title: 'Quản lý lễ tân', type: 'long', termDays: 270, salary: 650, degree: 'cao_dang', exp: 60, fee: 300, bonus: 13000, desc: 'Quản lý đặt phòng và lễ tân.' },

  // Điện máy Hồng hà
  { key: 'dienmay_banhang', company: 'dienmay', title: 'Nhân viên bán hàng', type: 'short', termDays: 14, salary: 190, degree: 'thcs', exp: 0, fee: 50, bonus: 500, desc: 'Tư vấn và bán thiết bị điện máy.' },
  { key: 'dienmay_kythuat', company: 'dienmay', title: 'Kỹ thuật viên sửa chữa', type: 'long', termDays: 180, salary: 400, degree: 'thpt', exp: 30, fee: 150, bonus: 8000, desc: 'Sửa chữa và bảo hành thiết bị.' },
];

const COMPANY_BY_KEY = new Map(COMPANIES.map((c) => [c.key, c]));
const JOB_BY_KEY = new Map(JOBS.map((j) => [j.key, j]));

const jobsOf = (companyKey) => JOBS.filter((j) => j.company === companyKey);

const typeLabel = (job) => (job.type === 'short' ? 'Ngắn hạn' : 'Dài hạn');

/** 14 -> "2 tuần", 180 -> "6 tháng", 365 -> "1 năm" */
function termLabel(job) {
  const d = job.termDays;
  if (d % 365 === 0) return `${d / 365} năm`;
  if (d % 30 === 0) return `${d / 30} tháng`;
  if (d % 7 === 0) return `${d / 7} tuần`;
  return `${d} ngày`;
}

/** "Lúa Gạo VinaRice — Công nhân đóng gói" */
const jobLabel = (job) => `${COMPANY_BY_KEY.get(job.company)?.name || job.company} — ${job.title}`;

/** Tên hiển thị trong danh sách chọn việc (giới hạn 100 ký tự của Discord) */
const jobChoiceName = (job) => {
  const degreeTag = job.degree ? `• ${degreeName(job.degree)}` : '🆓 Không yêu cầu bằng';
  return `${jobLabel(job)} — ${degreeTag} (${typeLabel(job).toLowerCase()})`.slice(0, 100);
};

/** Tên bằng cấp ngắn (dùng trong bảng) */
function degreeName(key) {
  return DEGREE_SHORT[key] || key;
}

/** Bỏ dấu và đưa về chữ thường để tìm kiếm không phân biệt dấu */
const fold = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

// Map bằng cấp ngắn cho hiển thị (không cần import education.js để tránh tròn dependencies)
const DEGREE_SHORT = {
  tieu_hoc: 'Tiểu học',
  thcs: 'THCS',
  thpt: 'THPT',
  cao_dang: 'Cao đẳng',
  dai_hoc: 'Đại học',
  thac_si: 'Thạc sĩ',
  tien_si: 'Tiến sĩ',
};

module.exports = {
  COMPANIES,
  JOBS,
  COMPANY_BY_KEY,
  JOB_BY_KEY,
  jobsOf,
  typeLabel,
  termLabel,
  jobLabel,
  jobChoiceName,
  fold,
  degreeName,
  DEGREE_SHORT,
};
