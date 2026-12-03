// Bằng cấp mà người chơi phải học và thi để ứng tuyển việc làm.
// Thứ tự trong mảng là thứ tự bắt buộc: phải có bằng cấp trước mới được học bằng sau.
// Chỉnh số buổi học, học phí, lệ phí thi và bộ câu hỏi tại đây.

const DEGREES = [
  {
    key: 'tieu_hoc',
    name: 'Tiểu học',
    short: 'Tiểu học',
    emoji: '🎒',
    sessions: 6,
    tuition: 50,
    examFee: 200,
    desc: 'Bằng tốt nghiệp tiểu học.',
  },
  {
    key: 'thcs',
    name: 'Trung học cơ sở',
    short: 'THCS',
    emoji: '📘',
    sessions: 10,
    tuition: 100,
    examFee: 500,
    desc: 'Bằng tốt nghiệp trung học cơ sở.',
  },
  {
    key: 'thpt',
    name: 'Trung học phổ thông',
    short: 'THPT',
    emoji: '📗',
    sessions: 16,
    tuition: 200,
    examFee: 1000,
    desc: 'Bằng tốt nghiệp trung học phổ thông.',
  },
  {
    key: 'cao_dang',
    name: 'Cao đẳng',
    short: 'Cao đẳng',
    emoji: '🎓',
    sessions: 24,
    tuition: 400,
    examFee: 2000,
    desc: 'Bằng tốt nghiệp cao đẳng.',
  },
  {
    key: 'dai_hoc',
    name: 'Đại học',
    short: 'Đại học',
    emoji: '🏛️',
    sessions: 36,
    tuition: 700,
    examFee: 4000,
    desc: 'Bằng tốt nghiệp đại học.',
  },
  {
    key: 'thac_si',
    name: 'Thạc sĩ',
    short: 'Thạc sĩ',
    emoji: '📜',
    sessions: 54,
    tuition: 1200,
    examFee: 8000,
    desc: 'Bằng thạc sĩ.',
  },
  {
    key: 'tien_si',
    name: 'Tiến sĩ',
    short: 'Tiến sĩ',
    emoji: '🧠',
    sessions: 80,
    tuition: 2000,
    examFee: 15000,
    desc: 'Bằng tiến sĩ.',
  },
];

const DEGREE_BY_KEY = new Map(DEGREES.map((d, i) => [d.key, { ...d, rank: i + 1 }]));

/** Bậc của bằng (1 = tiểu học ... 7 = tiến sĩ), 0 nếu không có */
const rankOf = (key) => DEGREE_BY_KEY.get(key)?.rank || 0;

/** Bằng cấp phải có trước khi học bằng này (null nếu là bằng đầu tiên) */
const prevDegree = (key) => {
  const i = DEGREES.findIndex((d) => d.key === key);
  return i > 0 ? DEGREES[i - 1] : null;
};

