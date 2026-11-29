// VIEGREEN Đăng bài (anh dùng một mình): gửi ảnh trước/sau hoặc lấy ảnh công trình từ app Báo giá, trợ lý soạn bài, anh duyệt.
// Mở bằng <URL /exec>?k=<khóa>. Khóa GUI chỉ gửi ảnh; khóa DUYET gửi và duyệt.
// Trợ lý gọi doPost với khóa API.
const KHOA_GUI = khoa_("KHOA_GUI");     // khoá cất trong Cài đặt dự án → Thuộc tính tập lệnh (không ghi trong code)
const KHOA_DUYET = khoa_("KHOA_DUYET");
const KHOA_API = khoa_("KHOA_API");
function khoa_(ten) { return PropertiesService.getScriptProperties().getProperty(ten) || ("chua-cai-" + Utilities.getUuid()); }

const COT = ["Mã", "Thời gian", "Người gửi", "Dịch vụ", "Khu vực", "Ghi chú", "Ảnh trước", "Ảnh sau",
  "Trạng thái", "Nội dung bài", "Ảnh bài", "Ngày đăng", "Góp ý", "Ảnh thêm", "Từ báo giá", "Album (thứ tự đăng)"];
const I = { ma: 0, luc: 1, ten: 2, dv: 3, kv: 4, gc: 5, truoc: 6, sau: 7, tt: 8, nd: 9, anhBai: 10, ngay: 11, gop: 12, them: 13, bg: 14, album: 15 };
const TT = ["moi", "cho_duyet", "da_duyet", "can_sua", "da_len_lich", "tu_choi"];
const TOI_DA_ANH = 8 * 1024 * 1024; // chuỗi base64 mỗi ảnh
const TOI_DA_THEM = 6;              // số ảnh thêm mỗi công trình
const NGAY_GIU_ANH = 180;           // ảnh gốc của bài đã đăng/đã bỏ quá số ngày này thì chuyển vào thùng rác Drive
const TZ = "Asia/Ho_Chi_Minh";
// Sheet của app Báo giá (cùng tài khoản): lấy ảnh trước/sau thợ đã chụp ở chế độ Lịch làm.
const SS_BAO_GIA = "1HLWC3nYqKll5icAZWB2XZuUPIh2oUrcAICXmfIA9DFM";
const BG = { so: 0, ngay: 1, khach: 2, diaDiem: 3, tt: 14, anh: 21 };

// Chạy tay 1 lần trong trình soạn thảo để cấp quyền và tạo Sheet, thư mục ảnh.
function caiDat() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty("SS_ID")) {
    const ss = SpreadsheetApp.create("VIEGREEN - Bài đăng fanpage");
    const sh = ss.getSheets()[0];
    sh.setName("Bai");
    sh.appendRow(COT);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COT.length).setFontWeight("bold");
    p.setProperty("SS_ID", ss.getId());
  }
  if (!p.getProperty("THU_MUC")) p.setProperty("THU_MUC", DriveApp.createFolder("VIEGREEN - Ảnh đăng bài").getId());
  Logger.log("Xong: " + SpreadsheetApp.openById(p.getProperty("SS_ID")).getUrl());
}

function bang_() {
  const id = PropertiesService.getScriptProperties().getProperty("SS_ID");
  if (!id) throw new Error("Chưa cài đặt: cần chạy hàm caiDat một lần");
  const sh = SpreadsheetApp.openById(id).getSheetByName("Bai");
  if (sh.getLastColumn() < COT.length) sh.getRange(1, 1, 1, COT.length).setValues([COT]).setFontWeight("bold");
  return sh;
}
function thuMuc_() { return DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty("THU_MUC")); }

function vai_(k) { return k === KHOA_DUYET ? "duyet" : k === KHOA_GUI ? "gui" : ""; }
function canVai_(k, can) {
  const v = vai_(k);
  if (!v || (can === "duyet" && v !== "duyet")) throw new Error("Link không đúng hoặc không đủ quyền");
}
// Chặn chữ bắt đầu bằng = + - @ bị Sheets hiểu thành công thức.
function an_(v, dai) { return String(v == null ? "" : v).slice(0, dai || 3000).replace(/^[=+\-@]/, "'$&"); }
function chu_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, "dd/MM/yyyy HH:mm") : String(v == null ? "" : v); }
function dsId_(s) { return String(s == null ? "" : s).split(",").map(function (x) { return x.trim(); }).filter(String); }
function hang_(sh) {
  const n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, COT.length).getValues();
}
function timDong_(v, ma) { for (let i = 0; i < v.length; i++) if (String(v[i][I.ma]) === String(ma)) return i; return -1; }

