/************************************************************
 * SPEAKING AI – Backend (Google Apps Script, gắn với Google Sheet)
 * Chấm bài nói tiếng Anh lớp 11–12 bằng Gemini
 *
 * Cài đặt: xem file HUONG_DAN.md
 *  1. Tạo Google Sheet mới → Tiện ích mở rộng → Apps Script → dán file này.
 *  2. Chạy hàm setup() một lần (cấp quyền).
 *  3. Triển khai → Ứng dụng web (Thực thi: Tôi · Ai có quyền: Bất kỳ ai).
 ************************************************************/

const TZ = 'Asia/Ho_Chi_Minh';
// ID Google Sheet lưu dữ liệu (dùng khi script đứng riêng, không gắn vào Sheet).
const SHEET_ID = '1CgsoxhXU2rNbtRjoiZuyWdy3vub_U7TLeNsIJFhVfj8';

const SHEETS = {
  DE:     { name: 'DeThi',   cols: ['id', 'ten', 'khoi', 'unit', 'rubricId', 'lops', 'trangThai', 'data', 'capNhat'] },
  RUBRIC: { name: 'Rubric',  cols: ['id', 'ten', 'khoi', 'data', 'capNhat'] },
  HS:     { name: 'HocSinh', cols: ['id', 'lop', 'stt', 'hoTen', 'username', 'passHash', 'salt', 'mkBanDau', 'email', 'doiMK', 'ngayTao'] },
  BAI:    { name: 'BaiNop',  cols: ['id', 'deId', 'hsId', 'lop', 'stt', 'hoTen', 'the', 'file1', 'dur1', 'file2', 'dur2',
                                    'trangThai', 'nguon', 'ngayNop', 'ai', 'diemAI', 'gv', 'diemGV', 'congBo', 'loi', 'capNhat'] },
  CAIDAT: { name: 'CaiDat',  cols: ['key', 'value'] }
};

const DEFAULT_SETTINGS = {
  title: 'Final Speaking Test',
  googleClientId: '',
  allowSelfRegister: '1',
  autoGrade: '1',
  delaySec: '20',
  model: 'gemini-flash-latest',
  lopDangKy: '11A7, 12A4, 12A6, 12A8',
  adminHash: '',
  adminSalt: ''
};

/* ---------------- RUBRIC MẶC ĐỊNH (4 mức: 0,25 · 0,2 · 0,1 · 0) ---------------- */
function lv_(a, b, c, d) { return [{ d: 0.25, m: a }, { d: 0.2, m: b }, { d: 0.1, m: c }, { d: 0, m: d }]; }

const DEFAULT_RUBRICS = [
  {
    id: 'RB11', ten: 'Rubric chuẩn lớp 11', khoi: 11, cacY: [
      { y: 1, ten: 'Trả lời câu hỏi', phamVi: '1', mucs: lv_(
        'Trả lời đúng tất cả câu hỏi, mỗi câu có mở rộng ít nhất 2 câu (lý do/chi tiết).',
        'Trả lời đúng hầu hết câu hỏi, có mở rộng nhưng chưa đều.',
        'Trả lời cụt (1 câu, chỉ Yes/No) hoặc lạc ý một số câu.',
        'Không trả lời được, lạc đề hoàn toàn hoặc nói tiếng Việt.') },
      { y: 2, ten: 'Độ trôi chảy', phamVi: '1', mucs: lv_(
        'Nói liền mạch, phản hồi nhanh, hầu như không ngập ngừng.',
        'Đôi lúc ngập ngừng hoặc tự sửa nhưng không ảnh hưởng mạch nói.',
        'Ngập ngừng nhiều, có quãng im lặng dài (trên 3 giây).',
        'Rời rạc từng từ, không thành câu.') },
      { y: 3, ten: 'Nội dung và độ dài', phamVi: '2', mucs: lv_(
        'Đúng chủ đề, đủ các ý gợi ý trên thẻ; phần trình bày từ 1 phút trở lên.',
        'Đúng chủ đề, thiếu 1 ý gợi ý hoặc trình bày từ 45 giây đến dưới 1 phút.',
        'Thiếu nhiều ý hoặc trình bày từ 30 đến dưới 45 giây.',
        'Lạc đề hoặc trình bày dưới 30 giây.') },
      { y: 4, ten: 'Bố cục và liên kết', phamVi: '2', mucs: lv_(
        'Có mở bài – thân bài – kết bài rõ; dùng từ nối phù hợp (First, Also, Because, Finally…).',
        'Có bố cục; từ nối đơn giản hoặc lặp lại.',
        'Bố cục chưa rõ, rất ít từ nối.',
        'Các câu rời rạc, không có mạch.') },
      { y: 5, ten: 'Từ vựng và ngữ pháp', phamVi: '2', mucs: lv_(
        'Dùng ít nhất 5 từ/cụm từ của Unit đúng ngữ cảnh; câu đúng thì, rất ít lỗi.',
        'Dùng 3–4 từ của Unit; có lỗi nhỏ không ảnh hưởng nghĩa.',
        'Từ vựng đơn giản, lặp; lỗi ngữ pháp thường xuyên nhưng vẫn hiểu được.',
        'Từ vựng quá ít hoặc lỗi làm sai nghĩa.') },
      { y: 6, ten: 'Phát âm', phamVi: '12', mucs: lv_(
        'Rõ, dễ hiểu; giữ âm cuối (-s, -ed, -t…); đúng trọng âm phần lớn từ; ngữ điệu tự nhiên.',
        'Dễ hiểu; đôi lúc mất âm cuối hoặc sai trọng âm vài từ.',
        'Thường mất âm cuối, sai trọng âm nhiều; người nghe phải cố mới hiểu.',
        'Phần lớn khó hiểu.') },
      { y: 7, ten: 'Nêu quan điểm (thảo luận)', phamVi: '2', mucs: lv_(
        'Hiểu câu hỏi thảo luận, nêu quan điểm rõ ràng ngay từ đầu.',
        'Nêu được quan điểm nhưng chưa thật rõ hoặc chậm.',
        'Quan điểm mơ hồ, hoặc cần gợi ý mới nói được.',
        'Không phản hồi được câu hỏi.') },
      { y: 8, ten: 'Lập luận và tương tác', phamVi: '2', mucs: lv_(
        'Lí giải thuyết phục với ít nhất 1 lý do và 1 ví dụ cụ thể.',
        'Có lý do nhưng ví dụ chung chung.',
        'Lí giải sơ sài, không có ví dụ.',
        'Không lí giải được.') }
    ]
  },
  {
    id: 'RB12', ten: 'Rubric chuẩn lớp 12', khoi: 12, cacY: [
      { y: 1, ten: 'Trả lời câu hỏi', phamVi: '1', mucs: lv_(
        'Trả lời đúng tất cả câu hỏi, mỗi câu mở rộng 2–3 câu, có lý do hoặc ví dụ.',
        'Trả lời đúng, có mở rộng nhưng thiếu lý do/ví dụ ở một số câu.',
        'Trả lời cụt (1 câu, chỉ Yes/No) hoặc lạc ý một số câu.',
        'Không trả lời được, lạc đề hoàn toàn hoặc nói tiếng Việt.') },
      { y: 2, ten: 'Độ trôi chảy', phamVi: '1', mucs: lv_(
        'Nói liền mạch, phản hồi nhanh, hầu như không ngập ngừng.',
        'Đôi lúc ngập ngừng hoặc tự sửa nhưng không ảnh hưởng mạch nói.',
        'Ngập ngừng nhiều, có quãng im lặng dài (trên 3 giây).',
        'Rời rạc từng từ, không thành câu.') },
      { y: 3, ten: 'Nội dung và độ dài', phamVi: '2', mucs: lv_(
        'Đúng chủ đề, đủ các ý gợi ý trên thẻ; phần trình bày từ 1 phút 30 giây trở lên.',
        'Đúng chủ đề, thiếu 1 ý gợi ý hoặc trình bày từ 1 phút 10 đến dưới 1 phút 30.',
        'Thiếu nhiều ý hoặc trình bày từ 45 giây đến dưới 1 phút 10.',
        'Lạc đề hoặc trình bày dưới 45 giây.') },
      { y: 4, ten: 'Bố cục và liên kết', phamVi: '2', mucs: lv_(
        'Bố cục mở – thân – kết rõ; từ nối đa dạng, có từ nối nâng cao (However, As a result, On the other hand…).',
        'Có bố cục; từ nối chủ yếu đơn giản (First, And, Because…).',
        'Bố cục chưa rõ, rất ít từ nối.',
        'Các câu rời rạc, không có mạch.') },
      { y: 5, ten: 'Từ vựng và ngữ pháp', phamVi: '2', mucs: lv_(
        'Dùng ít nhất 8 từ/cụm từ của Unit; có ít nhất 2 câu phức (mệnh đề quan hệ, điều kiện, bị động…); rất ít lỗi.',
        'Dùng 5–7 từ của Unit; có 1 câu phức hoặc lỗi nhỏ không ảnh hưởng nghĩa.',
        'Từ vựng đơn giản, chủ yếu câu đơn; lỗi ngữ pháp thường xuyên nhưng vẫn hiểu được.',
        'Từ vựng quá ít hoặc lỗi làm sai nghĩa.') },
      { y: 6, ten: 'Phát âm', phamVi: '12', mucs: lv_(
        'Rõ, dễ hiểu; giữ âm cuối (-s, -ed, -t…); đúng trọng âm phần lớn từ; ngữ điệu tự nhiên.',
        'Dễ hiểu; đôi lúc mất âm cuối hoặc sai trọng âm vài từ.',
        'Thường mất âm cuối, sai trọng âm nhiều; người nghe phải cố mới hiểu.',
        'Phần lớn khó hiểu.') },
      { y: 7, ten: 'Nêu quan điểm (thảo luận)', phamVi: '2', mucs: lv_(
        'Hiểu câu hỏi thảo luận, nêu quan điểm rõ ràng ngay từ đầu.',
        'Nêu được quan điểm nhưng chưa thật rõ hoặc chậm.',
        'Quan điểm mơ hồ, hoặc cần gợi ý mới nói được.',
        'Không phản hồi được câu hỏi.') },
      { y: 8, ten: 'Lập luận và tương tác', phamVi: '2', mucs: lv_(
        'Lí giải thuyết phục với ít nhất 2 lý do kèm ví dụ; có thể nêu cả mặt ngược lại.',
        '2 lý do nhưng ví dụ chung chung, hoặc 1 lý do có ví dụ tốt.',
        'Lí giải sơ sài, không có ví dụ.',
        'Không lí giải được.') }
    ]
  }
];