// Ngân hàng câu hỏi: mỗi câu có 4 lựa chọn, `c` là vị trí đáp án đúng (0-3).
const QUESTIONS = {
  tieu_hoc: [
    { q: '1 + 2 + 3 + 4 bằng bao nhiêu?', a: ['8', '9', '10', '12'], c: 2 },
    { q: 'Số liền sau của số 99 là số nào?', a: ['98', '100', '101', '90'], c: 1 },
    { q: 'Một tuần có mấy ngày?', a: ['5 ngày', '6 ngày', '7 ngày', '8 ngày'], c: 2 },
    { q: 'Thủ đô của Việt Nam là thành phố nào?', a: ['Hải Phòng', 'Đà Nẵng', 'Hà Nội', 'Cần Thơ'], c: 2 },
    { q: '5 × 6 bằng bao nhiêu?', a: ['25', '30', '35', '36'], c: 1 },
    { q: 'Ở điều kiện bình thường, nước sôi ở nhiệt độ bao nhiêu độ C?', a: ['50', '90', '100', '120'], c: 2 },
    { q: 'Hình vuông có mấy cạnh?', a: ['3', '4', '5', '6'], c: 1 },
    { q: 'Từ nào viết đúng chính tả?', a: ['học xinh', 'học sinh', 'học sình', 'học sin'], c: 1 },
    { q: 'Một giờ có bao nhiêu phút?', a: ['30', '45', '60', '100'], c: 2 },
    { q: 'Con vật nào sau đây sống dưới nước?', a: ['Chó', 'Cá', 'Gà', 'Mèo'], c: 1 },
    { q: '100 − 45 bằng bao nhiêu?', a: ['45', '55', '65', '35'], c: 1 },
    { q: 'Mặt Trời mọc ở hướng nào?', a: ['Tây', 'Đông', 'Nam', 'Bắc'], c: 1 },
  ],

  thcs: [
    { q: '25% của 200 là bao nhiêu?', a: ['25', '40', '50', '75'], c: 2 },
    { q: 'Đỉnh núi cao nhất Việt Nam là đỉnh nào?', a: ['Phan Xi Păng', 'Bạch Mã', 'Tây Côn Lĩnh', 'Chư Yang Sin'], c: 0 },
    { q: 'Hai Bà Trưng khởi nghĩa chống quân xâm lược nào?', a: ['Quân Hán', 'Quân Tống', 'Quân Nguyên', 'Quân Thanh'], c: 0 },
    { q: 'Số nào sau đây là số nguyên tố?', a: ['9', '15', '13', '21'], c: 2 },
    { q: 'Đơn vị đo cường độ dòng điện là gì?', a: ['Vôn (V)', 'Ampe (A)', 'Ôm (Ω)', 'Oát (W)'], c: 1 },
    { q: 'Khí nào chiếm khoảng 78% thể tích không khí?', a: ['Oxi', 'Nitơ', 'Cacbonic', 'Hiđro'], c: 1 },
    { q: 'Giá trị của x trong phương trình 3x − 6 = 0 là bao nhiêu?', a: ['1', '2', '3', '6'], c: 1 },
    { q: 'Từ "beautiful" trong tiếng Anh nghĩa là gì?', a: ['xấu', 'đẹp', 'to', 'nhỏ'], c: 1 },
    { q: 'Châu lục nào có diện tích lớn nhất?', a: ['Châu Phi', 'Châu Á', 'Châu Âu', 'Châu Đại Dương'], c: 1 },
    { q: 'Hợp chất H2O là gì?', a: ['Muối', 'Nước', 'Khí cacbonic', 'Đường'], c: 1 },
    { q: 'Tam giác có ba cạnh bằng nhau gọi là tam giác gì?', a: ['Tam giác cân', 'Tam giác đều', 'Tam giác vuông', 'Tam giác tù'], c: 1 },
    { q: 'Một năm nhuận có bao nhiêu ngày?', a: ['365', '366', '364', '360'], c: 1 },
  ],

  thpt: [
    { q: 'Nghiệm của phương trình x² − 5x + 6 = 0 là gì?', a: ['x = 1 và x = 6', 'x = 2 và x = 3', 'x = −2 và x = −3', 'x = 0 và x = 5'], c: 1 },
    { q: 'Tác phẩm "Truyện Kiều" do ai sáng tác?', a: ['Nguyễn Trãi', 'Nguyễn Du', 'Hồ Xuân Hương', 'Nguyễn Đình Chiểu'], c: 1 },
    { q: 'Theo định luật II Newton, lực F bằng gì?', a: ['m·a', 'm/a', 'a/m', 'm + a'], c: 0 },
    { q: 'Nguyên tố nào có ký hiệu hóa học là Fe?', a: ['Đồng', 'Sắt', 'Kẽm', 'Chì'], c: 1 },
    { q: 'Cách mạng tháng Tám năm 1945 diễn ra vào tháng mấy?', a: ['Tháng 3', 'Tháng 6', 'Tháng 8', 'Tháng 12'], c: 2 },
    { q: 'Trong tiếng Anh, thì quá khứ đơn của "go" là gì?', a: ['goed', 'went', 'gone', 'going'], c: 1 },
    { q: 'Đạo hàm của hàm số y = x² là gì?', a: ['x', '2x', 'x²', '2'], c: 1 },
    { q: 'Hình chóp có đáy là tam giác có mấy mặt bên?', a: ['2', '3', '4', '5'], c: 1 },
    { q: 'Quốc gia nào có diện tích lớn nhất thế giới?', a: ['Trung Quốc', 'Nga', 'Mỹ', 'Canada'], c: 1 },
    { q: 'Sóng âm không truyền được trong môi trường nào?', a: ['Không khí', 'Nước', 'Chân không', 'Thép'], c: 2 },
    { q: 'Tổng ba góc trong của một tam giác bằng bao nhiêu độ?', a: ['90', '180', '270', '360'], c: 1 },
    { q: 'Tác phẩm "Chí Phèo" của nhà văn nào?', a: ['Ngô Tất Tố', 'Nam Cao', 'Vũ Trọng Phụng', 'Tô Hoài'], c: 1 },
  ],

  cao_dang: [
    { q: 'Trong kế toán: Tài sản = Nợ phải trả + …?', a: ['Doanh thu', 'Vốn chủ sở hữu', 'Chi phí', 'Lợi nhuận'], c: 1 },
    { q: 'Cấu trúc dữ liệu nào hoạt động theo nguyên tắc "vào sau ra trước" (LIFO)?', a: ['Hàng đợi (queue)', 'Ngăn xếp (stack)', 'Mảng', 'Cây'], c: 1 },
    { q: 'HTTP là viết tắt của cụm từ nào?', a: ['HyperText Transfer Protocol', 'High Transfer Text Protocol', 'Hyperlink Text Transport Process', 'Host Transfer Type Protocol'], c: 0 },
    { q: 'Trong quản trị, mô hình SWOT gồm những yếu tố nào?', a: ['Sản phẩm, Giá, Địa điểm, Quảng bá', 'Điểm mạnh, Điểm yếu, Cơ hội, Thách thức', 'Kế hoạch, Tổ chức, Chỉ đạo, Kiểm tra', 'Con người, Tiền, Máy móc, Vật tư'], c: 1 },
    { q: 'Đơn vị đo lực trong hệ SI là gì?', a: ['Joule (J)', 'Newton (N)', 'Pascal (Pa)', 'Watt (W)'], c: 1 },
    { q: 'Trung bình cộng của dãy số 2, 4, 6, 8 là bao nhiêu?', a: ['4', '5', '6', '8'], c: 1 },
    { q: 'Phần mềm nào sau đây dùng để xử lý bảng tính?', a: ['Word', 'Excel', 'PowerPoint', 'Photoshop'], c: 1 },
    { q: 'Trong bán hàng, doanh thu bằng gì?', a: ['Giá bán × Số lượng', 'Giá vốn + Chi phí', 'Lợi nhuận − Chi phí', 'Số lượng ÷ Giá bán'], c: 0 },
    { q: 'Ngôn ngữ lập trình nào chạy trên trình duyệt web cùng với HTML và CSS?', a: ['Python', 'JavaScript', 'C++', 'Java'], c: 1 },
    { q: 'Trong y tế, huyết áp bình thường của người trưởng thành thường được coi là khoảng bao nhiêu?', a: ['80/120 mmHg', '120/80 mmHg', '150/100 mmHg', '200/150 mmHg'], c: 1 },
    { q: 'Trong kế toán, lợi nhuận gộp bằng doanh thu trừ đi khoản nào?', a: ['Giá vốn hàng bán', 'Chi phí quản lý', 'Thuế', 'Lương nhân viên'], c: 0 },
    { q: 'Trong cơ sở dữ liệu, khóa chính (primary key) dùng để làm gì?', a: ['Tăng tốc độ mạng', 'Định danh duy nhất mỗi bản ghi', 'Lưu trữ hình ảnh', 'Mã hóa dữ liệu'], c: 1 },
  ],

  dai_hoc: [
    { q: 'Độ phức tạp thời gian của thuật toán tìm kiếm nhị phân trên mảng đã sắp xếp là gì?', a: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'], c: 1 },
    { q: 'Trong kinh tế học, lạm phát là gì?', a: ['Sự tăng lên của mức giá chung theo thời gian', 'Sự sụt giảm của sản lượng', 'Sự tăng lên của tỷ giá', 'Sự sụt giảm của dân số'], c: 0 },
    { q: 'Giới hạn lim (x → 0) của sin(x)/x bằng bao nhiêu?', a: ['0', '1', 'Vô cực', 'Không tồn tại'], c: 1 },
    { q: 'Theo Bộ luật Dân sự Việt Nam, hợp đồng có hiệu lực từ thời điểm nào?', a: ['Từ thời điểm giao kết, trừ trường hợp có thỏa thuận hoặc pháp luật quy định khác', 'Chỉ khi đã công chứng', 'Khi bên mua đã thanh toán đủ', 'Sau 30 ngày kể từ ngày ký'], c: 0 },
    { q: 'Ở 25°C, pH của một dung dịch trung tính là bao nhiêu?', a: ['0', '7', '14', '10'], c: 1 },
    { q: 'Thuật toán sắp xếp nào luôn có độ phức tạp O(n log n) trong mọi trường hợp?', a: ['Sắp xếp nổi bọt', 'Sắp xếp chèn', 'Sắp xếp trộn (merge sort)', 'Sắp xếp chọn'], c: 2 },
    { q: 'Trong quản lý dự án, đường găng (critical path) là gì?', a: ['Chuỗi công việc dài nhất quyết định thời gian hoàn thành dự án', 'Công việc có chi phí thấp nhất', 'Công việc có nhiều người tham gia nhất', 'Công việc được giao cho nhà thầu'], c: 0 },
    { q: 'Trong thống kê, p-value nhỏ hơn 0,05 thường được hiểu là gì?', a: ['Chắc chắn giả thuyết không sai', 'Có bằng chứng thống kê để bác bỏ giả thuyết không', 'Không có sự khác biệt nào giữa các nhóm', 'Mẫu nghiên cứu quá nhỏ'], c: 1 },
    { q: 'Tích phân ∫ 2x dx bằng gì?', a: ['x² + C', '2x² + C', 'x + C', '2 + C'], c: 0 },
    { q: 'Giao thức nào dùng để truyền tải trang web có mã hóa?', a: ['FTP', 'HTTP', 'HTTPS', 'SMTP'], c: 2 },
    { q: 'Trong tài chính, NPV là viết tắt của cụm từ nào?', a: ['Net Present Value', 'New Product Version', 'National Payment Visa', 'Net Profit Volume'], c: 0 },
    { q: 'Nguyên lý Pareto (quy tắc 80/20) nói rằng khoảng 80% kết quả đến từ khoảng bao nhiêu phần trăm nguyên nhân?', a: ['50%', '20%', '80%', '10%'], c: 1 },
  ],

  thac_si: [
    { q: 'Trong phương pháp nghiên cứu, "giả thuyết không" (null hypothesis) thường được ký hiệu là gì?', a: ['H1', 'H0', 'H2', 'Hn'], c: 1 },
    { q: 'Sai số chuẩn của trung bình mẫu tỉ lệ nghịch với căn bậc hai của đại lượng nào?', a: ['Cỡ mẫu (n)', 'Phương sai', 'Độ lệch chuẩn', 'Bậc tự do'], c: 0 },
    { q: 'Trong nghiên cứu định tính, phỏng vấn sâu nhằm mục đích chính là gì?', a: ['Đo lường định lượng chính xác', 'Khai thác chiều sâu trải nghiệm và quan điểm của người tham gia', 'Kiểm định giả thuyết thống kê', 'Tính toán cỡ mẫu'], c: 1 },
    { q: 'Hệ số tương quan Pearson có giá trị nằm trong khoảng nào?', a: ['Từ 0 đến 1', 'Từ −1 đến 1', 'Từ −∞ đến +∞', 'Từ 0 đến 100'], c: 1 },
    { q: 'Trong quản trị sản xuất, mô hình 5S gồm: Sàng lọc, Sắp xếp, Sạch sẽ, Săn sóc và gì?', a: ['Sẵn sàng', 'Sáng tạo', 'Số hóa', 'Sức bền'], c: 0 },
    { q: 'Việc sao chép công trình của người khác mà không ghi nhận nguồn gốc gọi là gì?', a: ['Trích dẫn chéo', 'Đạo văn (plagiarism)', 'Bình duyệt', 'Tổng quan tài liệu'], c: 1 },
    { q: 'Phân tích hồi quy tuyến tính dùng để làm gì?', a: ['Mô hình hóa mối quan hệ giữa biến phụ thuộc và các biến độc lập', 'Phân loại văn bản tự động', 'Tối ưu hóa lịch sản xuất', 'Mã hóa dữ liệu'], c: 0 },
    { q: 'Trong quản lý chất lượng, chu trình PDCA gồm các bước nào?', a: ['Plan – Do – Check – Act', 'Prepare – Design – Control – Assess', 'Plan – Decide – Create – Approve', 'Process – Data – Cost – Audit'], c: 0 },
    { q: 'Phân phối chuẩn (normal distribution) có dạng hình gì?', a: ['Hình chuông đối xứng', 'Hình chữ nhật', 'Hình tam giác lệch phải', 'Hình parabol'], c: 0 },
    { q: 'Tổng quan tài liệu (literature review) nhằm mục đích gì?', a: ['Xác định khoảng trống nghiên cứu và cơ sở lý thuyết', 'Thay thế việc thu thập dữ liệu', 'Tăng số lượng người tham gia', 'Rút ngắn thời gian viết bài'], c: 0 },
    { q: 'Trong kinh tế lượng, hiện tượng đa cộng tuyến xảy ra khi nào?', a: ['Các biến độc lập có tương quan cao với nhau', 'Biến phụ thuộc không có phương sai', 'Mẫu nghiên cứu quá lớn', 'Dữ liệu bị thiếu hoàn toàn'], c: 0 },
    { q: 'Mô hình năng lực (competency model) trong quản trị nhân sự gồm những thành phần nào?', a: ['Kiến thức, kỹ năng, thái độ và động cơ', 'Lương, thưởng, phúc lợi', 'Tuyển dụng, đào tạo, sa thải', 'Kế hoạch, ngân sách, báo cáo'], c: 0 },
  ],

  tien_si: [
    { q: 'Theo Karl Popper, "tính khả kiểm" (falsifiability) là tiêu chí để phân biệt điều gì?', a: ['Khoa học với phi khoa học', 'Đúng với sai', 'Định lượng với định tính', 'Lý thuyết với thực tiễn'], c: 0 },
    { q: 'Cách diễn giải đúng về "khoảng tin cậy 95%" trong thống kê suy luận là gì?', a: ['Xác suất 95% tham số thật nằm trong khoảng này', 'Nếu lặp lại quy trình lấy mẫu nhiều lần, khoảng 95% các khoảng tính được sẽ chứa tham số thật', '95% dữ liệu nằm trong khoảng này', 'Mẫu đại diện cho 95% tổng thể'], c: 1 },
    { q: 'Trong nghiên cứu thực nghiệm, "tính giá trị nội tại" (internal validity) liên quan đến điều gì?', a: ['Khả năng tổng quát hóa kết quả sang bối cảnh khác', 'Việc kết luận nhân quả có bị nhiễu bởi yếu tố khác không', 'Độ tin cậy của công cụ đo', 'Tính đạo đức của nghiên cứu'], c: 1 },
    { q: 'Phân tích nhân tố khám phá (EFA) thường dùng để làm gì?', a: ['Xác định cấu trúc tiềm ẩn của tập biến quan sát', 'Dự báo biến phụ thuộc', 'Kiểm định sự khác biệt giữa hai nhóm', 'Ước lượng tác động nhân quả'], c: 0 },
    { q: 'Trong mô hình phương trình cấu trúc (SEM), chỉ số nào thường dùng để đánh giá mức độ phù hợp của mô hình với dữ liệu?', a: ['RMSEA', "Cronbach's alpha", 'VIF', 'KMO'], c: 0 },
    { q: '"Tính tái lập" (reproducibility) trong khoa học nghĩa là gì?', a: ['Khả năng người khác lặp lại nghiên cứu với cùng dữ liệu và phương pháp để thu được kết quả tương tự', 'Khả năng công bố một bài báo nhiều lần', 'Khả năng dùng lại bộ câu hỏi khảo sát', 'Khả năng lưu trữ dữ liệu lâu dài'], c: 0 },
    { q: 'Trong học máy, hiện tượng "quá khớp" (overfitting) xảy ra khi nào?', a: ['Mô hình quá đơn giản', 'Mô hình học quá sát dữ liệu huấn luyện và kém tổng quát hóa trên dữ liệu mới', 'Thuật toán không hội tụ', 'Dữ liệu huấn luyện có quá nhiều nhãn'], c: 1 },
    { q: 'Trong nghiên cứu định lượng, cỡ mẫu tối thiểu thường được xác định dựa trên những yếu tố nào?', a: ['Mức ý nghĩa, lực thống kê và kích thước hiệu ứng mong đợi', 'Số trang của báo cáo', 'Ngân sách nghiên cứu', 'Thời gian phỏng vấn'], c: 0 },
    { q: 'Thông tin bất đối xứng trên thị trường dẫn đến hai vấn đề nổi bật nào?', a: ['Lựa chọn ngược và rủi ro đạo đức', 'Lạm phát và thất nghiệp', 'Cạnh tranh hoàn hảo', 'Tăng trưởng bền vững'], c: 0 },
    { q: 'Suy luận quy nạp (induction) đi từ đâu đến đâu?', a: ['Từ quan sát cụ thể đến khái quát hóa tổng quát', 'Từ lý thuyết tổng quát đến trường hợp cụ thể', 'Từ giả thuyết đến tiên đề', 'Từ kết luận đến tiền đề'], c: 0 },
    { q: 'Khung "Triple Bottom Line" đề cập đến ba khía cạnh nào?', a: ['Kinh tế, xã hội, môi trường', 'Lợi nhuận, chi phí, doanh thu', 'Nhân sự, tài chính, marketing', 'Ngắn hạn, trung hạn, dài hạn'], c: 0 },
    { q: 'Trong thống kê Bayes, "prior" (phân phối tiên nghiệm) là gì?', a: ['Phân phối xác suất của tham số trước khi quan sát dữ liệu mới', 'Phân phối của dữ liệu sau khi ước lượng', 'Xác suất phạm sai lầm loại I', 'Khoảng tin cậy của trung bình mẫu'], c: 0 },
  ],
};

module.exports = { DEGREES, DEGREE_BY_KEY, QUESTIONS, rankOf, prevDegree };