function doGet(e) {
  const k = (e && e.parameter && e.parameter.k) || "";
  const v = vai_(k);
  if (!v) return HtmlService.createHtmlOutput('<p style="font-family:Arial;padding:24px">VIEGREEN - Vui lòng mở bằng link riêng.</p>').setTitle("VIEGREEN");
  const t = HtmlService.createTemplateFromFile("trang");
  t.vai = v;
  t.k = k;
  return t.evaluate().setTitle("VIEGREEN Đăng bài").addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function luuAnh_(b64, ten) {
  const s = String(b64 || "");
  if (!s || s.length > TOI_DA_ANH) throw new Error("Ảnh thiếu hoặc quá lớn");
  return thuMuc_().createFile(Utilities.newBlob(Utilities.base64Decode(s), "image/jpeg", ten)).getId();
}
function boAnh_(ids) { ids.forEach(function (id) { if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) {} } }); }

// Thợ hoặc anh gửi ảnh. f = {cid, ten, dv, kv, gc, truoc, sau, them[]}, ảnh là base64 JPEG đã thu nhỏ ở máy.
// cid do máy tạo: mạng chập chờn bấm gửi lại thì không bị ghi 2 lần.
function guiAnh(k, f) {
  canVai_(k, "gui");
  f = f || {};
  if (!String(f.dv || "").trim()) throw new Error("Vui lòng chọn dịch vụ");
  if (!String(f.kv || "").trim()) throw new Error("Vui lòng nhập khu vực");
  const cid = String(f.cid || "").replace(/[^\w-]/g, "").slice(0, 60);
  const cache = CacheService.getScriptCache();
  if (cid) { const daCo = cache.get("cid_" + cid); if (daCo) return daCo; }
  const them = Array.isArray(f.them) ? f.them.slice(0, TOI_DA_THEM) : [];
  const ma = "CT-" + Utilities.formatDate(new Date(), TZ, "yyMMdd-HHmmss") + "-" + Math.floor(Math.random() * 900 + 100);
  const truoc = luuAnh_(f.truoc, ma + "-truoc.jpg");
  const sau = luuAnh_(f.sau, ma + "-sau.jpg");
  const idThem = them.map(function (b, j) { return luuAnh_(b, ma + "-them" + (j + 1) + ".jpg"); });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (cid) {
      const daCo2 = cache.get("cid_" + cid);
      if (daCo2) { boAnh_([truoc, sau].concat(idThem)); return daCo2; }
    }
    bang_().appendRow([ma, new Date(), an_(f.ten, 80), an_(f.dv, 100), an_(f.kv, 150), an_(f.gc, 1000), truoc, sau, "moi", "", "", "", "", idThem.join(","), ""]);
    if (cid) cache.put("cid_" + cid, ma, 21600);
  } finally { lock.releaseLock(); }
  try { donAnh_(false); } catch (x) {}
  return ma;
}

function ban_(r) {
  return { ma: String(r[I.ma]), luc: chu_(r[I.luc]), ten: String(r[I.ten]), dv: String(r[I.dv]), kv: String(r[I.kv]), gc: String(r[I.gc]),
    truoc: String(r[I.truoc]), sau: String(r[I.sau]), tt: String(r[I.tt]), nd: String(r[I.nd]), anhBai: String(r[I.anhBai]), ngay: chu_(r[I.ngay]),
    gop: String(r[I.gop]), them: dsId_(r[I.them]), bg: String(r[I.bg]), album: dsId_(r[I.album]) };
}

function dsDuyet(k) {
  canVai_(k, "duyet");
  return hang_(bang_()).filter(function (r) { return r[I.ma]; }).map(ban_).reverse().slice(0, 150);
}