/* ======================== MENU & SETUP ======================== */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Speaking AI')
    .addItem('Cài đặt lần đầu (setup)', 'setup')
    .addItem('Đặt lại mật khẩu admin', 'menuResetAdmin')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet() || (SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.create('Speaking AI – Dữ liệu'));
  props_().setProperty('SS_ID', ss.getId());
  Object.keys(SHEETS).forEach(k => {
    const d = SHEETS[k];
    const sh = sheet_(d);
    sh.getRange(1, 1, sh.getMaxRows(), d.cols.length).setNumberFormat('@');
  });
  const rs = readAll_(SHEETS.RUBRIC);
  const newR = DEFAULT_RUBRICS.filter(r => !rs.find(x => x.id === r.id))
    .map(r => ({ id: r.id, ten: r.ten, khoi: String(r.khoi), data: JSON.stringify(r), capNhat: now_() }));
  appendRows_(SHEETS.RUBRIC, newR);

  const cur = readAll_(SHEETS.CAIDAT);
  const miss = Object.keys(DEFAULT_SETTINGS).filter(k => !cur.find(r => r.key === k))
    .map(k => ({ key: k, value: DEFAULT_SETTINGS[k] }));
  appendRows_(SHEETS.CAIDAT, miss);
  if (!settings_().adminHash) setAdminPass_('admin123');

  if (!props_().getProperty('FOLDER_ID')) {
    const f = DriveApp.createFolder('Speaking AI – Ghi âm');
    props_().setProperty('FOLDER_ID', f.getId());
  }
  const msg = 'Cài đặt xong. Mật khẩu admin mặc định: admin123 (hãy đổi trong Admin › Cài đặt).';
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
}

function menuResetAdmin() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Đặt lại mật khẩu admin', 'Nhập mật khẩu mới (ít nhất 6 ký tự):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const p = r.getResponseText().trim();
  if (p.length < 6) { ui.alert('Mật khẩu quá ngắn.'); return; }
  setAdminPass_(p);
  ui.alert('Đã đổi mật khẩu admin.');
}

/* ======================== HTTP ======================== */
function doGet() {
  return json_({ ok: true, app: 'Speaking AI', time: now_() });
}