// ===== Lấy ảnh công trình từ app Báo giá (cột 22 "Ảnh trước/sau" = JSON [{id, loai, luc}]) =====
function bgDong_() {
  const sh = SpreadsheetApp.openById(SS_BAO_GIA).getSheetByName("BaoGia");
  if (!sh) throw new Error("Không mở được sheet BaoGia của app Báo giá");
  const n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, BG.anh + 1).getValues();
}
function bgAnh_(r) {
  let a = [];
  try { a = JSON.parse(String(r[BG.anh] || "")) || []; } catch (x) {}
  return Array.isArray(a) ? a.filter(function (x) { return x && x.id; }) : [];
}
function bgTim_(so) {
  const v = bgDong_();
  for (let i = 0; i < v.length; i++) if (String(v[i][BG.so]) === String(so)) return v[i];
  return null;
}

// Danh sách dịch vụ = hạng mục trong Cài đặt của app Báo giá (sheet CaiDat, dòng "cfg"). Báo giá thêm dịch vụ thì bên này tự có.
const DV_MAC_DINH = ["Trường học: quét sân, nhà vệ sinh", "Vệ sinh sau xây dựng", "Vệ sinh pin mặt trời", "Xịt rửa, kẻ sân thể thao",
  "Vệ sinh nhà xưởng, văn phòng", "Tổng vệ sinh nhà ở"];
function dichVu_() {
  const cache = CacheService.getScriptCache(), c = cache.get("dichVu");
  if (c) return JSON.parse(c);
  let ds = [];
  try {
    const sh = SpreadsheetApp.openById(SS_BAO_GIA).getSheetByName("CaiDat");
    const v = sh ? sh.getDataRange().getValues() : [];
    for (let i = 0; i < v.length; i++) {
      if (String(v[i][0]) !== "cfg") continue;
      const cfg = JSON.parse(String(v[i][1] || "{}"));
      (Array.isArray(cfg.hm) ? cfg.hm : []).forEach(function (h) { if (h && String(h.ten || "").trim()) ds.push({ ten: String(h.ten).trim(), moTa: String(h.moTa || "") }); });
    }
  } catch (x) {}
  const co = {};
  ds = ds.filter(function (d) { const k = d.ten.toLowerCase(); if (co[k]) return false; co[k] = 1; return true; });
  if (!ds.length) ds = DV_MAC_DINH.map(function (t) { return { ten: t, moTa: "" }; });   // chưa đọc được Báo giá thì dùng danh sách cũ
  cache.put("dichVu", JSON.stringify(ds), 600);
  return ds;
}
function dsDichVu(k) { canVai_(k, "gui"); return dichVu_().map(function (d) { return d.ten; }); }

// Hàng hóa trong kho của app Báo giá (sheet HangHoa): nước giặt, đồ dùng vệ sinh máy móc... để trợ lý làm bài quảng cáo.
function hangHoa_() {
  const sh = SpreadsheetApp.openById(SS_BAO_GIA).getSheetByName("HangHoa");
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().filter(function (r) { return r[0] || r[1]; }).map(function (r) {
    return { ma: String(r[0]), ten: String(r[1]), nhom: String(r[2]), dvt: String(r[3]), giaBan: Number(r[5]) || 0 };
  });
}

// 30 công trình có ảnh, mới chụp lên đầu. daLay = đã lấy sang Đăng bài rồi.
function dsCongTrinh(k) {
  canVai_(k, "duyet");
  const daLay = {};
  hang_(bang_()).forEach(function (r) { if (r[I.bg]) daLay[String(r[I.bg])] = 1; });
  const ds = [];
  bgDong_().forEach(function (r) {
    const a = bgAnh_(r);
    if (!r[BG.so] || !a.length) return;
    let moiNhat = 0;
    a.forEach(function (x) { if (Number(x.luc) > moiNhat) moiNhat = Number(x.luc); });
    ds.push({ so: String(r[BG.so]), ngay: chu_(r[BG.ngay]).slice(0, 10), khach: String(r[BG.khach]), diaDiem: String(r[BG.diaDiem]), tt: String(r[BG.tt]),
      anh: a.map(function (x) { return { id: String(x.id), loai: x.loai === "sau" ? "sau" : "truoc" }; }), daLay: !!daLay[String(r[BG.so])], moi: moiNhat });
  });
  ds.sort(function (x, y) { return y.moi - x.moi; });
  return ds.slice(0, 30);
}

function layAnhCT(k, so, ids) {
  canVai_(k, "duyet");
  const r = bgTim_(so);
  if (!r) throw new Error("Không thấy công trình " + so);
  const hop = {}, kq = {};
  bgAnh_(r).forEach(function (x) { hop[String(x.id)] = 1; });
  (Array.isArray(ids) ? ids : []).slice(0, 10).forEach(function (id) {
    if (!hop[id]) return;
    try { kq[id] = "data:image/jpeg;base64," + b64Anh_(id); } catch (x) {}
  });
  return kq;
}

// f = {cid, so, ids: [id ảnh đã chọn], dv, kv, gc}. Ảnh được SAO CHÉP sang thư mục Đăng bài,
// ảnh gốc nghiệm thu bên Báo giá giữ nguyên (dọn ảnh bên này không đụng tới).
function guiTuCongTrinh(k, f) {
  canVai_(k, "duyet");
  f = f || {};
  if (!String(f.dv || "").trim()) throw new Error("Vui lòng chọn dịch vụ");
  if (!String(f.kv || "").trim()) throw new Error("Vui lòng nhập khu vực");
  const cid = String(f.cid || "").replace(/[^\w-]/g, "").slice(0, 60);
  const cache = CacheService.getScriptCache();
  if (cid) { const daCo = cache.get("cid_" + cid); if (daCo) return daCo; }
  const r = bgTim_(f.so);
  if (!r) throw new Error("Không thấy công trình " + f.so);
  const loai = {};
  bgAnh_(r).forEach(function (x) { loai[String(x.id)] = x.loai === "sau" ? "sau" : "truoc"; });
  const chon = (Array.isArray(f.ids) ? f.ids : []).map(String).filter(function (id) { return loai[id]; });
  const tr = chon.filter(function (id) { return loai[id] === "truoc"; }), sa = chon.filter(function (id) { return loai[id] === "sau"; });
  if (!tr.length || !sa.length) throw new Error("Cần chọn ít nhất 1 ảnh trước và 1 ảnh sau");
  const ma = "CT-" + Utilities.formatDate(new Date(), TZ, "yyMMdd-HHmmss") + "-" + Math.floor(Math.random() * 900 + 100);
  const tm = thuMuc_();
  function chep(id, ten) { return DriveApp.getFileById(id).makeCopy(ten, tm).getId(); }
  const truoc = chep(tr[0], ma + "-truoc.jpg"), sau = chep(sa[0], ma + "-sau.jpg");
  const idThem = tr.slice(1).concat(sa.slice(1)).slice(0, TOI_DA_THEM).map(function (id, j) { return chep(id, ma + "-them" + (j + 1) + ".jpg"); });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (cid) {
      const daCo2 = cache.get("cid_" + cid);
      if (daCo2) { boAnh_([truoc, sau].concat(idThem)); return daCo2; }
    }
    bang_().appendRow([ma, new Date(), "", an_(f.dv, 100), an_(f.kv, 150), an_(f.gc, 1000), truoc, sau, "moi", "", "", "", "", idThem.join(","), an_(f.so, 40)]);
    if (cid) cache.put("cid_" + cid, ma, 21600);
  } finally { lock.releaseLock(); }
  return ma;
}