function doPost(e) {
  let out;
  try {
    if (!props_().getProperty('SS_ID')) throw new Error('Chưa chạy hàm setup() trong Apps Script.');
    const req = JSON.parse(e.postData.contents);
    const fn = API[req.action];
    if (!fn) throw new Error('Không rõ thao tác: ' + req.action);
    out = { ok: true, data: fn(req) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return json_(out);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ======================== API ======================== */
const API = {
  ping: () => ({ time: now_() }),

  /* ---------- công khai ---------- */
  config: () => {
    const s = settings_();
    return { title: s.title, googleClientId: s.googleClientId, allowSelfRegister: s.allowSelfRegister === '1',
             classes: loginClasses_(), loginClasses: loginClasses_() };
  },

  classStudents: (r) => {
    const lop = up_(r.lop);
    if (!lop) return [];
    return readAll_(SHEETS.HS).filter(h => h.lop === lop && h.passHash)
      .map(h => ({ id: h.id, stt: h.stt, hoTen: h.hoTen })).sort(bySTT_);
  },

  login: (r) => {
    const all = readAll_(SHEETS.HS);
    const u = String(r.username || '').trim().toLowerCase();
    const h = r.hsId ? all.find(x => x.id === r.hsId) : all.find(x => String(x.username).toLowerCase() === u);
    if (!h || !h.passHash || hash_(String(r.password || ''), h.salt) !== h.passHash) {
      Utilities.sleep(700);
      throw new Error('Sai tài khoản hoặc mật khẩu.');
    }
    return { token: newToken_({ role: 'hs', id: h.id }), user: pubHs_(h) };
  },

  adminLogin: (r) => {
    const s = settings_();
    if (hash_(String(r.password || ''), s.adminSalt) !== s.adminHash) {
      Utilities.sleep(700);
      throw new Error('Sai mật khẩu giáo viên.');
    }
    return { token: newToken_({ role: 'admin' }) };
  },

  googleLogin: (r) => {
    const s = settings_();
    if (!s.googleClientId) throw new Error('Chưa bật đăng nhập Google.');
    const info = verifyGoogle_(r.credential, s.googleClientId);
    const email = String(info.email).toLowerCase();
    const h = readAll_(SHEETS.HS).find(x => String(x.email).toLowerCase() === email);
    if (h) return { token: newToken_({ role: 'hs', id: h.id }), user: pubHs_(h) };
    if (s.allowSelfRegister !== '1') throw new Error('Tài khoản Google này chưa được thầy cô cấp quyền. Em hãy đăng nhập bằng tài khoản được cấp.');
    const reg = newToken_({ role: 'reg', email: email, name: info.name || '' });
    return { needRegister: true, regToken: reg, email: email, name: info.name || '', classes: loginClasses_() };
  },

  googleClassList: (r) => {
    auth_(r.regToken, 'reg');
    const lop = up_(r.lop);
    return readAll_(SHEETS.HS).filter(h => h.lop === lop && !h.email)
      .map(h => ({ id: h.id, stt: h.stt, hoTen: h.hoTen })).sort(bySTT_);
  },

  googleRegister: (r) => {
    const d = auth_(r.regToken, 'reg');
    return withLock_(() => {
      const all = readAll_(SHEETS.HS);
      if (all.find(x => String(x.email).toLowerCase() === d.email)) throw new Error('Email này đã có tài khoản.');
      let h;
      if (r.hsId) {
        h = all.find(x => x.id === r.hsId);
        if (!h) throw new Error('Không tìm thấy học sinh.');
        if (h.email) throw new Error('Bạn này đã liên kết Google rồi.');
        h.email = d.email;
        writeRow_(SHEETS.HS, h);
      } else {
        const lop = up_(r.lop), ten = String(r.hoTen || '').trim();
        if (!lop || !ten) throw new Error('Em cần chọn lớp và nhập họ tên.');
        h = { id: newId_('HS'), lop: lop, stt: String(r.stt || '').trim(), hoTen: ten, username: d.email,
              passHash: '', salt: '', mkBanDau: '', email: d.email, doiMK: '', ngayTao: now_() };
        appendRows_(SHEETS.HS, [h]);
      }
      return { token: newToken_({ role: 'hs', id: h.id }), user: pubHs_(h) };
    });
  },

  /* ---------- học sinh ---------- */
  hsHome: (r) => {
    const h = hsAuth_(r);
    const bais = readAll_(SHEETS.BAI).filter(b => b.hsId === h.id);
    const exams = readAll_(SHEETS.DE).map(examObj_).filter(e =>
      bais.find(b => b.deId === e.id) ||
      (e.trangThai === 'mo' && String(e.khoi) === khoiOf_(h.lop) &&
        (!e.lops || splitList_(e.lops).map(up_).indexOf(up_(h.lop)) >= 0)));
    return {
      user: pubHs_(h),
      exams: exams.map(e => {
        const b = bais.find(x => x.deId === e.id);
        return {
          id: e.id, ten: e.ten, unit: e.unit, khoi: e.khoi, trangThai: e.trangThai,
          bai: b ? { id: b.id, trangThai: b.trangThai, congBo: b.congBo === '1', ngayNop: b.ngayNop,
                     diem: b.congBo === '1' ? finalScore_(b) : null } : null
        };
      })
    };
  },

  changePassword: (r) => {
    const h = hsAuth_(r);
    if (!h.passHash) throw new Error('Tài khoản Google không dùng mật khẩu.');
    if (hash_(String(r.oldPass || ''), h.salt) !== h.passHash) throw new Error('Mật khẩu cũ không đúng.');
    const np = String(r.newPass || '');
    if (np.length < 6) throw new Error('Mật khẩu mới cần ít nhất 6 ký tự.');
    h.salt = Utilities.getUuid();
    h.passHash = hash_(np, h.salt);
    h.mkBanDau = '';
    h.doiMK = '';
    writeRow_(SHEETS.HS, h);
    return { user: pubHs_(h) };
  },

  startExam: (r) => {
    const h = hsAuth_(r);
    const e = getExam_(r.deId);
    return withLock_(() => {
      let b = readAll_(SHEETS.BAI).find(x => x.deId === e.id && x.hsId === h.id);
      if (!b) {
        if (e.trangThai !== 'mo') throw new Error('Đề đã đóng.');
        const n = ((e.topic && e.topic.cards) || []).length;
        b = newBai_(e, h, n ? String(1 + Math.floor(Math.random() * n)) : '', 'hs');
        appendRows_(SHEETS.BAI, [b]);
      }
      return { bai: baiLite_(b), exam: examForStudent_(e, b.the) };
    });
  },

  uploadAudio: (r) => {
    const who = auth_(r.token);
    let b = getBai_(r.baiId);
    if (who.role === 'hs') {
      if (b.hsId !== who.id) throw new Error('Không có quyền.');
      if (b.trangThai !== 'dang_lam') throw new Error('Bài đã nộp, không sửa được.');
    } else if (who.role !== 'admin') throw new Error('Không có quyền.');
    if (!r.b64) throw new Error('Thiếu dữ liệu âm thanh.');
    const part = String(r.part) === '2' ? '2' : '1';
    const name = [b.lop, pad2_(b.stt), slug_(b.hoTen), 'File' + part, Date.now()].join('_') + '.wav';
    const fid = classFolder_(b.lop).createFile(
      Utilities.newBlob(Utilities.base64Decode(r.b64), 'audio/wav', name)).getId();
    return withLock_(() => {
      b = getBai_(r.baiId);
      const old = b['file' + part];
      if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} }
      b['file' + part] = fid;
      b['dur' + part] = String(Math.round(Number(r.duration) || 0));
      b.capNhat = now_();
      writeRow_(SHEETS.BAI, b);
      return { fileId: fid };
    });
  },

  submitBai: (r) => {
    const who = auth_(r.token);
    let b = getBai_(r.baiId);
    if (who.role === 'hs' && b.hsId !== who.id) throw new Error('Không có quyền.');
    if (who.role !== 'hs' && who.role !== 'admin') throw new Error('Không có quyền.');
    if (!b.file1 || !b.file2) throw new Error('Cần đủ 2 file ghi âm (Social interaction và Topic).');
    if (b.trangThai === 'dang_lam' || who.role === 'admin') {
      b.trangThai = 'cho_cham';
      b.ngayNop = b.ngayNop || now_();
      b.loi = '';
      b.capNhat = now_();
      writeRow_(SHEETS.BAI, b);
    }
    let graded = false;
    if (who.role === 'hs' && settings_().autoGrade === '1') {
      try { grade_(b.id); graded = true; } catch (e) { markErr_(b.id, e); }
    }
    return { trangThai: getBai_(b.id).trangThai, graded: graded };
  },

  myResult: (r) => {
    const h = hsAuth_(r);
    const b = getBai_(r.baiId);
    if (b.hsId !== h.id) throw new Error('Không có quyền.');
    if (b.congBo !== '1') throw new Error('Thầy cô chưa công bố kết quả.');
    const e = getExam_(b.deId), rb = rubricFor_(e);
    const ai = parse_(b.ai, null), gv = parse_(b.gv, null);
    const scores = finalScores_(b) || [];
    return {
      ten: e.ten, unit: e.unit, the: b.the, card: cardOf_(e, b.the),
      tong: finalScore_(b),
      cacY: rb.cacY.map((c, i) => ({ y: c.y, ten: c.ten, toiDa: maxOf_(c), diem: scores[i] != null ? scores[i] : null,
        lyDo: ai && ai.cacY && ai.cacY[i] ? ai.cacY[i].lyDo : '' })),
      nhanXet: (gv && gv.nhanXet) || (ai && ai.nhanXet) || '',
      diemManh: ai ? ai.diemManh : '', canCaiThien: ai ? ai.canCaiThien : '',
      loiNoiBat: ai ? ai.loiNoiBat : [], chepLoi: ai ? ai.chepLoi : null
    };
  },

  /* ---------- quản trị ---------- */
  adminData: (r) => {
    adminAuth_(r);
    const s = settings_();
    const hs = readAll_(SHEETS.HS);
    const lopCount = {};
    hs.forEach(h => { lopCount[h.lop] = (lopCount[h.lop] || 0) + 1; });
    return {
      exams: readAll_(SHEETS.DE).map(examObj_),
      rubrics: readAll_(SHEETS.RUBRIC).map(rubricObj_),
      classes: classList_(),
      lopCount: lopCount,
      settings: {
        title: s.title, googleClientId: s.googleClientId, allowSelfRegister: s.allowSelfRegister === '1',
        autoGrade: s.autoGrade === '1', delaySec: Number(s.delaySec) || 20, model: s.model, lopDangKy: s.lopDangKy,
        hasKey: !!props_().getProperty('GEMINI_KEY')
      }
    };
  },

  saveExam: (r) => {
    adminAuth_(r);
    const e = r.exam || {};
    if (!String(e.ten || '').trim()) throw new Error('Đề cần có tên.');
    const id = e.id || newId_('DE');
    const data = {
      maxGiay1: Number(e.maxGiay1) || 180, maxGiay2: Number(e.maxGiay2) || 240,
      social: { questions: cleanList_(e.social && e.social.questions), huongCham: String((e.social && e.social.huongCham) || '') },
      topic: {
        cards: ((e.topic && e.topic.cards) || []).map((c, i) => ({
          so: i + 1, chuDe: String(c.chuDe || '').trim(), goiY: cleanList_(c.goiY), tuVung: cleanList_(c.tuVung), thaoLuan: cleanList_(c.thaoLuan)
        })).filter(c => c.chuDe),
        huongCham: String((e.topic && e.topic.huongCham) || '')
      }
    };
    return withLock_(() => {
      const row = readAll_(SHEETS.DE).find(x => x.id === id) || { id: id };
      Object.assign(row, {
        ten: String(e.ten).trim(), khoi: String(e.khoi || '11'), unit: String(e.unit || ''),
        rubricId: String(e.rubricId || ''), lops: splitList_(e.lops).map(up_).join(', '),
        trangThai: e.trangThai === 'mo' ? 'mo' : 'dong', data: JSON.stringify(data), capNhat: now_()
      });
      if (row._row) writeRow_(SHEETS.DE, row); else appendRows_(SHEETS.DE, [row]);
      return examObj_(row);
    });
  },

  deleteExam: (r) => {
    adminAuth_(r);
    if (readAll_(SHEETS.BAI).find(b => b.deId === r.id)) throw new Error('Đề đã có bài nộp, chỉ có thể Đóng đề, không xoá được.');
    return withLock_(() => { deleteRow_(SHEETS.DE, r.id); return true; });
  },

  parseExam: (r) => {
    adminAuth_(r);
    const text = String(r.text || '').trim();
    if (text.length < 20) throw new Error('Nội dung đề quá ngắn.');
    const prompt = [
      'Tách đề thi NÓI tiếng Anh (lớp ' + (r.khoi || 11) + ', THPT Việt Nam) dưới đây thành JSON đúng cấu trúc:',
      '{"ten":"","unit":"","social":{"questions":[""],"huongCham":""},"topic":{"cards":[{"chuDe":"","goiY":[""],"tuVung":[""],"thaoLuan":[""]}],"huongCham":""}}',
      'Quy tắc:',
      '- "social" = phần Social interaction (giám khảo hỏi đáp làm quen). "topic" = phần nói theo chủ đề; mỗi thẻ/topic là một phần tử trong "cards".',
      '- Giữ nguyên câu chữ tiếng Anh của đề, không bịa thêm câu hỏi. Phần nào đề không có thì để mảng rỗng.',
      '- Câu hỏi Discussion/Part 3/follow-up đi sau bài nói: đưa vào "thaoLuan" của đúng thẻ; nếu dùng chung cho mọi thẻ thì chép vào "thaoLuan" của MỌI thẻ.',
      '- "goiY": các ý gợi ý (cues) trên thẻ. "tuVung": từ/cụm từ mong đợi; nếu đề không cho, đề xuất 6–8 từ/cụm từ phù hợp chủ đề.',
      '- Hướng dẫn chấm/đáp án gợi ý (nếu có) đưa vào "huongCham" của phần tương ứng, viết tiếng Việt.',
      '- Chỉ trả về JSON.',
      'ĐỀ:', '<<<', text, '>>>'
    ].join('\n');
    return callGemini_([{ text: prompt }], true);
  },

  saveRubric: (r) => {
    adminAuth_(r);
    const rb = r.rubric || {};
    if (!String(rb.ten || '').trim()) throw new Error('Rubric cần có tên.');
    const cacY = (rb.cacY || []).map((c, i) => ({
      y: i + 1, ten: String(c.ten || '').trim() || ('Ý ' + (i + 1)), phamVi: ['1', '2', '12'].indexOf(String(c.phamVi)) >= 0 ? String(c.phamVi) : '12',
      mucs: (c.mucs || []).map(m => ({ d: round2_(Number(m.d) || 0), m: String(m.m || '').trim() }))
        .sort((a, b) => b.d - a.d)
    }));
    if (!cacY.length) throw new Error('Rubric cần ít nhất 1 ý.');
    cacY.forEach(c => { if (c.mucs.length < 2) throw new Error('Ý "' + c.ten + '" cần ít nhất 2 mức.'); });
    const id = rb.id || newId_('RB');
    const obj = { id: id, ten: String(rb.ten).trim(), khoi: Number(rb.khoi) || 11, cacY: cacY };
    return withLock_(() => {
      const row = readAll_(SHEETS.RUBRIC).find(x => x.id === id) || { id: id };
      Object.assign(row, { ten: obj.ten, khoi: String(obj.khoi), data: JSON.stringify(obj), capNhat: now_() });
      if (row._row) writeRow_(SHEETS.RUBRIC, row); else appendRows_(SHEETS.RUBRIC, [row]);
      return obj;
    });
  },

  deleteRubric: (r) => {
    adminAuth_(r);
    if (r.id === 'RB11' || r.id === 'RB12') throw new Error('Không xoá rubric chuẩn (chỉ sửa được).');
    if (readAll_(SHEETS.DE).find(e => e.rubricId === r.id)) throw new Error('Rubric đang được đề thi sử dụng.');
    return withLock_(() => { deleteRow_(SHEETS.RUBRIC, r.id); return true; });
  },

  listStudents: (r) => {
    adminAuth_(r);
    const lop = up_(r.lop);
    return readAll_(SHEETS.HS).filter(h => !lop || h.lop === lop)
      .map(h => Object.assign(pubHs_(h), { mkBanDau: h.mkBanDau })).sort(byLopSTT_);
  },

  importStudents: (r) => {
    adminAuth_(r);
    return withLock_(() => {
      const all = readAll_(SHEETS.HS);
      const out = [], adds = [];
      (r.rows || []).forEach(row => {
        const lop = up_(row.lop), stt = String(row.stt || '').trim(), ten = String(row.hoTen || '').trim();
        if (!lop || !ten) return;
        let h = stt ? all.find(x => x.lop === lop && String(x.stt) === stt) : null;
        if (h) {
          if (h.hoTen !== ten) { h.hoTen = ten; writeRow_(SHEETS.HS, h); }
          out.push(Object.assign(pubHs_(h), { mkBanDau: h.mkBanDau, moi: false }));
          return;
        }
        const base = (lop + '_' + (stt ? pad2_(stt) : slug_(ten))).toLowerCase();
        let u = base, k = 2;
        while (all.find(x => String(x.username).toLowerCase() === u)) u = base + '_' + (k++);
        const pw = randPass_(), salt = Utilities.getUuid();
        h = { id: newId_('HS'), lop: lop, stt: stt, hoTen: ten, username: u, passHash: hash_(pw, salt), salt: salt,
              mkBanDau: pw, email: '', doiMK: '1', ngayTao: now_() };
        all.push(h); adds.push(h);
        out.push(Object.assign(pubHs_(h), { mkBanDau: pw, moi: true }));
      });
      appendRows_(SHEETS.HS, adds);
      return out;
    });
  },

  updateStudent: (r) => {
    adminAuth_(r);
    return withLock_(() => {
      const h = readAll_(SHEETS.HS).find(x => x.id === r.hs.id);
      if (!h) throw new Error('Không tìm thấy học sinh.');
      h.lop = up_(r.hs.lop) || h.lop;
      h.stt = String(r.hs.stt || '').trim();
      h.hoTen = String(r.hs.hoTen || '').trim() || h.hoTen;
      h.email = String(r.hs.email || '').trim().toLowerCase();
      writeRow_(SHEETS.HS, h);
      return pubHs_(h);
    });
  },

  resetPassword: (r) => {
    adminAuth_(r);
    return withLock_(() => {
      const h = readAll_(SHEETS.HS).find(x => x.id === r.id);
      if (!h) throw new Error('Không tìm thấy học sinh.');
      const pw = randPass_();
      h.salt = Utilities.getUuid(); h.passHash = hash_(pw, h.salt); h.mkBanDau = pw; h.doiMK = '1';
      if (!h.username || h.username.indexOf('@') > 0) {
        h.username = (h.lop + '_' + (h.stt ? pad2_(h.stt) : slug_(h.hoTen))).toLowerCase();
      }
      writeRow_(SHEETS.HS, h);
      return { username: h.username, mkBanDau: pw };
    });
  },

  deleteStudent: (r) => {
    adminAuth_(r);
    if (readAll_(SHEETS.BAI).find(b => b.hsId === r.id)) throw new Error('Học sinh đã có bài nộp, không xoá được.');
    return withLock_(() => { deleteRow_(SHEETS.HS, r.id); return true; });
  },

  listBai: (r) => {
    adminAuth_(r);
    const e = getExam_(r.deId);
    const rb = rubricFor_(e);
    const lop = up_(r.lop);
    const bais = readAll_(SHEETS.BAI).filter(b => b.deId === e.id && (!lop || b.lop === lop))
      .map(b => baiLite_(b, rb)).sort(byLopSTT_);
    const lops = splitList_(e.lops).map(up_);
    const students = readAll_(SHEETS.HS).filter(h => lop ? h.lop === lop
      : (lops.length ? lops.indexOf(h.lop) >= 0 : khoiOf_(h.lop) === String(e.khoi)))
      .map(pubHs_).sort(byLopSTT_);
    return { bais: bais, students: students, rubric: rb };
  },

  getBai: (r) => {
    adminAuth_(r);
    const b = getBai_(r.id);
    const e = getExam_(b.deId);
    return Object.assign(baiLite_(b, rubricFor_(e)), {
      file1: b.file1, file2: b.file2,
      ai: parse_(b.ai, null), gv: parse_(b.gv, null),
      card: cardOf_(e, b.the), rubric: rubricFor_(e)
    });
  },

  getAudio: (r) => {
    const who = auth_(r.token);
    if (who.role === 'hs') {
      const ok = readAll_(SHEETS.BAI).find(b => b.hsId === who.id && (b.file1 === r.fileId || b.file2 === r.fileId));
      if (!ok) throw new Error('Không có quyền.');
    } else if (who.role !== 'admin') throw new Error('Không có quyền.');
    const blob = DriveApp.getFileById(r.fileId).getBlob();
    return { b64: Utilities.base64Encode(blob.getBytes()), mime: blob.getContentType() || 'audio/wav' };
  },

  createBaiGV: (r) => {
    adminAuth_(r);
    const e = getExam_(r.deId);
    const h = readAll_(SHEETS.HS).find(x => x.id === r.hsId);
    if (!h) throw new Error('Không tìm thấy học sinh.');
    return withLock_(() => {
      let b = readAll_(SHEETS.BAI).find(x => x.deId === e.id && x.hsId === h.id);
      if (b) {
        if (r.the !== undefined && r.the !== null) b.the = String(r.the || '');
        b.nguon = 'gv'; b.capNhat = now_();
        writeRow_(SHEETS.BAI, b);
      } else {
        b = newBai_(e, h, String(r.the || ''), 'gv');
        appendRows_(SHEETS.BAI, [b]);
      }
      return baiLite_(b);
    });
  },

  gradeBai: (r) => {
    adminAuth_(r);
    try { grade_(r.id); } catch (e) { markErr_(r.id, e); throw e; }
    const b = getBai_(r.id);
    return baiLite_(b, rubricFor_(getExam_(b.deId)));
  },

  saveReview: (r) => {
    adminAuth_(r);
    return withLock_(() => {
      const b = getBai_(r.id);
      const rb = rubricFor_(getExam_(b.deId));
      const sc = r.scores || [];
      const scores = rb.cacY.map((c, i) => snap_(Number(sc[i]), c));
      if (sc.length < rb.cacY.length || sc.some(x => x === null || x === '' || isNaN(Number(x)))) {
        throw new Error('Cần chọn mức điểm cho đủ ' + rb.cacY.length + ' ý.');
      }
      b.gv = JSON.stringify({ scores: scores, nhanXet: String(r.nhanXet || ''), ghiChu: String(r.ghiChu || ''), luc: now_() });
      b.diemGV = String(round2_(scores.reduce((a, x) => a + x, 0)));
      b.trangThai = 'gv_duyet';
      if (r.congBo !== undefined) b.congBo = r.congBo ? '1' : '';
      b.capNhat = now_();
      writeRow_(SHEETS.BAI, b);
      return baiLite_(b, rb);
    });
  },

  setPublish: (r) => {
    adminAuth_(r);
    return withLock_(() => {
      const ids = r.ids || [];
      let n = 0;
      readAll_(SHEETS.BAI).forEach(b => {
        if (ids.indexOf(b.id) < 0) return;
        if (r.value && finalScore_(b) === null) return;
        b.congBo = r.value ? '1' : '';
        b.capNhat = now_();
        writeRow_(SHEETS.BAI, b);
        n++;
      });
      return { count: n };
    });
  },

  resetBai: (r) => {
    adminAuth_(r);
    return withLock_(() => {
      const b = getBai_(r.id);
      [b.file1, b.file2].forEach(f => { if (f) { try { DriveApp.getFileById(f).setTrashed(true); } catch (e) {} } });
      deleteRow_(SHEETS.BAI, b.id);
      return true;
    });
  },

  saveSettings: (r) => {
    adminAuth_(r);
    const s = r.settings || {};
    if (s.newPassword && String(s.newPassword).length < 6) throw new Error('Mật khẩu admin cần ít nhất 6 ký tự.');
    withLock_(() => {
      if (s.title !== undefined) setSetting_('title', String(s.title).trim() || DEFAULT_SETTINGS.title);
      if (s.googleClientId !== undefined) setSetting_('googleClientId', String(s.googleClientId).trim());
      if (s.allowSelfRegister !== undefined) setSetting_('allowSelfRegister', s.allowSelfRegister ? '1' : '');
      if (s.autoGrade !== undefined) setSetting_('autoGrade', s.autoGrade ? '1' : '');
      if (s.delaySec !== undefined) setSetting_('delaySec', String(Math.max(0, Number(s.delaySec) || 0)));
      if (s.model !== undefined) setSetting_('model', String(s.model).trim() || DEFAULT_SETTINGS.model);
      if (s.lopDangKy !== undefined) setSetting_('lopDangKy', splitList_(s.lopDangKy).map(up_).join(', '));
    });
    if (s.apiKey) props_().setProperty('GEMINI_KEY', String(s.apiKey).trim());
    if (s.newPassword) setAdminPass_(String(s.newPassword));
    return API.adminData(r).settings;
  },

  listModels: (r) => {
    adminAuth_(r);
    const key = props_().getProperty('GEMINI_KEY');
    if (!key) throw new Error('Chưa nhập Gemini API key.');
    const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
      { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('Key không hợp lệ hoặc lỗi Gemini: ' + shortErr_(res.getContentText()));
    const j = JSON.parse(res.getContentText());
    return (j.models || [])
      .filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0)
      .map(m => String(m.name).replace('models/', ''))
      .filter(n => /gemini/i.test(n) && !/image|tts|embedding|live|native-audio/i.test(n));
  }
};

/* ======================== CHẤM BẰNG GEMINI ======================== */
function grade_(baiId) {
  const b = getBai_(baiId);
  if (!b.file1 || !b.file2) throw new Error('Bài chưa đủ 2 file ghi âm.');
  const e = getExam_(b.deId);
  const rb = rubricFor_(e);
  const key = props_().getProperty('GEMINI_KEY');
  if (!key) throw new Error('Chưa nhập Gemini API key (Admin › Cài đặt).');

  const blob1 = DriveApp.getFileById(b.file1).getBlob();
  const blob2 = DriveApp.getFileById(b.file2).getBlob();
  const total = blob1.getBytes().length + blob2.getBytes().length;
  const useFiles = total > 13 * 1024 * 1024; // quá lớn để gửi trực tiếp → dùng Files API
  const p1 = useFiles ? uploadToGemini_(blob1, key) : { inline_data: { mime_type: 'audio/wav', data: Utilities.base64Encode(blob1.getBytes()) } };
  const p2 = useFiles ? uploadToGemini_(blob2, key) : { inline_data: { mime_type: 'audio/wav', data: Utilities.base64Encode(blob2.getBytes()) } };

  const parts = [
    { text: buildGradePrompt_(e, rb, b) },
    { text: '=== FILE 1: SOCIAL INTERACTION ===' }, p1,
    { text: '=== FILE 2: TOPIC PRESENTATION (kèm phần thảo luận nếu có) ===' }, p2,
    { text: 'Hãy trả về JSON đúng định dạng đã nêu, đủ ' + rb.cacY.length + ' ý.' }
  ];
  const raw = callGemini_(parts, true);
  const ai = normalizeAi_(raw, rb);

  withLock_(() => {
    const x = getBai_(baiId);
    x.ai = JSON.stringify(ai);
    x.diemAI = String(ai.tong);
    if (!x.the && ai.theNhanDien) x.the = String(ai.theNhanDien);
    x.trangThai = 'ai_cham';
    x.gv = '';
    x.diemGV = '';
    x.loi = '';
    x.capNhat = now_();
    writeRow_(SHEETS.BAI, x);
  });
  return ai;
}

function buildGradePrompt_(e, rb, b) {
  const L = [];
  const card = cardOf_(e, b.the);
  const cards = (e.topic && e.topic.cards) || [];
  L.push('Bạn là giám khảo chấm thi NÓI tiếng Anh cho học sinh lớp ' + e.khoi +
    ' (THPT Việt Nam, chương trình GDPT 2018, mục tiêu bậc 3 – B1).');
  L.push('Nghe 2 file ghi âm của học sinh và chấm theo RUBRIC cùng HƯỚNG CHẤM CỦA GIÁO VIÊN dưới đây. ' +
    'Khi hướng chấm của giáo viên khác với mô tả chung, ưu tiên hướng chấm của giáo viên.');
  L.push('');
  L.push('THÔNG TIN ĐỀ: ' + e.ten + (e.unit ? ' · ' + e.unit : ''));
  L.push('');
  L.push('FILE 1 – SOCIAL INTERACTION. Các câu hỏi:');
  ((e.social && e.social.questions) || []).forEach((q, i) => L.push('  ' + (i + 1) + '. ' + q));
  if (e.social && e.social.huongCham) L.push('Hướng chấm của GV (File 1): ' + e.social.huongCham);
  L.push('');
  L.push('FILE 2 – TOPIC PRESENTATION (học sinh trình bày theo thẻ, sau đó trả lời câu hỏi thảo luận).');
  if (card) {
    L.push(cardText_(card));
  } else if (cards.length) {
    L.push('Chưa rõ học sinh bốc thẻ nào. Hãy xác định thẻ từ nội dung bài nói và ghi số thẻ vào "theNhanDien". Các thẻ:');
    cards.forEach(c => L.push(cardText_(c)));
  }
  if (e.topic && e.topic.huongCham) L.push('Hướng chấm của GV (File 2): ' + e.topic.huongCham);
  L.push('');
  L.push('Thời lượng đo được: File 1 = ' + mmss_(b.dur1) + '; File 2 = ' + mmss_(b.dur2) + '.');
  L.push('');
  const tong = round2_(rb.cacY.reduce((a, c) => a + maxOf_(c), 0));
  L.push('RUBRIC (tổng ' + tong + ' điểm). Mỗi ý CHỈ được chọn đúng một trong các mức điểm đã cho:');
  rb.cacY.forEach(c => {
    L.push('Ý ' + c.y + '. ' + c.ten + ' [chấm trên: ' + phamViText_(c.phamVi) + ']');
    c.mucs.forEach(m => L.push('   - ' + m.d + ': ' + m.m));
  });
  L.push('');
  L.push('QUY TẮC:');
  L.push('1. Giọng Việt không bị trừ điểm nếu vẫn dễ hiểu; chỉ trừ khi lỗi phát âm gây khó hiểu.');
  L.push('2. Phần học sinh nói tiếng Việt không được tính.');
  L.push('3. Nếu bài nói nghe như đọc thuộc/đọc văn bản (giọng đều đều, không ngập ngừng, không khớp câu hỏi) → thêm cờ "Nghi đọc thuộc". KHÔNG tự trừ điểm vì lý do này.');
  L.push('4. File trống, không nghe được hoặc không phải tiếng nói → thêm cờ "Ghi âm lỗi", các ý liên quan cho 0 và ghi rõ lý do.');
  L.push('5. Phân vân giữa 2 mức → chọn mức THẤP hơn và đặt "phanVan": true.');
  L.push('6. Chép lời trung thực những gì học sinh nói (giữ nguyên lỗi). Đoạn không nghe rõ ghi [...]. Câu tiếng Việt ghi (tiếng Việt: ...). Nếu có giọng giám khảo thì ghi "GK:" và "HS:".');
  L.push('7. Lý do, nhận xét viết bằng TIẾNG VIỆT, ngắn gọn, cụ thể; câu sửa mẫu viết bằng tiếng Anh.');
  L.push('8. Thời lượng phần trình bày ở File 2 do bạn ước lượng từ bài nói (không tính phần thảo luận).');
  L.push('9. Nếu thẻ không có câu hỏi thảo luận, chấm các ý về quan điểm/lập luận dựa trên quan điểm và lý lẽ học sinh nêu trong phần trình bày.');
  L.push('');
  L.push('ĐỊNH DẠNG JSON TRẢ VỀ (chỉ JSON, không thêm chữ nào khác):');
  L.push('{');
  L.push(' "chepLoi": {"file1": "...", "file2": "..."},');
  L.push(' "theNhanDien": <số thẻ hoặc null>,');
  L.push(' "thoiLuongTrinhBay": <số giây ước lượng của phần trình bày File 2>,');
  L.push(' "cacY": [{"y": 1, "diem": <một mức điểm của ý>, "lyDo": "...", "phanVan": false}, ... đủ ' + rb.cacY.length + ' ý],');
  L.push(' "loiNoiBat": [{"loai": "Phát âm|Ngữ pháp|Từ vựng", "hocSinhNoi": "...", "sua": "...", "giaiThich": "..."}] (tối đa 6 lỗi quan trọng nhất),');
  L.push(' "co": ["Nghi đọc thuộc" | "Ghi âm lỗi" | "Lạc đề" ...],');
  L.push(' "diemManh": "1–2 câu",');
  L.push(' "canCaiThien": "1–2 câu",');
  L.push(' "nhanXet": "Nhận xét 3–4 câu gửi học sinh, giọng khích lệ, xưng em"');
  L.push('}');
  return L.join('\n');
}

function cardText_(c) {
  const L = ['  Thẻ ' + c.so + ': ' + c.chuDe];
  if (c.goiY && c.goiY.length) L.push('   Gợi ý cần nói: ' + c.goiY.join(' | '));
  if (c.tuVung && c.tuVung.length) L.push('   Từ vựng mong đợi: ' + c.tuVung.join(', '));
  if (c.thaoLuan && c.thaoLuan.length) L.push('   Câu hỏi thảo luận: ' + c.thaoLuan.join(' | '));
  return L.join('\n');
}

function normalizeAi_(raw, rb) {
  const arr = (raw && raw.cacY) || [];
  const cacY = rb.cacY.map((c, i) => {
    const f = arr.find(x => Number(x.y) === Number(c.y)) || arr[i];
    if (!f) return { y: c.y, diem: 0, lyDo: 'AI không trả kết quả cho ý này.', phanVan: true };
    return { y: c.y, diem: snap_(Number(f.diem), c), lyDo: String(f.lyDo || ''), phanVan: !!f.phanVan };
  });
  const co = Array.isArray(raw && raw.co) ? raw.co.map(String).filter(Boolean) : [];
  if (cacY.some(x => x.phanVan) && co.indexOf('Cần GV kiểm tra') < 0) co.push('Cần GV kiểm tra');
  return {
    chepLoi: { file1: String((raw.chepLoi && raw.chepLoi.file1) || ''), file2: String((raw.chepLoi && raw.chepLoi.file2) || '') },
    theNhanDien: raw.theNhanDien || null,
    thoiLuongTrinhBay: Number(raw.thoiLuongTrinhBay) || null,
    cacY: cacY,
    tong: round2_(cacY.reduce((a, x) => a + x.diem, 0)),
    loiNoiBat: Array.isArray(raw.loiNoiBat) ? raw.loiNoiBat.slice(0, 8) : [],
    co: co,
    diemManh: String(raw.diemManh || ''),
    canCaiThien: String(raw.canCaiThien || ''),
    nhanXet: String(raw.nhanXet || ''),
    model: settings_().model,
    luc: now_()
  };
}

function callGemini_(parts, wantJson) {
  const key = props_().getProperty('GEMINI_KEY');
  if (!key) throw new Error('Chưa nhập Gemini API key (Admin › Cài đặt).');
  const model = settings_().model || DEFAULT_SETTINGS.model;
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
  const body = {
    contents: [{ role: 'user', parts: parts }],
    generationConfig: { temperature: 0.2, responseMimeType: wantJson ? 'application/json' : 'text/plain' }
  };
  let res, code;
  for (let attempt = 0; attempt < 2; attempt++) {
    res = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key },
      payload: JSON.stringify(body), muteHttpExceptions: true
    });
    code = res.getResponseCode();
    if (code !== 503 && code !== 500) break;
    Utilities.sleep(4000);
  }
  const txt = res.getContentText();
  if (code === 429) throw new Error('QUOTA: Gemini báo vượt giới hạn lượt (gói miễn phí). Đợi 1–2 phút rồi chấm tiếp.');
  if (code !== 200) throw new Error('Gemini lỗi ' + code + ': ' + shortErr_(txt));
  const j = JSON.parse(txt);
  const cand = j.candidates && j.candidates[0];
  if (!cand || !cand.content) {
    const why = (j.promptFeedback && j.promptFeedback.blockReason) || (cand && cand.finishReason) || 'không rõ';
    throw new Error('Gemini không trả kết quả (' + why + ').');
  }
  const out = (cand.content.parts || []).map(p => p.text || '').join('');
  return wantJson ? parseJsonLoose_(out) : out;
}