// ===== Ảnh QR vệ sinh (WC trường học) từ app Báo giá -> bài album 6 ảnh (3 trước + 3 sau) =====
// Sheet PhieuWC: mỗi lượt dọn 1 dòng, 1 ảnh trước + 1 ảnh sau. Trợ lý chọn 3+3 ảnh rồi gọi themAlbum.
const WC = { ngay: 1, truong: 3, khu: 4, idTruoc: 11, idSau: 12 };
const WC_NGAY_LAY = 14;   // chỉ lấy phiếu trong 14 ngày gần đây; mỗi trường tối đa 1 bài / 14 ngày
const WC_TOI_DA = 12;     // tối đa số ảnh trước (và ảnh sau) gửi cho trợ lý chọn mỗi trường
function wcDong_() {
  const sh = SpreadsheetApp.openById(SS_BAO_GIA).getSheetByName("PhieuWC");
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 13).getValues().filter(function (r) { return r[0] && r[WC.truong]; });
}
function wcNgay_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, "yyyy-MM-dd") : String(v == null ? "" : v).slice(0, 10); }
function wcKhoa_(s) { return String(s == null ? "" : s).trim().toLowerCase().replace(/\s+/g, " "); }
function wcIdHopLe_() {
  const o = {};
  wcDong_().forEach(function (r) { [r[WC.idTruoc], r[WC.idSau]].forEach(function (id) { if (id) o[String(id)] = 1; }); });
  return o;
}
// Khu vực (địa bàn) của trường lấy từ danh bạ khách app Báo giá, để bài chỉ ghi cấp huyện, không ghi tên trường.
function wcKhuVuc_() {
  const o = {};
  try {
    const sh = SpreadsheetApp.openById(SS_BAO_GIA).getSheetByName("KhachHang");
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().forEach(function (r) { if (r[0] && r[4]) o[wcKhoa_(r[0])] = String(r[4]); });
  } catch (x) {}
  return o;
}
// Trường đã có bài vệ sinh: ngày phiếu mới nhất đã dùng + lúc làm bài (cột "Từ báo giá" = "WC|<trường>|<ngày>").
function wcDaDung_() {
  const o = {};
  hang_(bang_()).forEach(function (r) {
    const m = String(r[I.bg] || "").match(/^WC\|(.*)\|(\d{4}-\d{2}-\d{2})$/);
    if (!m || String(r[I.tt]) === "tu_choi") return;
    const k = wcKhoa_(m[1]), luc = r[I.luc] instanceof Date ? r[I.luc].getTime() : 0;
    if (!o[k] || m[2] > o[k].den) o[k] = { den: m[2], luc: luc };
  });
  return o;
}
function wcDs_() {
  const nay = Date.now(), tu = Utilities.formatDate(new Date(nay - WC_NGAY_LAY * 864e5), TZ, "yyyy-MM-dd");
  const dung = wcDaDung_(), kv = wcKhuVuc_(), nhom = {};
  wcDong_().forEach(function (r) {
    const ngay = wcNgay_(r[WC.ngay]), k = wcKhoa_(r[WC.truong]), d = dung[k];
    if (ngay < tu || (d && (ngay <= d.den || nay - d.luc < WC_NGAY_LAY * 864e5))) return;
    const g = nhom[k] || (nhom[k] = { truong: String(r[WC.truong]).trim(), truoc: [], sau: [], soPhieu: 0, tu: ngay, den: ngay });
    g.soPhieu++; if (ngay < g.tu) g.tu = ngay; if (ngay > g.den) g.den = ngay;
    if (r[WC.idTruoc]) g.truoc.push({ id: String(r[WC.idTruoc]), khu: String(r[WC.khu]), ngay: ngay });
    if (r[WC.idSau]) g.sau.push({ id: String(r[WC.idSau]), khu: String(r[WC.khu]), ngay: ngay });
  });
  const moiTruoc = function (a, b) { return a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : 0; };
  return Object.keys(nhom).map(function (k) { return nhom[k]; }).filter(function (g) { return g.truoc.length >= 3 && g.sau.length >= 3; })
    .map(function (g) {
      return { khoa: "WC|" + g.truong + "|" + g.den, kv: kv[wcKhoa_(g.truong)] || "", tu: g.tu, den: g.den, soPhieu: g.soPhieu,
        truoc: g.truoc.sort(moiTruoc).slice(0, WC_TOI_DA), sau: g.sau.sort(moiTruoc).slice(0, WC_TOI_DA) };
    });
}
// p = {nhom: "WC|<trường>|<ngày>", nd, kv, truoc: [3 id], sau: [3 id]}. Ảnh được SAO CHÉP sang thư mục Đăng bài (ảnh phiếu vệ sinh giữ nguyên).
function themAlbum_(p) {
  const nd = String(p.nd || "").trim(), nhomKey = String(p.nhom || "");
  if (!nd) throw new Error("Nội dung bài trống");
  if (!/^WC\|.+\|\d{4}-\d{2}-\d{2}$/.test(nhomKey)) throw new Error("Nhóm ảnh vệ sinh không hợp lệ");
  const tr = (Array.isArray(p.truoc) ? p.truoc : []).map(String), sa = (Array.isArray(p.sau) ? p.sau : []).map(String);
  const tat = tr.concat(sa), hop = wcIdHopLe_();
  const khac = {}; tat.forEach(function (id) { khac[id] = 1; });
  if (tr.length !== 3 || sa.length !== 3 || Object.keys(khac).length !== 6) throw new Error("Cần đúng 3 ảnh trước + 3 ảnh sau, không trùng");
  tat.forEach(function (id) { if (!hop[id]) throw new Error("Ảnh không thuộc phiếu vệ sinh: " + id); });
  const ma = "WC-" + Utilities.formatDate(new Date(), TZ, "yyMMdd-HHmmss") + "-" + Math.floor(Math.random() * 900 + 100);
  const tm = thuMuc_();
  const ten = ["truoc1", "truoc2", "truoc3", "sau1", "sau2", "sau3"];
  const ids = tat.map(function (id, j) { return DriveApp.getFileById(id).makeCopy(ma + "-" + ten[j] + ".jpg", tm).getId(); });
  bang_().appendRow([ma, new Date(), "Trợ lý", "Vệ sinh trường học", an_(p.kv, 150), "Album 6 ảnh từ QR vệ sinh", ids[0], ids[3], "cho_duyet", an_(nd, 5000), "", "", "",
    [ids[1], ids[2], ids[4], ids[5]].join(","), an_(nhomKey, 200), ids.join(",")]);
  return ma;
}