function uploadToGemini_(blob, key) {
  const bytes = blob.getBytes();
  const start = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: {
      'x-goog-api-key': key, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(bytes.length), 'X-Goog-Upload-Header-Content-Type': 'audio/wav'
    },
    payload: JSON.stringify({ file: { display_name: blob.getName() } })
  });
  const hs = start.getAllHeaders();
  let upUrl = '';
  Object.keys(hs).forEach(k => { if (k.toLowerCase() === 'x-goog-upload-url') upUrl = hs[k]; });
  if (!upUrl) throw new Error('Không tải được file lên Gemini: ' + shortErr_(start.getContentText()));
  const up = UrlFetchApp.fetch(upUrl, {
    method: 'post', contentType: 'audio/wav', payload: bytes, muteHttpExceptions: true,
    headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' }
  });
  let file = JSON.parse(up.getContentText()).file;
  if (!file) throw new Error('Không tải được file lên Gemini.');
  for (let i = 0; i < 15 && file.state === 'PROCESSING'; i++) {
    Utilities.sleep(2000);
    file = JSON.parse(UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/' + file.name,
      { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true }).getContentText());
  }
  return { file_data: { mime_type: 'audio/wav', file_uri: file.uri } };
}

function markErr_(id, err) {
  const msg = String((err && err.message) || err);
  try {
    withLock_(() => {
      const b = getBai_(id);
      b.loi = msg.slice(0, 500);
      if (msg.indexOf('QUOTA') !== 0) b.trangThai = 'loi';
      b.capNhat = now_();
      writeRow_(SHEETS.BAI, b);
    });
  } catch (e) {}
}

/* ======================== DỮ LIỆU ======================== */
function newBai_(e, h, the, nguon) {
  return {
    id: newId_('BN'), deId: e.id, hsId: h.id, lop: h.lop, stt: h.stt, hoTen: h.hoTen, the: the || '',
    file1: '', dur1: '', file2: '', dur2: '', trangThai: 'dang_lam', nguon: nguon, ngayNop: '',
    ai: '', diemAI: '', gv: '', diemGV: '', congBo: '', loi: '', capNhat: now_()
  };
}

function baiLite_(b, rb) {
  const ai = parse_(b.ai, null), gv = parse_(b.gv, null);
  return {
    id: b.id, deId: b.deId, hsId: b.hsId, lop: b.lop, stt: b.stt, hoTen: b.hoTen, the: b.the,
    dur1: Number(b.dur1) || 0, dur2: Number(b.dur2) || 0, coFile1: !!b.file1, coFile2: !!b.file2,
    trangThai: b.trangThai, nguon: b.nguon, ngayNop: b.ngayNop,
    diemAI: b.diemAI === '' ? null : Number(b.diemAI), diemGV: b.diemGV === '' ? null : Number(b.diemGV),
    diem: finalScore_(b), congBo: b.congBo === '1', loi: b.loi,
    scores: finalScores_(b), co: ai ? ai.co : [],
    nhanXet: (gv && gv.nhanXet) || (ai && ai.nhanXet) || '',
    diemManh: ai ? ai.diemManh : '', canCaiThien: ai ? ai.canCaiThien : ''
  };
}