function idHopLe_(v) {
  const o = {};
  v.forEach(function (r) { [r[I.truoc], r[I.sau], r[I.anhBai]].concat(dsId_(r[I.them])).forEach(function (id) { if (id) o[id] = 1; }); });
  return o;
}
function anhHopLe_(id) { return !!id && !!idHopLe_(hang_(bang_()))[id]; }
function b64Anh_(id) { return Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()); }

function layAnh(k, id) {
  canVai_(k, "duyet");
  if (!anhHopLe_(id)) throw new Error("Không thấy ảnh");
  return "data:image/jpeg;base64," + b64Anh_(id);
}
// Lấy nhiều ảnh trong 1 lần gọi (đọc Sheet 1 lần). Trả {id: dataURL}.
function layAnhNhieu(k, ids) {
  canVai_(k, "duyet");
  const hop = idHopLe_(hang_(bang_())), kq = {};
  (Array.isArray(ids) ? ids : []).slice(0, 10).forEach(function (id) {
    if (!hop[id]) return;
    try { kq[id] = "data:image/jpeg;base64," + b64Anh_(id); } catch (x) {}
  });
  return kq;
}

// quyet: "sua" (gửi góp ý cho trợ lý soạn lại) | "bo" (bỏ bài) | "khoi_phuc" (lấy lại bài đã bỏ)
function quyetDinh(k, ma, quyet, gop) {
  canVai_(k, "duyet");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = bang_(), v = hang_(sh), i = timDong_(v, ma);
    if (i < 0) throw new Error("Không thấy bài");
    const dong = i + 2, tt = String(v[i][I.tt]);
    if (quyet === "sua") {
      if (["moi", "cho_duyet", "da_duyet", "can_sua"].indexOf(tt) < 0) throw new Error("Bài đã hẹn giờ hoặc đã bỏ: anh sửa trực tiếp trên Facebook");
      if (!String(gop || "").trim()) throw new Error("Anh ghi cần sửa gì giúp em");
      sh.getRange(dong, I.gop + 1).setValue(an_(gop, 1000));
      sh.getRange(dong, I.tt + 1).setValue("can_sua");
      return "can_sua";
    }
    if (quyet === "duyet") {   // anh duyệt: chỉ bài trợ lý đã soạn xong (cho_duyet) -> da_duyet, trợ lý mới được hẹn giờ
      if (tt === "da_duyet" || tt === "da_len_lich") return tt;
      if (tt !== "cho_duyet") throw new Error("Bài chưa soạn xong hoặc đã bỏ, chưa duyệt được");
      sh.getRange(dong, I.tt + 1).setValue("da_duyet");
      return "da_duyet";
    }
    if (quyet === "bo") {
      if (tt === "tu_choi") return tt;
      sh.getRange(dong, I.tt + 1).setValue("tu_choi");
      return "tu_choi";
    }
    if (quyet === "khoi_phuc") {
      if (tt !== "tu_choi") throw new Error("Bài này không ở trạng thái đã bỏ");
      sh.getRange(dong, I.tt + 1).setValue("moi");
      return "moi";
    }
    throw new Error("Lệnh lạ");
  } finally { lock.releaseLock(); }
}