function finalScores_(b) {
  const gv = parse_(b.gv, null);
  if (b.trangThai === 'gv_duyet' && gv && gv.scores) return gv.scores;
  const ai = parse_(b.ai, null);
  return ai && ai.cacY ? ai.cacY.map(x => x.diem) : null;
}

function finalScore_(b) {
  if (b.trangThai === 'gv_duyet' && b.diemGV !== '') return Number(b.diemGV);
  if (b.diemAI !== '' && (b.trangThai === 'ai_cham' || b.trangThai === 'gv_duyet')) return Number(b.diemAI);
  return null;
}

function examObj_(r) {
  const d = parse_(r.data, {});
  return {
    id: r.id, ten: r.ten, khoi: r.khoi, unit: r.unit, rubricId: r.rubricId, lops: r.lops, trangThai: r.trangThai,
    capNhat: r.capNhat, maxGiay1: d.maxGiay1 || 180, maxGiay2: d.maxGiay2 || 240,
    social: d.social || { questions: [], huongCham: '' },
    topic: d.topic || { cards: [], huongCham: '' }
  };
}

function examForStudent_(e, the) {
  const c = cardOf_(e, the);
  return {
    id: e.id, ten: e.ten, unit: e.unit, khoi: e.khoi, maxGiay1: e.maxGiay1, maxGiay2: e.maxGiay2,
    social: { questions: (e.social && e.social.questions) || [] },
    card: c ? { so: c.so, chuDe: c.chuDe, goiY: c.goiY || [], thaoLuan: c.thaoLuan || [] } : null
  };
}