// Dọn ảnh gốc cũ: bài đã hẹn giờ/đã bỏ quá NGAY_GIU_ANH ngày. Tự chạy tối đa 1 lần/tuần khi có người gửi ảnh.
// File vào thùng rác Drive (còn khôi phục được 30 ngày). Ảnh bài đã đăng được giữ lại.
function donAnh_(epChay) {
  const p = PropertiesService.getScriptProperties(), bayGio = Date.now();
  if (!epChay && bayGio - Number(p.getProperty("DON_LUC") || 0) < 7 * 864e5) return 0;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 0;
  let dem = 0;
  try {
    p.setProperty("DON_LUC", String(bayGio));
    const sh = bang_(), v = hang_(sh), moc = bayGio - NGAY_GIU_ANH * 864e5;
    for (let i = 0; i < v.length && dem < 30; i++) {
      const r = v[i], tt = r[I.tt];
      if (!(r[I.luc] instanceof Date) || r[I.luc].getTime() > moc || (tt !== "da_len_lich" && tt !== "tu_choi")) continue;
      const ids = [r[I.truoc], r[I.sau]].concat(dsId_(r[I.them])).filter(String);
      if (tt === "tu_choi" && r[I.anhBai]) ids.push(r[I.anhBai]);
      if (!ids.length) continue;
      boAnh_(ids);
      dem += ids.length;
      sh.getRange(i + 2, I.truoc + 1, 1, 2).setValues([["", ""]]);
      sh.getRange(i + 2, I.them + 1).setValue("");
      if (tt === "tu_choi") sh.getRange(i + 2, I.anhBai + 1).setValue("");
    }
  } finally { lock.releaseLock(); }
  return dem;
}
// Chạy tay trong trình soạn thảo nếu muốn dọn ngay.
function donAnh() { Logger.log("Đã chuyển vào thùng rác: " + donAnh_(true) + " ảnh"); }