function cardOf_(e, the) {
  const cards = (e.topic && e.topic.cards) || [];
  return cards.find(c => String(c.so) === String(the)) || null;
}

function rubricObj_(r) {
  const d = parse_(r.data, null) || {};
  return { id: r.id, ten: r.ten, khoi: Number(r.khoi) || d.khoi || 11, cacY: d.cacY || [] };
}

function rubricFor_(e) {
  const all = readAll_(SHEETS.RUBRIC).map(rubricObj_);
  return all.find(x => x.id === e.rubricId) || all.find(x => x.id === 'RB' + e.khoi) ||
    all[0] || DEFAULT_RUBRICS.find(x => x.id === 'RB' + e.khoi) || DEFAULT_RUBRICS[0];
}

function getExam_(id) {
  const r = readAll_(SHEETS.DE).find(x => x.id === id);
  if (!r) throw new Error('Không tìm thấy đề.');
  return examObj_(r);
}

function getBai_(id) {
  const b = readAll_(SHEETS.BAI).find(x => x.id === id);
  if (!b) throw new Error('Không tìm thấy bài nộp.');
  return b;
}

function pubHs_(h) {
  return { id: h.id, lop: h.lop, stt: h.stt, hoTen: h.hoTen, username: h.username, email: h.email,
           coMatKhau: !!h.passHash, doiMK: h.doiMK === '1' };
}