// ===== Cổng cho trợ lý =====
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, loi: "Dữ liệu lỗi" }); }
  if (p.khoa !== KHOA_API) return out_({ ok: false, loi: "Sai khóa" });
  try {
    if (p.lenh === "ds") {   // mỗi bài có thêm: them = [id ảnh thêm], gop = góp ý của anh khi trạng thái can_sua
      const can = Array.isArray(p.tt) ? p.tt : TT;
      return out_({ ok: true, ds: hang_(bang_()).filter(function (r) { return r[I.ma] && can.indexOf(r[I.tt]) >= 0; }).map(ban_) });
    }
    if (p.lenh === "dichVu") return out_({ ok: true, ds: dichVu_() });
    if (p.lenh === "hangHoa") return out_({ ok: true, ds: hangHoa_() });
    if (p.lenh === "wcDs") return out_({ ok: true, ds: wcDs_() });
    if (p.lenh === "choDang") return out_({ ok: true, url: choDang_(p) });   // trợ lý cất bài chờ đăng tay lên Drive
    if (p.lenh === "anhWc") {
      if (!wcIdHopLe_()[String(p.id)]) return out_({ ok: false, loi: "Không thấy ảnh vệ sinh" });
      return out_({ ok: true, b64: b64Anh_(p.id) });
    }
    if (p.lenh === "anh") {
      if (!anhHopLe_(p.id)) return out_({ ok: false, loi: "Không thấy ảnh" });
      return out_({ ok: true, b64: b64Anh_(p.id) });
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (p.lenh === "themBai") {   // bài ý tưởng do trợ lý tự nghĩ + tự làm ảnh: ghi thành 1 dòng đã soạn xong
        if (!String(p.nd || "").trim()) return out_({ ok: false, loi: "Nội dung bài trống" });
        const ma = "YT-" + Utilities.formatDate(new Date(), TZ, "yyMMdd-HHmmss") + "-" + Math.floor(Math.random() * 900 + 100);
        const anh = luuAnh_(p.b64, ma + "-bai.jpg");
        bang_().appendRow([ma, new Date(), "Trợ lý", an_("Bài ý tưởng: " + (p.chuDe || ""), 100), "", "", "", "", "cho_duyet", an_(p.nd, 5000), anh, "", "", "", ""]);
        return out_({ ok: true, ma: ma });
      }
      if (p.lenh === "themAlbum") return out_({ ok: true, ma: themAlbum_(p) });
      const sh = bang_(), v = hang_(sh), i = timDong_(v, p.ma);
      if (i < 0) return out_({ ok: false, loi: "Không thấy bài" });
      const dong = i + 2, ttCu = v[i][I.tt];
      if (p.lenh === "luuBai") {   // trợ lý soạn xong -> cho_duyet: chờ anh bấm Duyệt (app Đăng bài hoặc app quản lý) mới thành da_duyet để hẹn giờ
        if (ttCu !== "moi" && ttCu !== "can_sua") return out_({ ok: false, loi: "Trạng thái không cho nộp bài: " + ttCu });
        const anh = luuAnh_(p.b64, p.ma + "-bai.jpg");
        const cu = v[i][I.anhBai];
        if (cu) boAnh_([cu]);
        sh.getRange(dong, I.nd + 1).setValue(an_(p.nd, 5000));
        sh.getRange(dong, I.anhBai + 1).setValue(anh);
        sh.getRange(dong, I.tt + 1).setValue("cho_duyet");
        return out_({ ok: true });
      }
      if (p.lenh === "daLenLich") {   // bài đã soạn xong mới được ghi nhận lên lịch
        if (ttCu !== "da_duyet") return out_({ ok: false, loi: "Bài chưa soạn xong" });
        sh.getRange(dong, I.ngay + 1).setNumberFormat("@").setValue(an_(p.ngay, 40));
        sh.getRange(dong, I.tt + 1).setValue("da_len_lich");
        return out_({ ok: true });
      }
      return out_({ ok: false, loi: "Lệnh lạ" });
    } finally { lock.releaseLock(); }
  } catch (err) {
    return out_({ ok: false, loi: String(err) });
  }
}

// ===== Bài chờ đăng tay (chưa nối Facebook): trợ lý 7h30 cất bài + ảnh lên Drive, không để trên máy =====
// Mỗi lần gọi = 1 tệp (ảnh base64 trong b64, hoặc chữ trong chu) vào thư mục "VIEGREEN - Bài chờ đăng tay/<thuMuc>".
function choDang_(p) {
  const sach = function (s, n) { return String(s || "").replace(/[\\/:*?"<>|]/g, "_").trim().slice(0, n); };
  const ten = sach(p.thuMuc, 80), tep = sach(p.ten, 60);
  if (!ten || !tep) throw new Error("Thiếu tên thư mục hoặc tên tệp");
  const it0 = DriveApp.getFoldersByName("VIEGREEN - Bài chờ đăng tay");
  const goc = it0.hasNext() ? it0.next() : DriveApp.createFolder("VIEGREEN - Bài chờ đăng tay");
  const it = goc.getFoldersByName(ten), tm = it.hasNext() ? it.next() : goc.createFolder(ten);
  const cu = tm.getFilesByName(tep);
  while (cu.hasNext()) cu.next().setTrashed(true);   // gửi lại cùng tên thì thay bản cũ
  let blob;
  if (p.b64) {
    if (String(p.b64).length > TOI_DA_ANH) throw new Error("Tệp quá lớn");
    blob = Utilities.newBlob(Utilities.base64Decode(p.b64), "image/jpeg", tep);
  } else blob = Utilities.newBlob(String(p.chu || ""), "text/plain", tep);
  tm.createFile(blob);
  return tm.getUrl();
}