function classList_() {
  const set = {};
  readAll_(SHEETS.HS).forEach(h => { if (h.lop) set[h.lop] = 1; });
  splitList_(settings_().lopDangKy).forEach(l => { set[up_(l)] = 1; });
  return Object.keys(set).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
}

function loginClasses_() {
  const ls = splitList_(settings_().lopDangKy).map(up_);
  return ls.length ? ls : classList_();
}

function classFolder_(lop) {
  let rootId = props_().getProperty('FOLDER_ID'), root;
  try { root = DriveApp.getFolderById(rootId); } catch (e) {
    root = DriveApp.createFolder('Speaking AI – Ghi âm');
    props_().setProperty('FOLDER_ID', root.getId());
  }
  const name = up_(lop) || 'Khac';
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

/* ======================== SHEET HELPERS ======================== */
function props_() { return PropertiesService.getScriptProperties(); }

function ss_() {
  const id = props_().getProperty('SS_ID') || SHEET_ID;
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function sheet_(def) {
  const ss = ss_();
  let sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readAll_(def) {
  const sh = sheet_(def);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, def.cols.length).getDisplayValues();
  const out = [];
  vals.forEach((r, i) => {
    if (r[0] === '') return;
    const o = { _row: i + 2 };
    def.cols.forEach((c, j) => { o[c] = r[j]; });
    out.push(o);
  });
  return out;
}

function rowVals_(def, obj) {
  return def.cols.map(c => (obj[c] === undefined || obj[c] === null) ? '' : String(obj[c]));
}

function writeRow_(def, obj) {
  const sh = sheet_(def);
  let row = obj._row;
  if (!row) {
    const f = readAll_(def).find(o => String(o[def.cols[0]]) === String(obj[def.cols[0]]));
    if (!f) return appendRows_(def, [obj]);
    row = f._row;
  }
  sh.getRange(row, 1, 1, def.cols.length).setNumberFormat('@').setValues([rowVals_(def, obj)]);
  obj._row = row;
  return obj;
}

function appendRows_(def, objs) {
  if (!objs || !objs.length) return;
  const sh = sheet_(def);
  const start = sh.getLastRow() + 1;
  sh.getRange(start, 1, objs.length, def.cols.length).setNumberFormat('@')
    .setValues(objs.map(o => rowVals_(def, o)));
  objs.forEach((o, i) => { o._row = start + i; });
}

function deleteRow_(def, id) {
  const f = readAll_(def).find(o => String(o[def.cols[0]]) === String(id));
  if (f) sheet_(def).deleteRow(f._row);
}

function settings_() {
  const s = Object.assign({}, DEFAULT_SETTINGS);
  readAll_(SHEETS.CAIDAT).forEach(r => { s[r.key] = r.value; });
  return s;
}

function setSetting_(k, v) { writeRow_(SHEETS.CAIDAT, { key: k, value: v }); }

function setAdminPass_(p) {
  const salt = Utilities.getUuid();
  setSetting_('adminSalt', salt);
  setSetting_('adminHash', hash_(p, salt));
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ======================== AUTH ======================== */
function newToken_(data) {
  const t = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  CacheService.getScriptCache().put('tk_' + t, JSON.stringify(data), 21600);
  return t;
}

function auth_(token, role) {
  if (!token) throw new Error('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.');
  const cache = CacheService.getScriptCache();
  const c = cache.get('tk_' + token);
  if (!c) throw new Error('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.');
  const d = JSON.parse(c);
  if (role && d.role !== role) throw new Error('Không có quyền thực hiện thao tác này.');
  cache.put('tk_' + token, c, 21600);
  return d;
}

function adminAuth_(r) { return auth_(r.token, 'admin'); }

function hsAuth_(r) {
  const d = auth_(r.token, 'hs');
  const h = readAll_(SHEETS.HS).find(x => x.id === d.id);
  if (!h) throw new Error('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.');
  return h;
}

function verifyGoogle_(cred, clientId) {
  if (!cred) throw new Error('Thiếu thông tin đăng nhập Google.');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(cred), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Không xác minh được tài khoản Google.');
  const j = JSON.parse(res.getContentText());
  if (j.aud !== clientId) throw new Error('Google Client ID không khớp.');
  if (String(j.email_verified) !== 'true') throw new Error('Email Google chưa được xác minh.');
  return j;
}

function hash_(pw, salt) {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(salt) + '|' + String(pw), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(b);
}

/* ======================== TIỆN ÍCH ======================== */
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function newId_(p) { return p + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(); }
function pad2_(n) { const s = String(n || '').trim(); return /^\d$/.test(s) ? '0' + s : s; }
function up_(s) { return String(s || '').trim().toUpperCase(); }
function khoiOf_(lop) { const m = String(lop || '').match(/^\d+/); return m ? m[0] : ''; }
function splitList_(s) { return String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean); }
function cleanList_(a) { return (Array.isArray(a) ? a : splitList_(a)).map(x => String(x).trim()).filter(Boolean); }
function round2_(x) { return Math.round(Number(x) * 100) / 100; }
function maxOf_(c) { return Math.max.apply(null, (c.mucs || []).map(m => Number(m.d) || 0).concat([0])); }
function mmss_(s) { s = Math.round(Number(s) || 0); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
function phamViText_(p) { return p === '1' ? 'File 1' : p === '2' ? 'File 2' : 'cả 2 file'; }
function randPass_() { return String(100000 + Math.floor(Math.random() * 900000)); }
function parse_(s, d) { if (!s) return d; try { return JSON.parse(s); } catch (e) { return d; } }
function shortErr_(t) { try { const j = JSON.parse(t); return (j.error && j.error.message) || String(t).slice(0, 200); } catch (e) { return String(t).slice(0, 200); } }
function bySTT_(a, b) { return (Number(a.stt) || 999) - (Number(b.stt) || 999); }
function byLopSTT_(a, b) { return String(a.lop).localeCompare(String(b.lop), 'vi', { numeric: true }) || bySTT_(a, b); }

function snap_(x, c) {
  const ds = (c.mucs || []).map(m => Number(m.d));
  if (!ds.length) return 0;
  if (isNaN(x)) return Math.min.apply(null, ds);
  return ds.reduce((best, d) => Math.abs(d - x) < Math.abs(best - x) ? d : best, ds[0]);
}

function slug_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9]+/g, '').slice(0, 24);
}

function parseJsonLoose_(t) {
  let s = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(s); } catch (e) {}
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) {} }
  throw new Error('Không đọc được kết quả JSON từ Gemini.');
}
