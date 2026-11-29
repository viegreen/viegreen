// Kho Google cho trang BaoGia-VIEGREEN.html (tai khoan Google cua cong ty).
// Luu danh sach bao gia + cai dat vao file Google Sheets "VIEGREEN - Báo giá".
// Trien khai: Web app, chay duoi quyen chu tai khoan, ai co link cung goi duoc -> bat buoc dung ma KHOA.
// Ma ket noi dan vao trang bao gia = <URL /exec> + "#" + KHOA.
// Trang quan ly mo bang: <URL /exec>?m=<KHOA>  (luu thanh dau trang tren may chu cua hang).

const SS_ID = "1HLWC3nYqKll5icAZWB2XZuUPIh2oUrcAICXmfIA9DFM";
const KHOA = khoa_("KHOA");   // khoá cất trong Cài đặt dự án → Thuộc tính tập lệnh (không ghi trong code)
function khoa_(ten) { return PropertiesService.getScriptProperties().getProperty(ten) || ("chua-cai-" + Utilities.getUuid()); }
// Link chính (bản triển khai anh dùng hằng ngày). Trang mở bằng link nào cũng gọi kho qua link này,
// tránh trường hợp mở bằng link thử /dev (cần đăng nhập) làm trang báo lỗi "Unexpected token '<'".
const URL_CHINH = "https://script.google.com/macros/s/AKfycbwJX0pLLl98KodPlkcP9AjDBnBucIvGQLF-Yu025OCQ97fuDa0fIpqHG0uxDpO1ADMUjA/exec";
// Link thử: mở kèm &thu=1 thì mọi nút / link trong trang ở lại bản thử (Google không cho biết trang đang chạy từ link nào)
const URL_THU = "https://script.google.com/macros/s/AKfycbyAcBWv6RwMTQkZRUxrdrQEBaEXxkPWY1ZKp0IamrHfMxtbzugp8fkHGaryuxL-I-6l/exec";
var DANG_THU_ = false;
// Link ngắn trên GitHub Pages: viegreen.github.io/a/?<tham số> mở đúng trang này trong khung (giữ link ngắn). Link thử vẫn dùng link Apps Script.
const URL_NGAN = "https://viegreen.github.io/a/";
function urlCC_() { return DANG_THU_ ? URL_THU : URL_NGAN; }
function goc_() { return DANG_THU_ ? urlKho_() + "?" : URL_NGAN + "?"; }
function urlKho_() { if (DANG_THU_) return URL_THU; const u = ScriptApp.getService().getUrl(); return /\/exec$/.test(u) ? u : URL_CHINH; }
const HEAD_BG = ["Số báo giá", "Ngày", "Khách", "Địa điểm", "Giá báo (chưa giảm)", "Giảm %", "Giá sau giảm",
  "VAT %", "Tổng thanh toán", "Giá vốn", "Lãi", "Người báo giá", "Cập nhật lúc", "Dữ liệu (để mở lại, đừng sửa)", "Trạng thái",
  "Gọi lại lần cuối", "Đã thu (đ)", "Ngày thu", "Mã giao dịch",
  "Lịch làm (đừng sửa)", "Chi phí thực tế (đừng sửa)", "Ảnh trước/sau (đừng sửa)", "Khách xác nhận online", "Link khách (đừng sửa)",
  "Lịch khách chọn (đừng sửa)", "Nguồn khách", "Lý do mất"];
const HEAD_TV = ["Thời gian", "Ngân hàng", "Số tiền", "Nội dung", "Khớp báo giá", "Mã giao dịch"];
// Khóa riêng cho ngân hàng (SePay) gọi vào báo tiền về: URL /exec?nh=<KHOA_NH>
const KHOA_NH = khoa_("KHOA_NH");
const HEAD_CD = ["Khóa", "Giá trị JSON (đừng sửa tay)", "Cập nhật lúc"];
const HEAD_KH = ["Tên khách", "Người liên hệ", "SĐT", "Địa chỉ", "Địa bàn", "Km", "Báo giá cuối", "Ngày báo giá cuối", "Cập nhật lúc", "Dữ liệu (đừng sửa)", "Nguồn khách", "Ngày hỏi gần nhất", "Lý do mất"];
// Kho hàng: danh mục + phiếu nhập/xuất (mỗi dòng hàng 1 hàng trong sheet)
const HEAD_HH = ["Mã hàng", "Tên hàng", "Nhóm", "ĐVT", "Giá nhập", "Giá bán", "Tồn ban đầu", "Tồn tối thiểu", "Cập nhật lúc", "Giá bán sỉ", "Sỉ từ (số lượng)"];
const HEAD_PK = ["Số phiếu", "Loại", "Ngày", "Đối tác", "Mã hàng", "Tên hàng", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền", "Ghi chú", "Cập nhật lúc", "Dữ liệu (đừng sửa)"];
// Ma trang thai trong trang <-> chu hien trong Sheets
const TT = { gui: "Đã gửi", chot: "Khách chốt", xong: "Đã làm xong", mat: "Mất / không chốt" };
function ttMa_(chu) { for (const k in TT) if (TT[k] === chu || k === chu) return k; return "gui"; }

// ===== CÀI ĐẶT LỊCH LÀM + ĐIỀU KHOẢN (anh chỉnh ở đây) =====
// Điều khoản là bản nháp chung, anh sửa cho đúng chính sách thực tế của công ty.
// Để mảng rỗng [] thì khách không thấy phần điều khoản.
const GIO_LAM_MIN = "06:00";   // giờ làm sớm nhất khách được chọn
const GIO_LAM_MAX = "20:00";   // giờ làm muộn nhất khách được chọn
const DIEU_KHOAN = [
  "Báo giá áp dụng cho đúng phạm vi công việc, diện tích và địa điểm ghi trong báo giá.",
  "Nếu phát sinh thêm khối lượng hoặc hạng mục ngoài báo giá, hai bên thống nhất giá bằng tin nhắn hoặc điện thoại trước khi thực hiện.",
  "Ngày giờ làm là lịch hai bên đã thống nhất. Khách muốn đổi lịch vui lòng báo trước để VIEGREEN sắp xếp lại nhân sự.",
  "Thanh toán theo hình thức và thông tin ghi trong báo giá.",
  "Nếu chưa hài lòng với kết quả, khách vui lòng phản hồi ngay khi nghiệm thu để được xử lý."
];

const ANH_CFG_ = ["qrAnh", "dauAnh", "kyAnh"];   // ảnh trong cài đặt báo giá (QR, con dấu, chữ ký)
function ss_() {
  if (ss_.s) return ss_.s;   // mở file Sheets 1 lần mỗi lượt chạy
  const s = SpreadsheetApp.openById(SS_ID);
  ss_.s = s;
  if (!ss_.daTz) {   // giờ trong file Sheets theo giờ Việt Nam (mỗi lần chạy chỉ kiểm tra 1 lần)
    ss_.daTz = true;
    let daKt = false; try { daKt = !!CacheService.getScriptCache().get("tz_ok"); } catch (e) {}
    if (!daKt) {
      if (s.getSpreadsheetTimeZone() !== "Asia/Ho_Chi_Minh") s.setSpreadsheetTimeZone("Asia/Ho_Chi_Minh");
      try { CacheService.getScriptCache().put("tz_ok", "1", 21600); } catch (e) {}
    }
  }
  return s;
}

function sheet_(ten, head) {
  dlpCham_(ten);
  const m = sheet_.m || (sheet_.m = {});
  if (m[ten] && m[ten].n >= head.length) return m[ten].sh;   // mỗi lượt chạy chỉ tìm 1 sheet 1 lần (mỗi lần tìm mất ~90 ms)
  const s = ss_();
  let sh = m[ten] ? m[ten].sh : s.getSheetByName(ten), moi = false;
  if (!sh) {
    sh = s.insertSheet(ten);
    sh.appendRow(head);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, head.length).setFontWeight("bold");
    sh.getRange("A:B").setNumberFormat("@");
    moi = true;
  }
  const ok = sheetOk_();
  if (moi || (ok[ten] || 0) < head.length) {   // kiểm cột chỉ khi chưa kiểm trong 6 giờ qua
    if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());   // thêm cột mới vào cuối, không đụng dữ liệu cũ
    if (sh.getLastColumn() < head.length) {   // sheet tạo từ bản cũ -> bổ sung tiêu đề cột mới
      sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold");
    }
    ok[ten] = head.length; sheetOk_(ok);
  }
  m[ten] = { sh: sh, n: head.length };
  return sh;
}
function sheetOk_(luu) {   // sheet nào đã đủ cột (nhớ 6 giờ trong bộ đệm) -> khỏi kiểm cột mỗi lần mở
  const c = CacheService.getScriptCache();
  if (luu) { sheetOk_.o = luu; try { c.put("sh_ok_v1", JSON.stringify(luu), 21600); } catch (e) {} return luu; }
  if (!sheetOk_.o) { try { sheetOk_.o = JSON.parse(c.get("sh_ok_v1") || "{}") || {}; } catch (e) { sheetOk_.o = {}; } }
  return sheetOk_.o;
}

// Chay tay 1 lan (nut Chay) de cap quyen + dung file
function caiDat_goc_() {
  const s = ss_();
  s.rename("VIEGREEN - Báo giá");
  sheet_("BaoGia", HEAD_BG);
  sheet_("CaiDat", HEAD_CD);
  sheet_("KhachHang", HEAD_KH);
  sheet_("TienVe", HEAD_TV);
  sheet_("HangHoa", HEAD_HH);
  sheet_("PhieuKho", HEAD_PK).getRange("C:C").setNumberFormat("@");
  s.getSheets().forEach(function (sh) {
    if (sh.getName() !== "BaoGia" && sh.getName() !== "CaiDat" && sh.getLastRow() === 0) s.deleteSheet(sh);
  });
  Logger.log("Xong: " + s.getUrl());
}

// Mo link /exec khong kem tham so -> phat trang bao gia (tep trang.html), dien san ma ket noi
function thuMuc_(ten) {
  const it = DriveApp.getFoldersByName(ten);
  return it.hasNext() ? it.next() : DriveApp.createFolder(ten);
}
function kyTen_(so) {   // chữ ký ngắn cho link khách: không đoán được số báo giá khác
  const b = Utilities.computeHmacSha256Signature(String(so), KHOA);
  return b.slice(0, 9).map(function (x) { const h = ((x + 256) % 256).toString(16); return h.length < 2 ? "0" + h : h; }).join("");
}
// Chạy tay 1 lần trong trình soạn thảo để cấp quyền Google Drive (lưu ảnh nghiệm thu, link khách)
function capQuyen_() { thuMuc_("VIEGREEN - Ảnh nghiệm thu"); thuMuc_("VIEGREEN - Báo giá gửi khách"); Logger.log("Đã cấp quyền Drive"); }

// Giao diện trang khách. Có <base target="_top"> để link / số điện thoại trong báo giá bấm được.
const KHACH_HTML_ = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap">
<meta name="viewport" content="width=device-width,initial-scale=1"><base target="_top">
<style>
body{margin:0;background:#eef3f2;font-family:Arial,sans-serif;color:#16211f}
a{color:#0d6b61}
.giay{max-width:820px;margin:16px auto;background:#fff;padding:28px;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.08);overflow-x:auto}
.xn{max-width:820px;margin:0 auto 32px;background:#fff;border-radius:12px;padding:20px 24px;border-top:4px solid #0d6b61}
.xn label{display:block;font-weight:bold;font-size:14px;margin-top:6px}
.xn input,.xn textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid #cfdcd9;border-radius:8px;margin:4px 0 10px}
.xn input[type=checkbox]{width:auto;margin:0 8px 0 0}
.hang{display:flex;gap:12px}.hang>div{flex:1}
.dk{background:#f4f8f7;border-radius:8px;padding:10px 14px 10px 32px;font-size:14px;line-height:1.5;margin:4px 0 12px}
.xn button{background:#0d6b61;color:#fff;border:0;border-radius:8px;padding:12px 20px;font:inherit;font-weight:bold;cursor:pointer}
.xn button:disabled{opacity:.6}
.ok{color:#1d7a3e;font-weight:bold}.loi{color:#c0392b}

html{background:linear-gradient(180deg,#f8fdfb 0%,#eef8f4 55%,#e7f4ef 100%) fixed;color-scheme:light;min-height:100%}body{background:transparent!important;position:relative}body::before{content:'';position:fixed;inset:-12vmax;z-index:-1;pointer-events:none;background:radial-gradient(38vmax 38vmax at 10% 8%,rgba(94,234,212,.55),transparent 70%),radial-gradient(34vmax 34vmax at 95% 12%,rgba(190,242,100,.45),transparent 70%),radial-gradient(40vmax 40vmax at 55% 100%,rgba(125,211,252,.38),transparent 70%);animation:vgTroi 26s ease-in-out infinite alternate}body::after{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background-image:linear-gradient(rgba(13,110,96,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(13,110,96,.06) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%);mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%)}@keyframes vgTroi{0%{transform:translate(0,0) scale(1)}100%{transform:translate(3vmax,2vmax) scale(1.06)}}@media (prefers-reduced-motion:reduce){body::before{animation:none}}body{font-family:'Be Vietnam Pro',system-ui,'Segoe UI',Roboto,sans-serif!important}.giay{border-radius:20px!important;box-shadow:0 30px 70px -30px rgba(8,73,63,.35),0 0 0 1px rgba(13,110,96,.06)!important;margin-top:22px!important}.xn{background:rgba(255,255,255,.78)!important;backdrop-filter:blur(18px) saturate(150%);-webkit-backdrop-filter:blur(18px) saturate(150%);border:1px solid rgba(255,255,255,.92)!important;box-shadow:0 24px 60px -26px rgba(8,73,63,.30),0 0 0 1px rgba(13,110,96,.05),inset 0 1px 0 #fff!important;border-radius:20px}.xn{border-top:0!important;position:relative;overflow:hidden}.xn::before{content:'';position:absolute;left:0;right:0;top:0;height:4px;background:linear-gradient(90deg,#14b8a6,#10b981,#84cc16)}.xn button{background:linear-gradient(110deg,#0d9488 0%,#10b981 55%,#65a30d 100%)!important;background-size:160% 100%!important;color:#fff!important;border:0!important;box-shadow:0 12px 26px -8px rgba(16,185,129,.55),inset 0 1px 0 rgba(255,255,255,.3)!important;transition:background-position .4s,transform .15s,box-shadow .2s}.xn button:hover:not(:disabled){background-position:100% 0!important;transform:translateY(-1px)}.xn input:not([type=checkbox]),.xn textarea{background:rgba(255,255,255,.82)!important;border:1.5px solid rgba(13,110,96,.16)!important;border-radius:12px;transition:border-color .15s,box-shadow .2s}.xn input:not([type=checkbox]):focus,.xn textarea:focus{outline:0!important;border-color:#14b8a6!important;box-shadow:0 0 0 4px rgba(20,184,166,.16)!important;background:#fff!important}.dk{background:rgba(240,250,246,.8)!important;border:1px solid rgba(13,110,96,.1)}
</style></head><body>
<div class="giay"><?!= noi ?></div>
<div class="xn" id="xn">
<? if (da) { ?>
<p class="ok">✔ Báo giá đã được xác nhận: <?= da ?></p>
<? } else { ?>
<h3 style="margin-top:0;color:#0d6b61">Xác nhận đồng ý báo giá</h3>
<label>Họ tên người xác nhận *</label><input id="ten" autocomplete="name">
<label>Số điện thoại *</label><input id="sdt" type="tel" autocomplete="tel">
<div class="hang">
<div><label>Ngày làm *</label><input id="ngay" type="date" min="<?= homNay ?>"></div>
<div><label>Giờ làm *</label><input id="gio" type="time" min="<?= gioMin ?>" max="<?= gioMax ?>" step="900"></div>
</div>
<label>Địa chỉ làm việc *</label><input id="dc" value="<?= dc ?>">
<label>Ghi chú (yêu cầu thêm, lưu ý khi vào nhà…)</label><textarea id="gc" rows="2"></textarea>
<? if (dk.length) { ?>
<label>Điều khoản</label>
<ol class="dk"><? for (var j = 0; j < dk.length; j++) { ?><li><?= dk[j] ?></li><? } ?></ol>
<label style="font-weight:normal"><input type="checkbox" id="dy">Tôi đã đọc báo giá và đồng ý với các điều khoản trên.</label>
<? } ?>
<button id="nut">Đồng ý báo giá</button> <span id="tb" class="loi"></span>
<script>
var SO = <?!= soJs ?>, K = <?!= kJs ?>;
function el(id) { return document.getElementById(id); }
el("nut").onclick = function () {
  var tb = el("tb");
  var f = { ten: el("ten").value.trim(), sdt: el("sdt").value.trim(), ngay: el("ngay").value,
            gio: el("gio").value, dc: el("dc").value.trim(), gc: el("gc").value.trim() };
  if (!f.ten) { tb.textContent = "Vui lòng nhập họ tên"; return; }
  if (!f.sdt) { tb.textContent = "Vui lòng nhập số điện thoại"; return; }
  if (!f.ngay || !f.gio) { tb.textContent = "Vui lòng chọn ngày và giờ làm"; return; }
  if (!f.dc) { tb.textContent = "Vui lòng nhập địa chỉ làm việc"; return; }
  if (el("dy") && !el("dy").checked) { tb.textContent = "Vui lòng tick đồng ý với điều khoản"; return; }
  var nut = this; nut.disabled = true; tb.textContent = "Đang gửi…";
  google.script.run
    .withSuccessHandler(function (m) {
      var p = document.createElement("p"); p.className = "ok"; p.textContent = "✔ " + m;
      var x = el("xn"); x.innerHTML = ""; x.appendChild(p);
    })
    .withFailureHandler(function (e) { nut.disabled = false; tb.textContent = "Lỗi: " + e.message; })
    .khachXacNhan(SO, K, f);
};
</script>
<? } ?>
</div></body></html>`;

function trangKhach_(p) {
  const loi = function (t) { return trangLoi_(t).setTitle("Báo giá"); };
  if (!p.k || p.k !== kyTen_(p.xem)) return loi("Link không đúng hoặc đã hết hạn.");
  const sh = sheet_("BaoGia", HEAD_BG);
  const i = timDong_(sh, p.xem);
  if (i < 1) return loi("Báo giá này không còn trên hệ thống.");
  const r = sh.getRange(i, 1, 1, HEAD_BG.length).getValues()[0];
  if (!r[23]) return loi("Báo giá " + p.xem + " chưa được tạo link xem. Vui lòng liên hệ VIEGREEN.");
  let noi = "";
  try { noi = DriveApp.getFileById(String(r[23])).getBlob().getDataAsString("UTF-8"); } catch (x) { return loi("Không mở được báo giá."); }
  noi = noi.replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
  const t = HtmlService.createTemplate(KHACH_HTML_);
  t.noi = noi;
  t.da = String(r[22] || "");
  t.dc = String(r[3] || "");
  t.soJs = JSON.stringify(p.xem).replace(/</g, "\\u003c");
  t.kJs = JSON.stringify(p.k).replace(/</g, "\\u003c");
  t.homNay = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  t.gioMin = GIO_LAM_MIN;
  t.gioMax = GIO_LAM_MAX;
  t.dk = DIEU_KHOAN;
  return t.evaluate().setTitle("Báo giá " + p.xem).addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Khách bấm "Đồng ý báo giá" trên trang xem (gọi qua google.script.run). f = {ten, sdt, ngay, gio, dc, gc}
// PUBLIC: trang khách ?xem (kiểm chữ ký link)
function khachXacNhan(so, k, f) {
  if (k !== kyTen_(so)) throw new Error("Link không đúng");
  f = f || {};
  const ten = String(f.ten || "").trim().slice(0, 80);
  const sdt = String(f.sdt || "").trim().slice(0, 20);
  const dc = String(f.dc || "").trim().slice(0, 200);
  const gc = String(f.gc || "").trim().slice(0, 300);
  const ngay = String(f.ngay || ""), gio = String(f.gio || "");
  if (!ten) throw new Error("Vui lòng nhập họ tên");
  if (sdt.replace(/\D/g, "").length < 9) throw new Error("Số điện thoại chưa đúng");
  if (!dc) throw new Error("Vui lòng nhập địa chỉ làm việc");
  const m = ngay.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error("Vui lòng chọn ngày làm");
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) throw new Error("Ngày làm không hợp lệ");
  if (!/^\d{2}:\d{2}$/.test(gio)) throw new Error("Vui lòng chọn giờ làm");
  if (gio < GIO_LAM_MIN || gio > GIO_LAM_MAX) throw new Error("Giờ làm trong khoảng " + GIO_LAM_MIN + " – " + GIO_LAM_MAX);
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const homNay = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const gioNay = Utilities.formatDate(now, tz, "HH:mm");
  if (ngay < homNay || (ngay === homNay && gio <= gioNay)) throw new Error("Ngày giờ làm phải sau thời điểm hiện tại");

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("BaoGia", HEAD_BG);
    const i = timDong_(sh, so);
    if (i < 1) throw new Error("Báo giá không còn trên hệ thống");
    if (String(sh.getRange(i, 23).getValue() || "")) throw new Error("Báo giá này đã được xác nhận trước đó. Cần đổi lịch vui lòng liên hệ VIEGREEN.");
    const luc = Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm");
    const ngayVN = ngay.split("-").reverse().join("/");
    const nd = [ten, sdt, "Lịch làm: " + gio + " ngày " + ngayVN, "Địa chỉ: " + dc, gc ? "Ghi chú: " + gc : "", "(xác nhận " + luc + ")"]
      .filter(String).join(" – ");
    sh.getRange(i, 23).setNumberFormat("@").setValue(nd);
    sh.getRange(i, 25).setNumberFormat("@").setValue(JSON.stringify({ ten: ten, sdt: sdt, ngay: ngay, gio: gio, dc: dc, gc: gc, luc: luc }));
    // Điền luôn ngày giờ khách chọn vào "Lịch làm" (nếu chưa xếp) -> việc hiện ngay ở tab Lịch làm & công nợ
    const lichCu = json_(sh.getRange(i, 20).getValue()) || {};
    if (!lichCu.ngay) {
      sh.getRange(i, 20).setValue(JSON.stringify(Object.assign({}, lichCu, { ngay: ngay, gio: gio,
        gc: lichCu.gc || [gc ? "Khách ghi chú: " + gc : "", "Địa chỉ: " + dc].filter(String).join(" · ") })));
    }
    if (sh.getRange(i, 15).getValue() === TT.gui) sh.getRange(i, 15).setValue(TT.chot);
    skGhi_("xacnhan", "Khách " + ten + " xác nhận báo giá " + so + " · làm " + gio + " ngày " + ngayVN, ten, "bg", so);
    return "Cảm ơn " + ten + "! Đã xác nhận báo giá " + so + ". Lịch làm: " + gio + " ngày " + ngayVN + ". VIEGREEN sẽ liên hệ lại để xác nhận.";
  } finally {
    lock.releaseLock();
  }
}

// Link /exec không tham số: KHÔNG phát trang quản lý + mã kết nối cho người lạ.
// Trang quản lý mở bằng:  <URL /exec>?m=<KHOA>
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.wc) return trangWc_(p);
  if (p.ks) return trangKhaoSat_(p);
  if (p.xem) return trangKhach_(p);
  if (p.khoa) return xuLy_(p);
  if (p.yc !== undefined) return trangYC_(p);   // trang công khai: khách gửi yêu cầu báo giá
  if (p.nv) return trangNV_(p);   // app nhân viên thị trường (link chung, chọn tên)
  if (p.gh) return trangGH_(p);   // trang người giao hàng (bấm đã giao + thu tiền)
  DANG_THU_ = String(p.thu || "") === "1";
  if (!qlTim_(p.m)) return trangQuanLy_("");   // chưa đăng nhập / link sai: màn đăng nhập
  if (!p.tab) return trangQuanLy_(String(p.m));   // link chính mở trang quản lý; công cụ báo giá cũ: thêm &tab=bg|kho|viec|wc   // link chính mở trang quản lý; công cụ báo giá cũ: thêm &tab=bg|kho|viec|wc
  const ma = urlKho_() + "#" + KHOA;
  const html = qlChenCongCu_(HtmlService.createHtmlOutputFromFile("trang").getContent()
    .replace('const KHO_SAN = "";', "const KHO_SAN = " + JSON.stringify(ma) + ";"), p.tab, p.so, p);
  return ganFavicon_(HtmlService.createHtmlOutput(html)
    .setTitle("Báo giá VIEGREEN")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL));
}

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (x) { p = {}; }
  if (e && e.parameter && e.parameter.nh) return tienVe_(e.parameter.nh, p);
  return xuLy_(p);
}

// Ngày báo giá dạng d/M/yyyy: dòng cũ có thể đã bị Sheets đổi thành kiểu ngày
function ngayBG_(v) { return v instanceof Date ? Utilities.formatDate(v, "Asia/Ho_Chi_Minh", "d/M/yyyy") : String(v); }

function ngayChu_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
  return v ? String(v) : "";
}

// SePay (hoặc dịch vụ tương tự) gọi vào mỗi khi tài khoản có tiền về.
// Nội dung chuyển khoản có "BG261107 01" / "BG-261107-01" / "TT BG26110701" -> cộng tiền vào báo giá đó.
function tienVe_(khoa, p) {
  const kq = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  if (khoa !== KHOA_NH) return kq({ success: false, message: "sai khoa" });
  if (String(p.transferType || "in") !== "in") return kq({ success: true });
  const tien = Number(p.transferAmount || p.amount || 0);
  const nd = String(p.content || p.description || "");
  const ma = String(p.id || p.referenceCode || p.tid || "");
  const lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (x) { return kq({ success: false, message: "busy" }); }
  try {
    const m = nd.toUpperCase().match(/BG[-\s]?(\d{6})[-\s]?(\d{2,3})(?!\d)/);
    const so = m ? "BG-" + m[1] + "-" + m[2] : "";
    const sh = sheet_("BaoGia", HEAD_BG);
    const i = so ? timDong_(sh, so) : -1;
    let khop = "";
    if (i > 0) {
      const cu = sh.getRange(i, 17, 1, 3).getValues()[0];
      const daCo = !!ma && String(cu[2] || "").split(",").indexOf(ma) >= 0;
      if (!daCo) {
        sh.getRange(i, 18).setNumberFormat("@");
        sh.getRange(i, 17, 1, 3).setValues([[(Number(cu[0]) || 0) + tien, String(p.transactionDate || ngayChu_(new Date())), [cu[2], ma].filter(String).join(",")]]);
        if (sh.getRange(i, 15).getValue() === TT.gui) sh.getRange(i, 15).setValue(TT.chot);   // khách đã chuyển tiền = đã chốt
        try { baoTienVe_(so, tien); } catch (x) { Logger.log("Báo tiền về: " + x); }
      }
      khop = so;
    }
    sheet_("TienVe", HEAD_TV).appendRow([String(p.transactionDate || new Date()), String(p.gateway || ""), tien, nd, khop || (so ? so + " (không thấy)" : ""), ma]);
    skGhi_("tien", "Tiền về " + tien.toLocaleString("vi-VN") + " đ" + (khop ? " · khớp " + khop : " · chưa khớp báo giá") + (nd ? " · “" + nd.slice(0, 60) + "”" : ""), String(p.gateway || ""), "no", khop);
    return kq({ success: true });
  } finally {
    lock.releaseLock();
  }
}

// Tổng tiền 1 phiếu xuất: tiền hàng − giảm giá (% hoặc số tiền trên cả đơn) + VAT
function tienPhieu_(p) {
  const t = (p.dong || []).reduce(function (s, x) { return s + (+x.sl || 0) * (+x.gia || 0); }, 0);
  const g = p.giamPct ? Math.round(t * Math.min(100, Math.max(0, +p.giam || 0)) / 100) : Math.min(t, Math.max(0, +p.giam || 0));
  const sau = t - g;
  return sau + Math.round(sau * Math.max(0, +p.vat || 0) / 100);
}
function json_(v) { try { return v ? JSON.parse(v) : null; } catch (x) { return null; } }

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function chuan_(s) { return String(s || "").trim().toLowerCase().replace(/\s+/g, " "); }
function timKhach_(sh, ten) {
  const n = sh.getLastRow();
  if (n < 2) return -1;
  const v = sh.getRange(2, 1, n - 1, 1).getValues(), k = chuan_(ten);
  for (let i = 0; i < v.length; i++) if (chuan_(v[i][0]) === k) return i + 2;
  return -1;
}

function timDong_(sh, so) {
  const n = sh.getLastRow();
  if (n < 2) return -1;
  const v = sh.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < v.length; i++) if (String(v[i][0]) === String(so)) return i + 2;
  return -1;
}

// Xóa mọi dòng của 1 phiếu (theo số phiếu, hoặc theo id nếu phiếu bị đổi số khi sửa)
function xoaPhieu_(sh, so, id) {
  const n = sh.getLastRow();
  if (n < 2) return;
  const v = sh.getRange(2, 1, n - 1, HEAD_PK.length).getValues();
  const cuaId = {};
  if (id) v.forEach(function (r) { if (r[12]) { try { if (JSON.parse(r[12]).id === id) cuaId[String(r[0])] = 1; } catch (x) {} } });
  for (let i = v.length - 1; i >= 0; i--) {
    const s = String(v[i][0]);
    if (s === String(so) || cuaId[s]) sh.deleteRow(i + 2);
  }
}

function xuLy_(p) {
  if (p.khoa !== KHOA) return out_({ ok: false, loi: "Sai mã kết nối" });
  if (DLP_DOC_LENH_[p.lenh]) DLP_CHI_DOC_ = true;   // lệnh chỉ đọc: không làm mất bộ đệm trang quản lý
  if (p.lenh === "anhLay") {   // lấy ảnh để chèn vào biên bản nghiệm thu
    try { return out_({ ok: true, b64: Utilities.base64Encode(DriveApp.getFileById(p.id).getBlob().getBytes()) }); }
    catch (err) { return out_({ ok: false, loi: String(err) }); }
  }
  if (p.lenh === "pdf") {   // xuất PDF (đã kiểm tra mã khóa ở trên), chạy trước khi giữ khóa để webhook ngân hàng không phải chờ
    try {
      const pdf = Utilities.newBlob(String(p.html || ""), MimeType.HTML, "baogia.html").getAs(MimeType.PDF);
      return out_({ ok: true, b64: Utilities.base64Encode(pdf.getBytes()) });
    } catch (err) { return out_({ ok: false, loi: String(err) }); }
  }
  if (p.lenh === "dich") {   // dịch tự động bằng Google Dịch có sẵn trong Apps Script (không cần giữ khóa sheet)
    const ma = { en: "en", ko: "ko", zh: "zh-CN" }[p.ng];
    if (!ma) return out_({ ok: false, loi: "Ngôn ngữ lạ" });
    try {
      const ds = (Array.isArray(p.ds) ? p.ds : []).slice(0, 300).map(function (t) {
        t = String(t || "");
        return t.trim() ? LanguageApp.translate(t.slice(0, 5000), "vi", ma, p.html ? { contentType: "html" } : {}) : "";
      });
      return out_({ ok: true, ds: ds });
    } catch (err) { return out_({ ok: false, loi: String(err) }); }
  }
  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (x) { return out_({ ok: false, loi: "Kho Google đang bận, thử lại sau vài giây" }); }
  try {
    if (p.lenh === "thu") return out_({ ok: true, ten: ss_().getName() });
    if (p.lenh === "maNH") return out_({ ok: true, url: urlKho_() + "?nh=" + KHOA_NH });

    if (p.lenh === "ds") {
      const sh = sheet_("BaoGia", HEAD_BG);
      const n = sh.getLastRow();
      const v = n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_BG.length).getValues();
      return out_({ ok: true, ds: v.filter(function (r) { return r[0]; }).map(function (r) {
        let st = null;
        try { st = r[13] ? JSON.parse(r[13]) : null; } catch (x) { st = null; }
        const lk = json_(r[24]);   // lịch khách chọn khi xác nhận online (bản cũ chưa ghi vào cột Lịch làm)
        return { so: String(r[0]), ngay: ngayBG_(r[1]), khach: r[2], dc: r[3], tong: r[8], loi: r[10], von: +r[9] || 0, tt: ttMa_(r[14]), st: st,
          goi: +r[15] || 0, thu: +r[16] || 0, ngayThu: ngayChu_(r[17]),
          lich: json_(r[19]) || (lk && lk.ngay ? { ngay: lk.ngay, gio: lk.gio || "", gc: lk.gc ? "Khách ghi chú: " + lk.gc : "" } : null), ttc: json_(r[20]), anh: json_(r[21]) || [], xn: String(r[22] || ""), lichKhach: json_(r[24]), nguon: String(r[25] || ""), lyDo: String(r[26] || "") };
      }) });
    }

    if (p.lenh === "trangThai") {
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i > 0) sh.getRange(i, 15).setValue(TT[p.tt] || TT.gui);
      if (i > 0 && p.lyDo !== undefined) sh.getRange(i, 27).setValue(p.tt === "mat" ? String(p.lyDo || "") : "");
      return out_({ ok: i > 0, loi: i > 0 ? "" : "Không thấy số báo giá " + p.so });
    }

    if (p.lenh === "goi") {   // ghi lần gọi lại khách gần nhất (mili giây)
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i > 0) sh.getRange(i, 16).setValue(Number(p.luc) || Date.now());
      return out_({ ok: i > 0 });
    }

    if (p.lenh === "daThu") {   // đánh dấu thu tiền bằng tay (tiền mặt, chuyển khoản không có nội dung...)
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i > 0) { sh.getRange(i, 18).setNumberFormat("@"); sh.getRange(i, 17, 1, 2).setValues([[Number(p.tien) || 0, p.tien ? Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm") : ""]]); }
      return out_({ ok: i > 0 });
    }

    if (p.lenh === "dsKhach") {
      const sh = sheet_("KhachHang", HEAD_KH);
      const n = sh.getLastRow();
      const v = n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_KH.length).getValues();
      return out_({ ok: true, ds: v.filter(function (r) { return r[0]; }).map(function (r) {
        let k = null;
        try { k = r[9] ? JSON.parse(r[9]) : null; } catch (x) { k = null; }
        return k || { ten: String(r[0]), lh: r[1], sdt: String(r[2]), dc: r[3], kvTen: r[4], km: r[5], nguon: String(r[10] || "") };
      }) });
    }

    if (p.lenh === "luuKhach") {
      const k = p.kh || {};
      if (!k.ten) return out_({ ok: false, loi: "Thiếu tên khách" });
      const sh = sheet_("KhachHang", HEAD_KH);
      const row = [k.ten, k.lh || "", k.sdt || "", k.dc || "", k.kvTen || "", k.km || "", k.so || "", k.lanCuoi || "", new Date(), JSON.stringify(k), k.nguon || "", (k.hoiDs || []).slice(-1)[0] || "", k.mat ? (k.lyDo || "") : ""];
      const i = timKhach_(sh, k.ten);
      if (i > 0) sh.getRange(i, 1, 1, row.length).setValues([row]);
      else sh.appendRow(row);
      return out_({ ok: true });
    }

    if (p.lenh === "xoaKhach") {
      const sh = sheet_("KhachHang", HEAD_KH);
      let i;
      while ((i = timKhach_(sh, p.ten)) > 0) sh.deleteRow(i);
      return out_({ ok: true });
    }

    if (p.lenh === "dungMa" || p.lenh === "boMa") {   // bấm "Dùng mã": khoá mã cho báo giá này ngay (không ai dùng lại được); "Bỏ mã": nhả ra
      if (!p.so) return out_({ ok: false, loi: "Nhập số báo giá trước khi dùng mã" });
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try {
        if (p.lenh === "boMa") { mgGhi_(p.so, p.khach || "", {}); return out_({ ok: true }); }
        const m = mgKiem_(p.ma, p.so);
        mgGhi_(p.so, p.khach || "", { mg: m.ma, sdtkh: p.sdt || "" });
        return out_({ ok: true, ma: m.ma, pct: m.pct, max: m.max, tu: m.chu.khach, phieu: !!m.chu.phieu, daDung: true });
      } catch (x) { return out_({ ok: false, loi: x.message }); } finally { lock.releaseLock(); }
    }

    if (p.lenh === "maGiam") {   // công cụ báo giá kiểm tra mã giảm giá / giới thiệu
      try { const m = mgKiem_(p.ma, p.so); return out_({ ok: true, ma: m.ma, pct: m.pct, max: m.max, tu: m.chu.khach, phieu: !!m.chu.phieu, daDung: !!p.so && mgDs_().some(function (x) { return x.ma === m.ma && x.so === String(p.so); }) }); }
      catch (x) { return out_({ ok: false, loi: x.message }); }
    }

    if (p.lenh === "luu") {
      const b = p.bg || {};
      if (!b.so) return out_({ ok: false, loi: "Thiếu số báo giá" });
      const sh = sheet_("BaoGia", HEAD_BG);
      let i = timDong_(sh, b.so);
      if (i > 0 && chuan_(sh.getRange(i, 3).getValue()) !== chuan_(b.khach)) {   // số này đã là báo giá của khách khác
        const m = String(b.so).match(/^(BG-\d{6}-)(\d+)$/);
        if (m) { let k = +m[2], moi; do { k++; moi = m[1] + (k < 10 ? "0" : "") + k; } while (timDong_(sh, moi) > 0); b.so = moi; i = -1; }
      }
      const ttCu = i > 0 ? sh.getRange(i, 15).getValue() : "";
      if (b.st && b.st.f) b.st.f.sobg = b.so;
      const row = [b.so, b.ngay, b.khach, b.dc, b.gia, b.ck, b.giaCK, b.vat, b.tong, b.von, b.loi, b.nguoi,
        new Date(), JSON.stringify(b.st || null), ttCu || TT[b.tt] || TT.gui];
      const dongLuu = i > 0 ? i : sh.getLastRow() + 1;
      if (sh.getMaxRows() < dongLuu) sh.insertRowsAfter(sh.getMaxRows(), 20);
      sh.getRange(dongLuu, 2).setNumberFormat("@");   // giữ nguyên chữ ngày, không để Sheets tự đổi
      sh.getRange(dongLuu, 1, 1, row.length).setValues([row]);
      i = dongLuu;
      try { mgGhi_(b.so, b.khach, b.st && b.st.f); } catch (x) { Logger.log("Ghi mã giảm giá: " + x); }
      if (b.st && b.st.f && b.st.f.nguon !== undefined) sh.getRange(i, 26).setValue(b.st.f.nguon || "");
      const lkId = String(sh.getRange(i, 24).getValue() || ""), daXN = !!String(sh.getRange(i, 23).getValue() || "");
      return out_({ ok: true, so: b.so, coLink: !!lkId && !daXN, daXN: !!lkId && daXN });
    }

    if (p.lenh === "xoa") {
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i > 0) sh.deleteRow(i);
      try { mgGhi_(p.so, "", {}); } catch (x) {}
      return out_({ ok: true });
    }

    if (p.lenh === "capNhat") {   // lịch làm / chi phí thực tế của 1 báo giá
      const cot = { lich: 20, ttc: 21 }[p.truong];
      if (!cot) return out_({ ok: false, loi: "Trường lạ" });
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i > 0) sh.getRange(i, cot).setValue(p.gt ? JSON.stringify(p.gt) : "");
      return out_({ ok: i > 0, loi: i > 0 ? "" : "Không thấy số báo giá " + p.so + " trên kho" });
    }

    if (p.lenh === "anhLen") {   // ảnh trước / sau khi làm (đã thu nhỏ ở máy)
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i < 1) return out_({ ok: false, loi: "Không thấy số báo giá " + p.so + " trên kho" });
      const blob = Utilities.newBlob(Utilities.base64Decode(String(p.b64 || "")), "image/jpeg", p.so + "-" + (p.loai || "anh") + "-" + Date.now() + ".jpg");
      const f = thuMuc_("VIEGREEN - Ảnh nghiệm thu").createFile(blob);
      const ds = json_(sh.getRange(i, 22).getValue()) || [];
      const a = { id: f.getId(), loai: p.loai === "sau" ? "sau" : "truoc", luc: Date.now() };
      ds.push(a);
      sh.getRange(i, 22).setValue(JSON.stringify(ds));
      return out_({ ok: true, anh: a, ds: ds });
    }

    if (p.lenh === "anhXoa") {
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i < 1) return out_({ ok: false, loi: "Không thấy số báo giá" });
      const ds = (json_(sh.getRange(i, 22).getValue()) || []).filter(function (a) { return a.id !== p.id; });
      sh.getRange(i, 22).setValue(JSON.stringify(ds));
      try { DriveApp.getFileById(p.id).setTrashed(true); } catch (x) {}
      return out_({ ok: true, ds: ds });
    }

    if (p.lenh === "linkKhach") {   // lưu bản báo giá để khách mở bằng link và bấm xác nhận
      const sh = sheet_("BaoGia", HEAD_BG);
      const i = timDong_(sh, p.so);
      if (i < 1) return out_({ ok: false, loi: "Không thấy số báo giá " + p.so + " trên kho" });
      const cu = String(sh.getRange(i, 24).getValue() || "");
      if (p.capNhat) {   // tự cập nhật khi lưu lại báo giá: chỉ thay bản khách đang xem, không gửi email / thông báo
        if (!cu) return out_({ ok: true, capNhat: false });
        if (String(sh.getRange(i, 23).getValue() || "")) return out_({ ok: true, capNhat: false, daXN: true });   // khách đã đồng ý: giữ đúng bản khách đã xác nhận
        if (!String(p.html || "").trim()) return out_({ ok: false, loi: "Thiếu nội dung báo giá" });
        const f2 = thuMuc_("VIEGREEN - Báo giá gửi khách").createFile(p.so + ".html", String(p.html), MimeType.HTML);
        sh.getRange(i, 24).setValue(f2.getId());
        try { DriveApp.getFileById(cu).setTrashed(true); } catch (x) {}
        return out_({ ok: true, capNhat: true });
      }
      if (cu) { try { DriveApp.getFileById(cu).setTrashed(true); } catch (x) {} }
      const f = thuMuc_("VIEGREEN - Báo giá gửi khách").createFile(p.so + ".html", String(p.html || ""), MimeType.HTML);
      sh.getRange(i, 24).setValue(f.getId());
      try { ycGanBaoGia_(p.so); } catch (x) { Logger.log("Gắn báo giá cho khách web: " + x); }   // khách đã gửi yêu cầu trên web: hiện ở trang theo dõi + tự gửi email
      return out_({ ok: true, url: goc_() + "xem=" + encodeURIComponent(p.so) + "&k=" + kyTen_(p.so) });
    }

    if (p.lenh === "dsHang") {
      const sh = sheet_("HangHoa", HEAD_HH);
      const n = sh.getLastRow();
      const v = n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_HH.length).getValues();
      return out_({ ok: true, ds: v.filter(function (r) { return r[0]; }).map(function (r) {
        return { ma: String(r[0]), ten: String(r[1]), nhom: String(r[2]), dv: String(r[3]), giaNhap: +r[4] || 0, giaBan: +r[5] || 0, tonDau: +r[6] || 0, tonMin: +r[7] || 0, giaSi: +r[9] || 0, siTu: +r[10] || 0 };
      }) });
    }

    if (p.lenh === "luuHang") {   // ghi đè cả danh mục
      const ds = Array.isArray(p.ds) ? p.ds : [];
      const sh = sheet_("HangHoa", HEAD_HH);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, HEAD_HH.length).clearContent();
      const now = new Date();
      if (ds.length) sh.getRange(2, 1, ds.length, HEAD_HH.length).setValues(ds.map(function (h) {
        return [String(h.ma || ""), h.ten || "", h.nhom || "", h.dv || "", +h.giaNhap || 0, +h.giaBan || 0, +h.tonDau || 0, +h.tonMin || 0, now, +h.giaSi || 0, +h.siTu || 0];
      }));
      return out_({ ok: true });
    }

    if (p.lenh === "dsPhieu") {
      const sh = sheet_("PhieuKho", HEAD_PK);
      const n = sh.getLastRow();
      const v = n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_PK.length).getValues();
      const theoSo = {}, thuTu = [];
      v.forEach(function (r) {
        const so = String(r[0]); if (!so) return;
        if (!theoSo[so]) {
          let js = null; try { js = r[12] ? JSON.parse(r[12]) : null; } catch (x) { js = null; }
          const ngay = r[2] instanceof Date ? Utilities.formatDate(r[2], Session.getScriptTimeZone(), "yyyy-MM-dd") : String(r[2]);
          theoSo[so] = js || { id: "s" + so, so: so, loai: r[1] === "Xuất" ? "xuat" : "nhap", ngay: ngay, doiTac: String(r[3]), ghiChu: String(r[10]), dong: [] };
          theoSo[so]._js = !!js; thuTu.push(so);
        }
        if (!theoSo[so]._js) theoSo[so].dong.push({ ma: String(r[4]), sl: +r[7] || 0, gia: +r[8] || 0 });
      });
      return out_({ ok: true, ds: thuTu.map(function (so) { const x = theoSo[so]; delete x._js; return x; }) });
    }

    if (p.lenh === "luuPhieu") {
      const ph = p.p || {};
      if (!ph.so) return out_({ ok: false, loi: "Thiếu số phiếu" });
      const sh = sheet_("PhieuKho", HEAD_PK);
      // Số phiếu đã thuộc về phiếu khác (2 máy lập cùng lúc) -> cấp số kế tiếp còn trống
      const n0 = sh.getLastRow();
      const v0 = n0 < 2 ? [] : sh.getRange(2, 1, n0 - 1, HEAD_PK.length).getValues();
      const idCua = function (r) { try { return r[12] ? JSON.parse(r[12]).id : ""; } catch (x) { return ""; } };
      if (v0.some(function (r) { return String(r[0]) === String(ph.so) && r[12] && idCua(r) !== ph.id; })) {
        const m = String(ph.so).match(/^(.*-)(\d+)$/), dau = m ? m[1] : ph.so + "-";
        const co = {}; v0.forEach(function (r) { co[String(r[0])] = 1; });
        let k = m ? +m[2] : 0, moi;
        do { k++; moi = dau + (k < 10 ? "0" : "") + k; } while (co[moi]);
        ph.so = moi;
      }
      xoaPhieu_(sh, ph.so, ph.id);
      const hh = {};
      const sv = sheet_("HangHoa", HEAD_HH), m = sv.getLastRow();
      if (m > 1) sv.getRange(2, 1, m - 1, 4).getValues().forEach(function (r) { hh[String(r[0])] = r; });
      const now = new Date();
      const rows = (ph.dong || []).map(function (d, i) {
        const h = hh[d.ma] || [];
        return [ph.so, ph.loai === "xuat" ? "Xuất" : "Nhập", ph.ngay || "", ph.doiTac || "", d.ma, h[1] || "", h[3] || "",
          +d.sl || 0, +d.gia || 0, (+d.sl || 0) * (+d.gia || 0), ph.ghiChu || "", now, i === 0 ? JSON.stringify(ph) : ""];
      });
      if (rows.length) {
        const r0 = sh.getLastRow() + 1;
        sh.getRange(r0, 3, rows.length, 1).setNumberFormat("@");
        sh.getRange(r0, 1, rows.length, HEAD_PK.length).setValues(rows);
      }
      return out_({ ok: true, so: ph.so });
    }

    if (p.lenh === "xoaPhieu") {
      xoaPhieu_(sheet_("PhieuKho", HEAD_PK), p.so, "");
      return out_({ ok: true });
    }

    if (p.lenh === "docCfg") {
      const sh = sheet_("CaiDat", HEAD_CD);
      const i = timDong_(sh, "cfg");
      const cfg = i > 0 ? JSON.parse(sh.getRange(i, 2).getValue()) : null;
      ANH_CFG_.forEach(function (khoa) {   // ảnh lớn lưu tách nhiều dòng "<khoá>#0", "#1"…
        if (!cfg || cfg[khoa] !== "#tach") return;
        let anh = "", k = 0, j;
        while ((j = timDong_(sh, khoa + "#" + k)) > 0) { anh += String(sh.getRange(j, 2).getValue()); k++; }
        cfg[khoa] = anh;
      });
      return out_({ ok: true, cfg: cfg });
    }

    if (p.lenh === "luuCfg") {
      const sh = sheet_("CaiDat", HEAD_CD);
      const c = {}, goc = p.cfg || {}; for (const key in goc) c[key] = goc[key];
      ANH_CFG_.forEach(function (khoa) {   // ô Sheets tối đa 50.000 ký tự: ảnh tách ra dòng riêng để ô "cfg" không bị đầy
        const anh = String(c[khoa] || ""); let j;
        if (anh === "#tach") return;   // bản gửi lên chưa ghép ảnh: giữ nguyên các dòng ảnh cũ
        while ((j = timDong_(sh, khoa + "#0")) > 0) { for (let k = 0; (j = timDong_(sh, khoa + "#" + k)) > 0; k++) sh.deleteRow(j); }
        if (anh.length > 2000) {
          c[khoa] = "#tach";
          for (let k = 0; k * 40000 < anh.length; k++) sh.appendRow([khoa + "#" + k, anh.substr(k * 40000, 40000), new Date()]);
        }
      });
      const row = ["cfg", JSON.stringify(c), new Date()];
      const i = timDong_(sh, "cfg");
      if (i > 0) sh.getRange(i, 1, 1, 3).setValues([row]);
      else sh.appendRow(row);
      qlCfgXoa_();
      return out_({ ok: true });
    }

    if (String(p.lenh).indexOf("wc") === 0) { const kq = wcLenh_(p); if (kq) return out_(kq); }

    return out_({ ok: false, loi: "Lệnh lạ" });
  } catch (err) {
    return out_({ ok: false, loi: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// ===== BẢN TIN NHẮC VIỆC HẰNG NGÀY =====
// Chỉ gửi tới địa chỉ cố định này, không gửi cho khách. Ngày không có gì cần nhắc thì không gửi.
const MAIL_BAN_TIN = "viegreenbn@gmail.com";
const NGAY_NHAC_ANH = 30;   // chỉ nhắc thiếu ảnh với công trình xong trong số ngày này

function ngayVN_(v) {
  if (v instanceof Date) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
  const s = String(v || "");
  let m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function esc_(s) { return String(s === undefined || s === null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function tien_(n) { return String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " đ"; }
function ngayChuVN_(d) { return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); }

// Tính nội dung bản tin từ dữ liệu đã đọc. d = {bg, goiSau, han, hang, dongKho, xuat, nay, homNayIso}
function banTinTinh_(d) {
  const NGAY = 86400000, homNay = ngayVN_(d.homNayIso), bg = d.bg;
  const homNayViec = bg.filter(function (x) { return x.tt === "chot" && x.lich && x.lich.ngay === d.homNayIso; })
    .sort(function (a, b) { return String(a.lich.gio || "").localeCompare(String(b.lich.gio || "")); });
  const goiLai = bg.filter(function (x) {
    const gui = ngayVN_(x.ngay); if (x.tt !== "gui" || !gui) return false;
    return Math.floor((d.nay - Math.max(+gui, +x.goi || 0)) / NGAY) >= d.goiSau;
  });
  const quaHan = [];
  bg.forEach(function (x) {
    if ((x.tt !== "chot" && x.tt !== "xong") || (+x.thu || 0) >= (+x.tong || 0)) return;
    const moc = ngayVN_(x.lich && x.lich.ngay) || ngayVN_(x.ngay) || homNay;
    const tre = Math.floor((homNay - moc) / NGAY) - d.han;
    if (tre > 0) quaHan.push({ khach: x.khach, ct: "Báo giá " + x.so, con: (+x.tong || 0) - (+x.thu || 0), tre: tre });
  });
  d.xuat.forEach(function (p) {
    if (!p.phai || (+p.thu || 0) >= p.phai) return;
    const moc = ngayVN_(p.ngay) || homNay, tre = Math.floor((homNay - moc) / NGAY) - d.han;
    if (tre > 0) quaHan.push({ khach: p.doiTac, ct: "Phiếu xuất " + p.so, con: p.phai - (+p.thu || 0), tre: tre });
  });
  quaHan.sort(function (a, b) { return b.tre - a.tre; });
  const ton = {};
  d.dongKho.forEach(function (r) { ton[r.ma] = (ton[r.ma] || 0) + (r.loai === "Xuất" ? -1 : 1) * (+r.sl || 0); });
  const hetHang = d.hang.map(function (h) { return { ten: h.ten, dv: h.dv, min: +h.tonMin || 0, con: (+h.tonDau || 0) + (ton[h.ma] || 0) }; })
    .filter(function (h) { return h.min > 0 && h.con <= h.min; });
  const thieuAnh = bg.filter(function (x) {
    if (x.tt !== "xong") return false;
    const moc = ngayVN_(x.lich && x.lich.ngay) || ngayVN_(x.ngay);
    if (!moc || (homNay - moc) / NGAY > NGAY_NHAC_ANH) return false;
    const a = x.anh || [];
    return !a.some(function (y) { return y.loai === "truoc"; }) || !a.some(function (y) { return y.loai === "sau"; });
  });
  const muc = function (ten, ds, dong) {
    return !ds.length ? "" : '<h3 style="color:#0d6b61;margin:16px 0 6px">' + esc_(ten) + " (" + ds.length + ')</h3><ul style="margin:0;padding-left:20px">' +
      ds.map(function (x) { return "<li>" + dong(x) + "</li>"; }).join("") + "</ul>";
  };
  const html = muc("Công trình hôm nay", homNayViec, function (x) { const l = x.lich;
      return (l.gio ? "<b>" + esc_(l.gio) + "</b> · " : "") + "<b>" + esc_(x.khach) + "</b> · " + esc_(x.dc) + (l.tTruong ? " · Tổ trưởng: " + esc_(l.tTruong) + (l.tSdt ? " (" + esc_(l.tSdt) + ")" : "") : "") + (l.doi ? " · Đội: " + esc_(l.doi) : ""); }) +
    muc("Khách cần gọi lại", goiLai, function (x) { const f = (x.st && x.st.f) || {}; return "<b>" + esc_(x.khach) + "</b>" + (f.sdtkh ? " · " + esc_(f.sdtkh) : "") + " · " + esc_(x.so) + " · " + tien_(x.tong); }) +
    muc("Công nợ quá hạn", quaHan, function (o) { return "<b>" + esc_(o.khach) + "</b> · " + esc_(o.ct) + " · còn " + tien_(o.con) + " · quá " + o.tre + " ngày"; }) +
    muc("Hàng dưới tồn tối thiểu", hetHang, function (h) { return "<b>" + esc_(h.ten) + "</b> · còn " + h.con + " " + esc_(h.dv) + " (tối thiểu " + h.min + ")"; }) +
    muc("Khu vệ sinh hôm qua làm thiếu lượt", d.wcThieu || [], function (w) { return "<b>" + esc_(w.truong) + "</b> · " + esc_(w.khu) + " · làm " + w.lam + "/" + w.can + " lượt"; }) +
    muc("Bài đăng chờ anh duyệt", d.baiCho || [], function (b) { return "<b>" + esc_(b.dv || "Bài") + "</b>" + (b.kv ? " · " + esc_(b.kv) : "") + " · " + esc_(b.ma) + (b.luc ? " · gửi " + esc_(b.luc) : "") + " · " + esc_(b.tt); }) +
    muc("Công trình đã xong còn thiếu ảnh", thieuAnh, function (x) { const a = x.anh || [], t = a.some(function (y) { return y.loai === "truoc"; }), s = a.some(function (y) { return y.loai === "sau"; });
      return "<b>" + esc_(x.khach) + "</b> · " + esc_(x.so) + " · thiếu ảnh " + (!t && !s ? "trước và sau" : !t ? "trước" : "sau"); });
  return { n: homNayViec.length + goiLai.length + quaHan.length + hetHang.length + thieuAnh.length + (d.wcThieu || []).length + (d.baiCho || []).length, html: html };
}

function banTinDocDuLieu_() {
  const tz = "Asia/Ho_Chi_Minh", now = new Date();
  const sb = sheet_("BaoGia", HEAD_BG), nb = sb.getLastRow();
  const bg = (nb < 2 ? [] : sb.getRange(2, 1, nb - 1, HEAD_BG.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    const lk = json_(r[24]);
    return { so: String(r[0]), ngay: r[1], khach: String(r[2]), dc: String(r[3]), tong: +r[8] || 0, tt: ttMa_(r[14]), st: json_(r[13]), goi: +r[15] || 0, thu: +r[16] || 0,
      lich: json_(r[19]) || (lk && lk.ngay ? lk : null), anh: json_(r[21]) || [] };
  });
  const sc = sheet_("CaiDat", HEAD_CD), ic = timDong_(sc, "cfg"), cfg = ic > 0 ? (json_(sc.getRange(ic, 2).getValue()) || {}) : {};
  const sh = sheet_("HangHoa", HEAD_HH), nh = sh.getLastRow();
  const hang = (nh < 2 ? [] : sh.getRange(2, 1, nh - 1, HEAD_HH.length).getValues()).filter(function (r) { return r[0]; })
    .map(function (r) { return { ma: String(r[0]), ten: String(r[1]), dv: String(r[3]), tonDau: +r[6] || 0, tonMin: +r[7] || 0 }; });
  const sp = sheet_("PhieuKho", HEAD_PK), np = sp.getLastRow(), dongP = np < 2 ? [] : sp.getRange(2, 1, np - 1, HEAD_PK.length).getValues();
  const xuat = [];
  dongP.forEach(function (r) { const p = json_(r[12]); if (!p || p.loai !== "xuat" || !p.doiTac) return;
    xuat.push({ so: p.so, ngay: p.ngay, doiTac: p.doiTac, thu: +p.daThu || 0, phai: tienPhieu_(p) }); });
  return { bg: bg, goiSau: Math.max(1, +cfg.goiSau || 3), han: cfg.hanTT === undefined || cfg.hanTT === null ? 15 : +cfg.hanTT, hang: hang,
    dongKho: dongP.filter(function (r) { return r[0]; }).map(function (r) { return { loai: String(r[1]), ma: String(r[4]), sl: +r[7] || 0 }; }), xuat: xuat, wcThieu: wcThieuHomQua_(now), baiCho: banTinBaiCho_(), nay: now.getTime(), homNayIso: Utilities.formatDate(now, tz, "yyyy-MM-dd") };
}

// ===== Bài đăng chờ duyệt (app VIEGREEN Dang bai, cùng tài khoản) — hiện trong bản tin sáng =====
const SS_DANG_BAI = "13FzANi2XJ9PX6EEpsTibBUcfETgDlFJ5_UvsiLGRk8I";
const TT_BAI_CHO = { cho_duyet: "Chờ anh duyệt" };   // trợ lý soạn xong -> cho_duyet; anh duyệt (app quản lý / app Đăng bài) -> da_duyet -> trợ lý mới hẹn giờ
function banTinBaiCho_() {
  const c = CacheService.getScriptCache();
  try { const s = c.get("bai_cho_v1"); if (s) return JSON.parse(s); } catch (e) {}
  const v = banTinBaiCho0_();
  try { const s = JSON.stringify(v); if (s.length < 90000) c.put("bai_cho_v1", s, 900); } catch (e) {}
  return v;
}
function banTinBaiCho0_() {
  try {
    const sh = SpreadsheetApp.openById(SS_DANG_BAI).getSheetByName("Bai");
    if (!sh || sh.getLastRow() < 2) return [];
    const v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
    const c = function (ten, md) { const i = h.indexOf(ten); return i >= 0 ? i : md; };
    const iMa = c("Mã", 0), iLuc = 1, iDv = c("Dịch vụ", 3), iKv = c("Khu vực", 4), iTt = c("Trạng thái", 8);
    return v.slice(1).filter(function (r) { return r[iMa] && TT_BAI_CHO[String(r[iTt])]; }).map(function (r) {
      return { ma: String(r[iMa]), luc: r[iLuc] instanceof Date ? ngayChuVN_(r[iLuc]) : "", dv: String(r[iDv] || ""), kv: String(r[iKv] || ""), tt: TT_BAI_CHO[String(r[iTt])] };
    });
  } catch (x) { Logger.log("Không đọc được sheet Đăng bài: " + x); return []; }   // lỗi bên Đăng bài không làm hỏng bản tin
}
// ===== DUYỆT BÀI FANPAGE NGAY TRÊN APP QUẢN LÝ: đọc / ghi sheet "Bai" của app Đăng bài (cùng tài khoản), cùng luật với app Đăng bài =====
const BAI_I = { ma: 0, luc: 1, ten: 2, dv: 3, kv: 4, gc: 5, truoc: 6, sau: 7, tt: 8, nd: 9, anhBai: 10, ngay: 11, gop: 12, them: 13, bg: 14, album: 15 };
function baiSh_() { const sh = SpreadsheetApp.openById(SS_DANG_BAI).getSheetByName("Bai"); if (!sh) throw new Error("Không thấy sheet bài đăng của app Đăng bài"); return sh; }
function baiIds_(s) { return String(s == null ? "" : s).split(",").map(function (x) { return x.trim(); }).filter(String); }
function baiDong_(r, tz) {
  const f = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, "dd/MM/yyyy HH:mm") : String(v || ""); }, I = BAI_I;
  return { ma: String(r[I.ma]), luc: f(r[I.luc]), ten: String(r[I.ten] || ""), dv: String(r[I.dv] || ""), kv: String(r[I.kv] || ""), gc: String(r[I.gc] || ""), tt: String(r[I.tt] || ""),
    nd: String(r[I.nd] || ""), anhBai: String(r[I.anhBai] || ""), truoc: String(r[I.truoc] || ""), sau: String(r[I.sau] || ""), ngay: f(r[I.ngay]), gop: String(r[I.gop] || ""),
    them: baiIds_(r[I.them]), album: baiIds_(r[I.album]) };
}
function baiDs_() {
  const sh = baiSh_(), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 16).getValues().filter(function (r) { return r[0]; }).map(function (r) { return baiDong_(r, tz); }).reverse().slice(0, 120);
}
// PUBLIC (app quản lý, đã đăng nhập): danh sách bài gần đây
function qlBaiDs(k) { qlKt_(k); return JSON.stringify(baiDs_()); }
// PUBLIC: ảnh của bài (chỉ ảnh có trong sheet bài đăng). lon = true: ảnh gốc, ngược lại ảnh nhỏ
function qlBaiAnh(k, id, lon) {
  qlKt_(k);
  id = String(id || "");
  const sh = baiSh_(), n = sh.getLastRow(), I = BAI_I;
  const co = n >= 2 && sh.getRange(2, 1, n - 1, 16).getValues().some(function (r) {
    return [r[I.truoc], r[I.sau], r[I.anhBai]].map(String).indexOf(id) >= 0 || baiIds_(r[I.them]).indexOf(id) >= 0 || baiIds_(r[I.album]).indexOf(id) >= 0; });
  if (!id || !co) throw new Error("Không thấy ảnh");
  const f = DriveApp.getFileById(id);
  let b = null;
  if (!lon) { try { b = f.getThumbnail(); } catch (x) { b = null; } }
  if (!b || b.getBytes().length < 300) b = f.getBlob();
  if (b.getBytes().length > 4500000) throw new Error("Ảnh quá lớn");
  return "data:" + (b.getContentType() || "image/jpeg") + ";base64," + Utilities.base64Encode(b.getBytes());
}
// PUBLIC: quyet = duyet (cho_duyet -> da_duyet) | sua {gop} | bo | khoi_phuc. Trả lại danh sách mới.
function qlBaiQuyet(k, ma, quyet, gop) {
  qlKt_(k);
  const sh = baiSh_(), n = sh.getLastRow(), I = BAI_I;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const v = n < 2 ? [] : sh.getRange(2, 1, n - 1, 16).getValues();
    let i = -1; for (let j = 0; j < v.length; j++) { if (String(v[j][I.ma]) === String(ma)) { i = j; break; } }
    if (i < 0) throw new Error("Không thấy bài");
    const dong = i + 2, tt = String(v[i][I.tt]), album = baiIds_(v[i][I.album]).length === 6;
    if (quyet === "duyet") {
      if (tt === "da_duyet" || tt === "da_len_lich") { /* đã duyệt rồi */ }
      else if (tt !== "cho_duyet") throw new Error("Bài chưa soạn xong hoặc đã bỏ, chưa duyệt được");
      else sh.getRange(dong, I.tt + 1).setValue("da_duyet");
    } else if (quyet === "sua") {
      if (album) throw new Error("Bài album: sửa trực tiếp trên Facebook trước giờ đăng");
      if (["moi", "cho_duyet", "da_duyet", "can_sua"].indexOf(tt) < 0) throw new Error("Bài đã hẹn giờ hoặc đã bỏ: anh sửa trực tiếp trên Facebook");
      if (!String(gop || "").trim()) throw new Error("Anh ghi cần sửa gì giúp em");
      sh.getRange(dong, I.gop + 1).setValue(String(gop).trim().slice(0, 1000));
      sh.getRange(dong, I.tt + 1).setValue("can_sua");
    } else if (quyet === "bo") {
      if (tt !== "tu_choi") sh.getRange(dong, I.tt + 1).setValue("tu_choi");
    } else if (quyet === "khoi_phuc") {
      if (tt !== "tu_choi") throw new Error("Bài này không ở trạng thái đã bỏ");
      sh.getRange(dong, I.tt + 1).setValue("moi");
    } else throw new Error("Lệnh lạ");
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  try { CacheService.getScriptCache().remove("bai_cho_v1"); } catch (x) {}
  return JSON.stringify(baiDs_());
}
// Chạy tay để xem trước bản tin trong Nhật ký thực thi (KHÔNG gửi mail)
function xemBanTin_() { const kq = banTinTinh_(banTinDocDuLieu_()); Logger.log(kq.n + " mục\n" + kq.html); }

// Trigger gọi hằng ngày khoảng 7h sáng
// Hàm chạy theo lịch chỉ chạy khi đúng trigger của dự án gọi (mã trigger không đoán được). Trang web gọi vào thì bị bỏ qua.
function laTrigger_(e) { const id = e && e.triggerUid ? String(e.triggerUid) : ""; return !!id && ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === id; }); }
function banTinSang(e) { if (laTrigger_(e)) banTinSang_(); }
function banTinSang_() {
  const cache = CacheService.getScriptCache();
  if (cache.get("banTinDaGui")) return;   // chống gọi lặp: tối đa 1 lần mỗi giờ
  cache.put("banTinDaGui", "1", 3600);
  const d = banTinDocDuLieu_(), kq = banTinTinh_(d);
  if (!kq.n) { Logger.log("Hôm nay không có gì cần nhắc, không gửi mail."); return; }
  const ngay = ngayChuVN_(ngayVN_(d.homNayIso));
  MailApp.sendEmail({ to: MAIL_BAN_TIN, subject: "VIEGREEN - Việc cần xử lý ngày " + ngay + " (" + kq.n + " mục)", name: "VIEGREEN Nhắc việc",
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#16211f;line-height:1.5"><h2 style="color:#0d6b61;margin:0 0 4px">Bản tin nhắc việc ' + ngay + "</h2>" + kq.html + "</div>" });
  Logger.log("Đã gửi bản tin: " + kq.n + " mục");
}

// TẮT bản tin sáng (xóa lịch banTinSang). Bật lại: caiBanTin_. Các hàm có dấu _ cuối tên không hiện trong nút Chạy và trang web không gọi được; muốn chạy tay thì tạm bỏ dấu _, chạy xong thêm lại.
function tatBanTin_() {
  let n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "banTinSang") { ScriptApp.deleteTrigger(t); n++; } });
  Logger.log("Đã tắt bản tin sáng (xóa " + n + " lịch).");
}

// Chạy tay 1 lần trong trình soạn thảo: cấp quyền gửi mail + cài lịch 7h sáng (chạy lại không bị trùng)
function caiBanTin_() {
  MailApp.getRemainingDailyQuota();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "banTinSang") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("banTinSang").timeBased().everyDays(1).atHour(7).nearMinute(0).inTimezone("Asia/Ho_Chi_Minh").create();
  Logger.log("Đã cài bản tin 7h sáng, gửi tới " + MAIL_BAN_TIN);
}

// ===== CHECKLIST NHÀ VỆ SINH BẰNG QR =====
// Mỗi khu có mã riêng (không phải KHOA). Trang nhân viên chỉ nhận tên trường, tên khu, danh sách tên nhân viên và các mục.
const HEAD_WK = ["Mã khu (đừng sửa)", "Trường / khách", "Khu vệ sinh", "Tạo lúc"];
const HEAD_WP = ["Mã phiếu", "Ngày", "Giờ làm", "Trường / khách", "Khu vệ sinh", "Mã khu", "Người làm", "Đã làm", "Chưa làm", "Link ảnh trước", "Link ảnh sau", "ID ảnh trước", "ID ảnh sau", "Gửi muộn (phút)"];
const WC_MUC = ["Bồn cầu", "Bồn tiểu", "Lavabo và vòi", "Gương", "Sàn", "Thùng rác", "Tay nắm cửa", "Bổ sung giấy và xà phòng", "Khử mùi"];
const WC_TZ = "Asia/Ho_Chi_Minh", WC_SO_LAN = 3;

function wcKhu_() {
  const sh = sheet_("KhuWC", HEAD_WK), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_WK.length).getValues()).filter(function (r) { return r[0]; })
    .map(function (r) { return { ma: String(r[0]), truong: String(r[1]), khu: String(r[2]), tao: r[3] }; });
}
function wcPhieuSh_() {
  const sh = sheet_("PhieuWC", HEAD_WP);
  if (sh.getRange("C1").getNumberFormat() !== "@") sh.getRange("C:C").setNumberFormat("@");
  return sh;
}
function wcChu_(v, dang) { return v instanceof Date ? Utilities.formatDate(v, WC_TZ, dang) : String(v || ""); }
function wcCfg_() {
  const sh = sheet_("CaiDat", HEAD_CD), i = timDong_(sh, "wc");
  const c = (i > 0 ? json_(sh.getRange(i, 2).getValue()) : null) || {};
  return { nv: Array.isArray(c.nv) ? c.nv : [], soLan: c.soLan || {} };
}
function wcThuMuc_(truong, thang) {
  const con = function (cha, ten) { const it = cha.getFoldersByName(ten); return it.hasNext() ? it.next() : cha.createFolder(ten); };
  return con(con(thuMuc_("VIEGREEN - Checklist vệ sinh"), truong), thang);
}

function trangWc_(p) {
  const k = wcKhu_().filter(function (x) { return x.ma === String(p.wc); })[0];
  if (!k) return trangLoi_("Mã khu không đúng hoặc đã bị xóa. Vui lòng báo quản lý.").setTitle("Phiếu vệ sinh");
  const t = HtmlService.createTemplate(WC_HTML_);
  t.dataJs = JSON.stringify({ ma: k.ma, truong: k.truong, khu: k.khu, nv: wcCfg_().nv, muc: WC_MUC }).replace(/</g, "\\u003c");
  return t.evaluate().setTitle("Phiếu vệ sinh - " + k.khu).addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("mobile-web-app-capable", "yes").addMetaTag("apple-mobile-web-app-capable", "yes");
}

// Nhân viên bấm Hoàn thành (gọi qua google.script.run). Gửi lại cùng mã phiếu thì không tạo phiếu thứ hai.
// PUBLIC: trang QR vệ sinh ?wc (kiểm mã khu)
function wcGui(ma, f) {
  f = f || {};
  const k = wcKhu_().filter(function (x) { return x.ma === String(ma); })[0];
  if (!k) throw new Error("WC_BO: Khu này đã bị xóa");
  const id = String(f.id || "").slice(0, 40), nv = String(f.nv || "").trim().slice(0, 60);
  const hop = function (s) { s = String(s || ""); return s.length > 1000 && s.length < 500000; };
  if (!id || !nv || !hop(f.truoc) || !hop(f.sau)) throw new Error("WC_BO: Phiếu thiếu tên người làm hoặc thiếu ảnh");
  const coPhieu = function (sh) { return timDong_(sh, id) > 0; };
  if (coPhieu(wcPhieuSh_())) return "ok";
  const nay = new Date(), tre = Math.min(Math.max(0, +f.tre || 0), 7 * 86400000);
  const luc = tre < 120000 ? nay : new Date(nay.getTime() - tre);
  const ngay = Utilities.formatDate(luc, WC_TZ, "yyyy-MM-dd"), gio = Utilities.formatDate(luc, WC_TZ, "HH:mm");
  const thuMuc = wcThuMuc_(k.truong, ngay.slice(0, 7));
  const luu = function (b64, loai) {
    return thuMuc.createFile(Utilities.newBlob(Utilities.base64Decode(String(b64)), "image/jpeg", ngay + " " + gio.replace(":", "h") + " " + k.khu + " " + loai + ".jpg"));
  };
  const a = luu(f.truoc, "truoc"), b = luu(f.sau, "sau");
  const co = (Array.isArray(f.tick) ? f.tick : []).filter(function (x) { return WC_MUC.indexOf(x) >= 0; });
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sh = wcPhieuSh_();
    if (coPhieu(sh)) { a.setTrashed(true); b.setTrashed(true); return "ok"; }
    const dong = sh.getLastRow() + 1;
    if (sh.getMaxRows() < dong) sh.insertRowsAfter(sh.getMaxRows(), 50);
    sh.getRange(dong, 1, 1, 3).setNumberFormat("@");
    sh.getRange(dong, 1, 1, HEAD_WP.length).setValues([[id, ngay, gio, k.truong, k.khu, k.ma, nv, co.join(", "), WC_MUC.filter(function (x) { return co.indexOf(x) < 0; }).join(", "),
      a.getUrl(), b.getUrl(), a.getId(), b.getId(), tre < 120000 ? 0 : Math.round(tre / 60000)]]);
  } finally { lock.releaseLock(); }
  return "ok";
}

function wcLenh_(p) {
  if (p.lenh === "wcDoc") return { ok: true, khu: wcKhu_().map(function (k) { return { ma: k.ma, truong: k.truong, khu: k.khu }; }), cfg: wcCfg_(), url: URL_NGAN, muc: WC_MUC.length };
  if (p.lenh === "wcThemKhu") {
    const truong = String(p.truong || "").trim().slice(0, 100), khu = String(p.khu || "").trim().slice(0, 100);
    if (!truong || !khu) return { ok: false, loi: "Thiếu tên trường hoặc tên khu" };
    if (wcKhu_().some(function (k) { return chuan_(k.truong) === chuan_(truong) && chuan_(k.khu) === chuan_(khu); })) return { ok: false, loi: "Khu này đã có trong trường" };
    const ma = Utilities.getUuid().replace(/-/g, "").slice(0, 20);
    sheet_("KhuWC", HEAD_WK).appendRow([ma, truong, khu, new Date()]);
    return { ok: true, ma: ma };
  }
  if (p.lenh === "wcXoaKhu") { const sh = sheet_("KhuWC", HEAD_WK), i = timDong_(sh, p.ma); if (i > 0) sh.deleteRow(i); return { ok: true }; }
  if (p.lenh === "wcLuuCfg") {
    const c = p.cfg || {}, sh = sheet_("CaiDat", HEAD_CD), row = ["wc", JSON.stringify({ nv: (c.nv || []).map(String).filter(Boolean).slice(0, 200), soLan: c.soLan || {} }), new Date()], i = timDong_(sh, "wc");
    if (i > 0) sh.getRange(i, 1, 1, 3).setValues([row]); else sh.appendRow(row);
    return { ok: true };
  }
  if (p.lenh === "wcDs") {
    const sh = wcPhieuSh_(), n = sh.getLastRow(), tu = String(p.tu || ""), den = String(p.den || "");
    return { ok: true, ds: (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_WP.length).getValues()).filter(function (r) { const d = wcChu_(r[1], "yyyy-MM-dd"); return r[0] && d >= tu && d <= den; }).map(function (r) {
      return { id: String(r[0]), ngay: wcChu_(r[1], "yyyy-MM-dd"), gio: wcChu_(r[2], "HH:mm"), truong: String(r[3]), khu: String(r[4]), ma: String(r[5]), nv: String(r[6]), co: String(r[7]), thieu: String(r[8]), urlT: String(r[9]), urlS: String(r[10]), anhT: String(r[11]), anhS: String(r[12]), muon: +r[13] || 0 };
    }) };
  }
  if (p.lenh === "wcXoaPhieu") {
    const sh = wcPhieuSh_(), i = timDong_(sh, p.id); if (i < 1) return { ok: true };
    const ids = sh.getRange(i, 12, 1, 2).getValues()[0];
    ids.forEach(function (x) { try { DriveApp.getFileById(String(x)).setTrashed(true); } catch (e) {} });
    sh.deleteRow(i);
    return { ok: true };
  }
  return null;
}

function wcThieuHomQua_(now) {
  const c = CacheService.getScriptCache(), key = "wc_thieu_" + Utilities.formatDate(now, WC_TZ, "yyyyMMdd");
  try { const s = c.get(key); if (s) return JSON.parse(s); } catch (e) {}
  const v = wcThieuHomQua0_(now);
  try { const s = JSON.stringify(v); if (s.length < 90000) c.put(key, s, 600); } catch (e) {}
  return v;
}
function wcThieuHomQua0_(now) {
  const hq = new Date(now.getTime() - 86400000), iso = Utilities.formatDate(hq, WC_TZ, "yyyy-MM-dd"), homNay = Utilities.formatDate(now, WC_TZ, "yyyy-MM-dd");
  const thu = +Utilities.formatDate(hq, WC_TZ, "u"), cfg = wcCfg_(), khu = wcKhu_(), dem = {}, truongCo = {};
  const sh = wcPhieuSh_(), n = sh.getLastRow();
  (n < 2 ? [] : sh.getRange(2, 1, n - 1, 6).getValues()).forEach(function (r) { if (wcChu_(r[1], "yyyy-MM-dd") === iso) { dem[r[5]] = (dem[r[5]] || 0) + 1; truongCo[r[3]] = 1; } });
  return khu.filter(function (k) { return !(k.tao instanceof Date) || Utilities.formatDate(k.tao, WC_TZ, "yyyy-MM-dd") < homNay; })
    .filter(function (k) { return thu < 6 || truongCo[k.truong]; })   // thứ 7, chủ nhật cả trường không có phiếu: coi là nghỉ
    .map(function (k) { return { truong: k.truong, khu: k.khu, lam: dem[k.ma] || 0, can: +cfg.soLan[k.truong] || WC_SO_LAN }; })
    .filter(function (w) { return w.lam < w.can; });
}

// Trang phiếu của nhân viên. Trong đoạn script này không dùng hai dấu gạch chéo liền nhau.
const WC_HTML_ = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap"><style>
body{font-family:Arial,sans-serif;margin:0;background:#eef3f1;color:#16211f;font-size:17px}
main{max-width:520px;margin:0 auto;padding:14px}
h1{font-size:20px;margin:0;color:#0d6b61}.khu{font-size:16px;margin:2px 0 12px;font-weight:bold}
section{background:#fff;border-radius:12px;padding:14px;margin-bottom:12px}
h2{font-size:16px;margin:0 0 10px}
select,button{font:inherit;width:100%;padding:13px;border-radius:9px;border:1px solid #b9c7c3;background:#fff;color:#16211f}
button.chinh{background:#0d6b61;color:#fff;border:0;font-weight:bold}
button:disabled{opacity:.45}
.nhac{background:#fff4d6;border-left:5px solid #d99a00;padding:10px;border-radius:6px;margin-bottom:10px;font-weight:bold}
img{width:100%;border-radius:9px;margin-top:10px;display:block}
label.muc{display:flex;gap:12px;align-items:center;padding:11px 2px;border-bottom:1px solid #edf1f0}
label.muc input{width:24px;height:24px}
#tt{font-weight:bold;margin:8px 2px;min-height:22px}.loi{color:#b3261e}.tot{color:#0d6b61}.khoa{opacity:.5;pointer-events:none}
input[type=file]{display:none}

html{background:linear-gradient(180deg,#f8fdfb 0%,#eef8f4 55%,#e7f4ef 100%) fixed;color-scheme:light;min-height:100%}body{background:transparent!important;position:relative}body::before{content:'';position:fixed;inset:-12vmax;z-index:-1;pointer-events:none;background:radial-gradient(38vmax 38vmax at 10% 8%,rgba(94,234,212,.55),transparent 70%),radial-gradient(34vmax 34vmax at 95% 12%,rgba(190,242,100,.45),transparent 70%),radial-gradient(40vmax 40vmax at 55% 100%,rgba(125,211,252,.38),transparent 70%);animation:vgTroi 26s ease-in-out infinite alternate}body::after{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background-image:linear-gradient(rgba(13,110,96,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(13,110,96,.06) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%);mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%)}@keyframes vgTroi{0%{transform:translate(0,0) scale(1)}100%{transform:translate(3vmax,2vmax) scale(1.06)}}@media (prefers-reduced-motion:reduce){body::before{animation:none}}body{font-family:'Be Vietnam Pro',system-ui,'Segoe UI',Roboto,sans-serif!important}section{background:rgba(255,255,255,.78)!important;backdrop-filter:blur(18px) saturate(150%);-webkit-backdrop-filter:blur(18px) saturate(150%);border:1px solid rgba(255,255,255,.92)!important;box-shadow:0 24px 60px -26px rgba(8,73,63,.30),0 0 0 1px rgba(13,110,96,.05),inset 0 1px 0 #fff!important;border-radius:18px}button.chinh{background:linear-gradient(110deg,#0d9488 0%,#10b981 55%,#65a30d 100%)!important;background-size:160% 100%!important;color:#fff!important;border:0!important;box-shadow:0 12px 26px -8px rgba(16,185,129,.55),inset 0 1px 0 rgba(255,255,255,.3)!important;transition:background-position .4s,transform .15s,box-shadow .2s}button.chinh:hover:not(:disabled){background-position:100% 0!important;transform:translateY(-1px)}h1{background:linear-gradient(90deg,#0d9488,#65a30d);-webkit-background-clip:text;background-clip:text;color:transparent!important;font-weight:800}select{background:rgba(255,255,255,.82)!important;border:1.5px solid rgba(13,110,96,.16)!important;border-radius:12px;transition:border-color .15s,box-shadow .2s}select:focus{outline:0!important;border-color:#14b8a6!important;box-shadow:0 0 0 4px rgba(20,184,166,.16)!important;background:#fff!important}label.muc{border-bottom-color:rgba(13,110,96,.08)!important}.nhac{background:rgba(255,244,214,.85)!important;border-radius:12px!important}
</style></head><body><main>
<h1 id="truong"></h1><div class="khu" id="khu"></div>
<section><h2>1. Người làm</h2><select id="nv"></select></section>
<section id="b2"><h2>2. Ảnh trước khi làm</h2><div class="nhac">Đặt biển Đang vệ sinh. Không chụp học sinh, chỉ chụp thiết bị và sàn.</div><button type="button" class="chinh" id="n-truoc">Chụp ảnh trước</button><input type="file" id="f-truoc"><img id="i-truoc" hidden></section>
<section id="b3"><h2>3. Các mục đã làm</h2><div id="ds"></div></section>
<section id="b4"><h2>4. Ảnh sau khi làm</h2><div class="nhac">Không chụp học sinh, chỉ chụp thiết bị và sàn.</div><button type="button" class="chinh" id="n-sau">Chụp ảnh sau</button><input type="file" id="f-sau"><img id="i-sau" hidden></section>
<div id="tt" aria-live="polite"></div>
<button type="button" class="chinh" id="xong" disabled>Hoàn thành</button>
<p id="hang" style="font-size:14px;color:#55625f"></p>
</main><script>
var D=<?!= dataJs ?>,KN="wcNhap_"+D.ma,KH="wcHang",S={nv:"",truoc:"",sau:"",tick:[]},dang=false,dangLuc=0,boNho=[];
function $(i){return document.getElementById(i)}
function bao(t,c){$("tt").textContent=t;$("tt").className=c||""}
function doc(k,md){try{var v=JSON.parse(localStorage.getItem(k));return v||md}catch(e){return md}}
function ghi(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
function luuNhap(){S.luc=Date.now();if(!ghi(KN,S))bao("Máy hết chỗ lưu tạm, đừng tải lại trang.","loi")}
function veLai(){
  $("nv").value=S.nv||"";
  ["truoc","sau"].forEach(function(l){var i=$("i-"+l);i.hidden=!S[l];if(S[l])i.src="data:image/jpeg;base64,"+S[l];$("n-"+l).textContent=(S[l]?"Chụp lại ảnh ":"Chụp ảnh ")+(l==="truoc"?"trước":"sau")});
  $("b2").className=S.nv?"":"khoa";$("b3").className=S.truoc?"":"khoa";$("b4").className=S.truoc?"":"khoa";
  document.querySelectorAll("#ds input").forEach(function(c){c.checked=S.tick.indexOf(c.value)>=0});
  $("xong").disabled=!(S.nv&&S.truoc&&S.sau);
}
function thuNho(file){return new Promise(function(ok,loi){var u=URL.createObjectURL(file),im=new Image();
  im.onerror=function(){loi(new Error("Không đọc được ảnh"))};
  im.onload=function(){var cd=1000,kq="";
    for(var v=0;v<5;v++){var r=Math.min(1,cd/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);c.getContext("2d").drawImage(im,0,0,c.width,c.height);
      var qs=[.7,.55,.42];for(var i=0;i<qs.length;i++){kq=c.toDataURL("image/jpeg",qs[i]);if(kq.length<=140000)break}
      if(kq.length<=140000)break;cd=Math.round(cd*.78)}
    URL.revokeObjectURL(u);ok(kq.split(",")[1])};
  im.src=u})}
function ganAnh(l){var f=$("f-"+l);f.accept="image/"+"*";f.setAttribute("capture","environment");
  $("n-"+l).onclick=function(){f.value="";f.click()};
  f.onchange=function(){var x=f.files[0];if(!x)return;
    if(x.lastModified&&Date.now()-x.lastModified>180000){bao("Ảnh này chụp từ trước. Vui lòng chụp mới bằng camera.","loi");return}
    bao("Đang xử lý ảnh…");thuNho(x).then(function(b){S[l]=b;luuNhap();veLai();bao("")}).catch(function(e){bao(e.message,"loi")})}}
function hangDoi(){return doc(KH,[]).concat(boNho)}
function boKhoiHang(id){boNho=boNho.filter(function(p){return p.id!==id});ghi(KH,doc(KH,[]).filter(function(p){return p.id!==id}))}
function veHang(){var n=hangDoi().length;$("hang").textContent=n?("Còn "+n+" phiếu chưa gửi được. Phiếu vẫn giữ trong máy, có sóng sẽ tự gửi. Đừng xóa dữ liệu trình duyệt."):""}
function gui(){
  if(dang&&Date.now()-dangLuc<120000)return;
  var h=hangDoi();veHang();if(!h.length){dang=false;return}
  var p=h[0];dang=true;dangLuc=Date.now();
  google.script.run.withSuccessHandler(function(){dang=false;boKhoiHang(p.id);bao("Đã gửi phiếu.","tot");veHang();gui()})
  .withFailureHandler(function(e){dang=false;var t=String(e&&e.message||e);
    if(t.indexOf("WC_BO")>=0){boKhoiHang(p.id);bao("Phiếu không được nhận: "+t.replace("WC_BO: ",""),"loi");veHang();gui();return}
    bao("Chưa gửi được, máy sẽ tự gửi lại khi có sóng.","loi");veHang()})
  .wcGui(p.ma,{id:p.id,nv:p.nv,tick:p.tick,truoc:p.truoc,sau:p.sau,tre:Date.now()-p.luc});
}
function maPhieu(){return Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
$("truong").textContent=D.truong;$("khu").textContent=D.khu;
$("nv").innerHTML="<option value=''>"+(D.nv.length?"Chọn tên người làm":"Quản lý chưa tạo danh sách nhân viên")+"</option>";
D.nv.forEach(function(t){var o=document.createElement("option");o.value=t;o.textContent=t;$("nv").appendChild(o)});
D.muc.forEach(function(t){var l=document.createElement("label");l.className="muc";var c=document.createElement("input");c.type="checkbox";c.value=t;l.appendChild(c);l.appendChild(document.createTextNode(t));$("ds").appendChild(l)});
var cu=doc(KN,null);if(cu&&Date.now()-(cu.luc||0)<43200000)S=cu;
$("nv").onchange=function(){S.nv=$("nv").value;luuNhap();veLai()};
$("ds").onchange=function(){S.tick=[].slice.call(document.querySelectorAll("#ds input:checked")).map(function(c){return c.value});luuNhap()};
ganAnh("truoc");ganAnh("sau");
$("xong").onclick=function(){if(!(S.nv&&S.truoc&&S.sau))return;
  var p={id:maPhieu(),ma:D.ma,nv:S.nv,tick:S.tick,truoc:S.truoc,sau:S.sau,luc:Date.now()},h=doc(KH,[]);
  h.push(p);if(!ghi(KH,h))boNho.push(p);
  S={nv:"",truoc:"",sau:"",tick:[]};try{localStorage.removeItem(KN)}catch(e){}
  veLai();bao("Đã hoàn thành, đang gửi…","tot");scrollTo(0,0);gui()};
addEventListener("online",gui);document.addEventListener("visibilitychange",function(){if(!document.hidden)gui()});setInterval(gui,20000);
veLai();gui();
</script></body></html>`;

// ===== TRANG QUẢN LÝ (bảng điều khiển) — mở bằng link chính ?m=<KHOA>; công cụ lập báo giá cũ: thêm &tab=bg|kho|viec|wc =====
// Chỉ ĐỌC dữ liệu, không ghi gì vào Sheet. Mọi thao tác sửa vẫn làm trong công cụ cũ.
const LINK_DUYET_BAI = PropertiesService.getScriptProperties().getProperty("LINK_DUYET_BAI") || "";
function trangQuanLy_(k) {
  const t = HtmlService.createTemplateFromFile("quanly");
  t.cauHinh = JSON.stringify({ k: String(k || ""), coTK: qlTK_().length > 0, cty: String(qlCfg_().tencty || "Công ty TNHH VIEGREEN"), lh: String(qlCfg_().lienhe || ""), dcCty: String(qlCfg_().diachi || ""), url: urlCC_(), thu: DANG_THU_, duyetBai: LINK_DUYET_BAI });
  return ganFavicon_(t.evaluate().setTitle("VIEGREEN")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL));
}
// Biểu tượng tab / màn hình chính = logo lá VIEGREEN (ảnh PNG công khai trên Drive, id ở FAVICON_ID)
function qlFavicon_() { const id = PropertiesService.getScriptProperties().getProperty("FAVICON_ID"); return id ? "https://drive.google.com/uc?export=download&id=" + id + "&format=png" : ""; }
function ganFavicon_(o) {
  const u = qlFavicon_(); if (u) { try { o.setFaviconUrl(u); } catch (e) { Logger.log("Không gắn được biểu tượng: " + e); } }
  // "Thêm vào màn hình chính": mở toàn màn hình như app, tên ngắn dưới biểu tượng
  let ten = "VIEGREEN"; try { const t = String(o.getTitle() || ""); ten = /Nhân viên/.test(t) ? "VG Nhân viên" : /Giao hàng/.test(t) ? "VG Giao hàng" : /Báo giá vệ sinh nhanh/.test(t) ? "VG Báo giá" : "VIEGREEN"; } catch (e) {}
  [["mobile-web-app-capable", "yes"], ["apple-mobile-web-app-capable", "yes"], ["apple-mobile-web-app-status-bar-style", "default"], ["apple-mobile-web-app-title", ten]].forEach(function (m) {
    try { o.addMetaTag(m[0], m[1]); } catch (e) {}
  });
  return o;
}
// Công cụ cũ: mở thẳng đúng mục + nút quay về trang quản lý
function qlChenCongCu_(html, tab, so, p) {
  const dien = qlDienKhach_(p || {});
  let them = '<a href="' + urlCC_() + "?m=" + encodeURIComponent(String((p && p.m) || "")) + (DANG_THU_ ? "&thu=1" : "") + '" target="_top" style="position:fixed;right:14px;bottom:14px;z-index:99;background:#0d6b61;color:#fff;font:600 14px Arial,sans-serif;padding:10px 14px;border-radius:24px;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,.25)">← Trang quản lý</a>';
  if (so && /^[\w\-\/.]{1,40}$/.test(String(so))) them += '<script>(function(){var SO=' + JSON.stringify(String(so)) + ',n=0,t=setInterval(function(){n++;try{if(typeof hist==="function"){var i=hist().findIndex(function(x){return x.so===SO;});var b=i>=0&&document.querySelector(\'[data-open="\'+i+\'"]\');if(b){b.click();clearInterval(t);}}}catch(e){}if(n>40)clearInterval(t);},500);})();</script>';
  if (/^(bg|kho|viec|wc)$/.test(String(tab || ""))) them += '<script>setTimeout(function(){var b=document.querySelector(\'#mode [data-md="' + tab + '"]\');if(b)b.click();},400);</script>';
  them += dien;
  const i = html.lastIndexOf("</body>");
  return i < 0 ? html + them : html.slice(0, i) + them + html.slice(i);
}
function qlDuLieu(k, moi) {
  qlKt_(k);
  { const cd = DLP_CHI_DOC_; DLP_CHI_DOC_ = false; try { hdTuGiaHan_(); } catch (x) { Logger.log("Gia hạn hợp đồng: " + x); } finally { DLP_CHI_DOC_ = cd; } }
  const B = dlpBatDau_(!!moi);
  const tz = Session.getScriptTimeZone(), now = new Date();
  const iso = function (v) { if (!v) return ""; const d = v instanceof Date ? v : ngayVN_(v); return d ? Utilities.formatDate(d, tz, "yyyy-MM-dd") : ""; };
  const bg = dlpPhan_(B, "bg", function () {
  const sb = sheet_("BaoGia", HEAD_BG), nb = sb.getLastRow();
  return (nb < 2 ? [] : sb.getRange(2, 1, nb - 1, HEAD_BG.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    const st = json_(r[13]) || {}, f = st.f || {}, lk = json_(r[24]), lich = json_(r[19]) || (lk && lk.ngay ? lk : null), anh = json_(r[21]) || [];
    return { so: String(r[0]), ngay: iso(r[1]), khach: String(r[2]), dc: String(r[3]), tong: +r[8] || 0, von: +r[9] || 0, lai: +r[10] || 0,
      tt: ttMa_(r[14]), goi: +r[15] || 0, thu: +r[16] || 0, ngayThu: iso(r[17]),
      lich: lich ? { ngay: String(lich.ngay || ""), gio: String(lich.gio || ""), to: String(lich.tTruong || ""), sdtTo: String(lich.tSdt || ""), doi: String(lich.doi || ""), nguoi: Array.isArray(lich.nguoi) ? lich.nguoi.map(String) : [] } : null,
      anhT: anh.some(function (y) { return y.loai === "truoc"; }), anhS: anh.some(function (y) { return y.loai === "sau"; }),
      sdt: String(f.sdtkh || ""), lh: String(f.lh || ""), dk: f.kieu === "dk", nguon: String(r[25] || ""), lyDo: String(r[26] || ""),
      ttc: json_(r[20]), vat: +st.vat || 0, hm: String(((st.lines || [])[0] || {}).ten || ""), lks: ttMa_(r[14]) === "xong" ? linkKhaoSat_(String(r[0])) : "", lkx: r[23] ? goc_() + "xem=" + encodeURIComponent(String(r[0])) + "&k=" + kyTen_(String(r[0])) : "",
      mg: ttMa_(r[14]) === "xong" && !/^HD/.test(String(r[0])) ? maGiamCua_(String(r[0])) : "", hd: String(st.hd || ""), mgTu: String(f.mg || "").trim().toUpperCase() };
  });
  });
  const cfg = qlCfg_();
  const KHO = dlpPhan_(B, "kho", function () {
  const sp = sheet_("PhieuKho", HEAD_PK), np = sp.getLastRow(), ton = {}, xuat = {}, x60 = {}, ncc = {}, moc60 = Utilities.formatDate(new Date(now.getTime() - 60 * 864e5), tz, "yyyy-MM-dd");
  (np < 2 ? [] : sp.getRange(2, 1, np - 1, HEAD_PK.length).getValues()).forEach(function (r) {
    if (r[0]) ton[String(r[4])] = (ton[String(r[4])] || 0) + (String(r[1]) === "Xuất" ? -1 : 1) * (+r[7] || 0);
    if (r[0]) { const ma = String(r[4]), ng = iso(r[2]);   // dùng 60 ngày gần đây + nhà cung cấp gần nhất (cho đề xuất nhập hàng)
      if (String(r[1]) === "Xuất" && ng >= moc60) x60[ma] = (x60[ma] || 0) + (+r[7] || 0);
      if (String(r[1]) !== "Xuất" && r[3] && (!ncc[ma] || ng >= ncc[ma].ng)) ncc[ma] = { ten: String(r[3]), ng: ng }; }
    const p = json_(r[12]);
    if (p && p.loai === "xuat" && p.doiTac && !xuat[p.so]) xuat[p.so] = { so: String(p.so), ngay: iso(p.ngay), doiTac: String(p.doiTac), thu: +p.daThu || 0, sdt: String(p.sdt || ""), nv: String(p.nvPhieu || ""),
      phai: tienPhieu_(p), vat: +p.vat || 0, giam: +p.giam || 0, giamPct: !!p.giamPct };
  });
  const sh = sheet_("HangHoa", HEAD_HH), nh = sh.getLastRow();
  const hang = (nh < 2 ? [] : sh.getRange(2, 1, nh - 1, HEAD_HH.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    return { ma: String(r[0]), ten: String(r[1]), nhom: String(r[2]), dv: String(r[3]), giaNhap: +r[4] || 0, giaBan: +r[5] || 0, giaSi: +r[9] || 0, siTu: +r[10] || 0, min: +r[7] || 0, ton: (+r[6] || 0) + (ton[String(r[0])] || 0), xuat60: x60[String(r[0])] || 0, ncc: (ncc[String(r[0])] || {}).ten || "" };
  });
  return { hang: hang, xuat: Object.keys(xuat).map(function (s) { return xuat[s]; }) };
  });
  const hang = KHO.hang;
  const khach = dlpPhan_(B, "khach", function () {
  const sk = sheet_("KhachHang", HEAD_KH), nk = sk.getLastRow();
  return (nk < 2 ? [] : sk.getRange(2, 1, nk - 1, HEAD_KH.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    return { ten: String(r[0]), lh: String(r[1]), sdt: String(r[2]), dc: String(r[3]), diaBan: String(r[4]), nguon: String(r[10] || ""), hoi: iso(r[11]) };
  });
  });
  const tienVe = dlpPhan_(B, "tienVe", function () {
  const stv = sheet_("TienVe", HEAD_TV), nt = stv.getLastRow(), tu = Math.max(2, nt - 49);
  return nt < 2 ? [] : stv.getRange(tu, 1, nt - tu + 1, HEAD_TV.length).getValues().reverse().map(function (r) {
    return { luc: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, "dd/MM/yyyy HH:mm") : String(r[0]), nh: String(r[1]), tien: +r[2] || 0, nd: String(r[3]), khop: String(r[4]) };
  });
  });
  const wcDs = dlpPhan_(B, "wc", function () {
  const thang = Utilities.formatDate(now, tz, "yyyy-MM"), hq = Utilities.formatDate(new Date(now.getTime() - 86400000), tz, "yyyy-MM-dd"), wc = {};
  const oWc = function (t) { return wc[t] || (wc[t] = { truong: t, khu: 0, thang: 0, homQua: 0 }); };
  wcKhu_().forEach(function (k) { oWc(k.truong).khu++; });
  const sw = wcPhieuSh_(), nw = sw.getLastRow();
  (nw < 2 ? [] : sw.getRange(2, 1, nw - 1, 6).getValues()).forEach(function (r) {
    if (!r[0]) return;
    const d = wcChu_(r[1], "yyyy-MM-dd"), o = oWc(String(r[3]));
    if (d.slice(0, 7) === thang) o.thang++;
    if (d === hq) o.homQua++;
  });
  return Object.keys(wc).map(function (t) { return wc[t]; });
  });
  const nvX = dlpPhan_(B, "nv", function () { return qlNvXem_(bg); }, dlpSheet_(B, "bg"));
  nvX.link = goc_() + "nv=" + nvKhoa_(); nvX.gio = nvGio_();
  const banX = dlpPhan_(B, "ban", banXem_);
  banX.linkGH = goc_() + "gh=" + ghKhoa_(); banX.homNay = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const outDL = { bg: bg, goiSau: Math.max(1, +cfg.goiSau || 3), han: cfg.hanTT === undefined || cfg.hanTT === null ? 15 : +cfg.hanTT,
    hang: hang, xuat: KHO.xuat, khach: khach, tienVe: tienVe,
    wc: wcDs, wcThieu: wcThieuHomQua_(now), baiCho: banTinBaiCho_(),
    congNgay: +cfg.cong || 0, danhGia: dlpPhan_(B, "danhGia", dgDs_), caiDat: qlCaiDatXem_(cfg), may: dlpPhan_(B, "may", mmDs_), td: dlpPhan_(B, "td", tdXem_), nv: nvX, ban: banX, yc: dlpPhan_(B, "yc", ycDs_), cdich: dlpPhan_(B, "cdich", cdDs_), khongTin: dlpPhan_(B, "khongTin", ktDs_), linkYC: goc_() + "yc", mgDung: dlpPhan_(B, "mgDung", mgDs_), phieu: dlpPhan_(B, "phieu", pgDs_), ct: dlpPhan_(B, "ct", function () { return ctDs_().map(function (x) { return { ma: x.ma, ten: x.ten, sdt: x.sdt, vt: x.vt, tt: x.tt, gc: x.gc, coPin: !!x.pin }; }); }), nk: dlpPhan_(B, "nk", function () { return nkDs_(""); }), toi: qlTim_(k), tk: qlTK_().map(function (u) { return { ten: u.ten, hien: u.hien, vt: u.vt }; }), hd: dlpPhan_(B, "hd", hdDs_), mau: dlpPhan_(B, "mau", mauDs_), quy: dlpPhan_(B, "quy", quyDs_), bcTu: bcTuDong_(), dlp: B.dung + "/" + (B.dung + B.tinh), linkGT: goc_() + "yc&nguon=gioithieu&mg=",
    homNay: Utilities.formatDate(now, tz, "yyyy-MM-dd"), luc: Utilities.formatDate(now, tz, "HH:mm dd/MM/yyyy") };
  dlpLuu_(B);
  qlLuuNhanh_(outDL);
  return JSON.stringify(outDL);
}
// Trang quản lý: thao tác nhanh trên 1 báo giá (ghi "đã gọi" hoặc đổi trạng thái), trả lại số liệu mới
function qlCapNhat(k, so, viec, gt) {
  qlKt_(k);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("BaoGia", HEAD_BG), i = timDong_(sh, so);
    if (i < 2) throw new Error("Không thấy báo giá " + so);
    if (viec === "goi") sh.getRange(i, 16).setValue(Date.now());
    else if (viec === "tt" && TT[gt]) { sh.getRange(i, 15).setValue(TT[gt]); if (gt !== "mat") sh.getRange(i, 27).setValue(""); }
    else if (viec === "lich") {   // xếp lịch làm: giữ các trường cũ (giờ khách chọn...), ghi đè ngày/giờ/tổ
      const g = gt || {}, cu = json_(sh.getRange(i, 20).getValue()) || {};
      const moi = Object.assign(cu, { ngay: String(g.ngay || ""), gio: String(g.gio || ""), tTruong: String(g.to || "").slice(0, 80), tSdt: String(g.sdtTo || "").slice(0, 30), doi: String(g.doi || "").slice(0, 200), nguoi: Array.isArray(g.nguoi) ? g.nguoi.map(function (x) { return String(x).slice(0, 80); }).filter(String).slice(0, 20) : (Array.isArray(cu.nguoi) ? cu.nguoi : []) });
      delete moi.to; delete moi.sdtTo;   // công cụ báo giá cũ dùng tTruong / tSdt
      sh.getRange(i, 20).setValue(moi.ngay ? JSON.stringify(moi) : "");
      if (Array.isArray(g.may)) mmGanLich_(so, moi.ngay, g.may);   // máy mang theo công trình này
    }
    else if (viec === "ttc") {   // chi phí thực tế sau khi làm
      const g = gt || {}, cu = json_(sh.getRange(i, 21).getValue()) || {};
      sh.getRange(i, 21).setValue(JSON.stringify(Object.assign(cu, { cong: Math.max(0, +g.cong || 0), hc: Math.max(0, Math.round(+g.hc || 0)), khac: Math.max(0, Math.round(+g.khac || 0)), gc: String(g.gc || "").slice(0, 300) })));
    }
    else if (viec === "thu") {   // ghi khách trả thêm một khoản (cộng dồn vào "Đã thu")
      const them = Math.round(+gt || 0);
      if (!them) throw new Error("Số tiền không hợp lệ");
      const daThu = Math.max(0, (+sh.getRange(i, 17).getValue() || 0) + them);
      sh.getRange(i, 18).setNumberFormat("@");
      sh.getRange(i, 17, 1, 2).setValues([[daThu, Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm")]]);
    }
    else if (viec === "mat") { sh.getRange(i, 15).setValue(TT.mat); sh.getRange(i, 27).setValue(String(gt || "").slice(0, 200)); }
    else throw new Error("Thao tác không hợp lệ");
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}
// Chạy tay trong trình chỉnh sửa để kiểm tra trang quản lý đọc được dữ liệu
function thuQuanLy_() { const d = JSON.parse(qlNoiBo_(function () { return qlDuLieu(KHOA); })); Logger.log(JSON.stringify({ bg: d.bg.length, hang: d.hang.length, khach: d.khach.length, tienVe: d.tienVe.length, wc: d.wc.length, baiCho: d.baiCho.length, homNay: d.homNay })); }

// ===== SHEET TỔNG HỢP (tự cập nhật mỗi giờ) + SAO LƯU HẰNG TUẦN (Chủ nhật ~22h) =====
// Bật lịch tự chạy: caiTuDong_ (chạy 1 lần, xem ghi chú ở tatBanTin_). Tắt: tatTuDong_. File tổng hợp chỉ để XEM, sửa tay sẽ bị ghi đè.
const TH_TEN = "VIEGREEN - Tổng hợp (tự cập nhật)", SL_THU_MUC = "VIEGREEN - Sao lưu", SL_GIU = 12;
function thFile_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty("TH_ID");
  if (id) { try { return SpreadsheetApp.openById(id); } catch (x) {} }
  const s = SpreadsheetApp.create(TH_TEN);
  pr.setProperty("TH_ID", s.getId());
  return s;
}
function thGhi_(ss, ten, ghiChu, head, rows, cotTien) {
  let sh = ss.getSheetByName(ten);
  if (!sh) sh = ss.insertSheet(ten);
  sh.clear();
  sh.getRange(2, 1, 1, head.length).setValues([head]).setFontWeight("bold").setBackground("#0d6b61").setFontColor("#ffffff");
  if (rows.length) sh.getRange(3, 1, rows.length, head.length).setValues(rows);
  (cotTien || []).forEach(function (c) { sh.getRange(3, c, Math.max(rows.length, 1), 1).setNumberFormat("#,##0"); });
  sh.setFrozenRows(2);
  sh.autoResizeColumns(1, head.length);
  for (let c = 1; c <= head.length; c++) if (sh.getColumnWidth(c) > 320) sh.setColumnWidth(c, 320);
  sh.getRange(1, 1).setValue(ghiChu).setFontColor("#5d6f6b").setFontStyle("italic").setWrap(false);   // ghi sau khi chỉnh cột: chữ tràn sang phải, không làm giãn cột A
  return sh;
}
function capNhatTongHop(e) { if (laTrigger_(e)) return capNhatTongHop_(); }
function capNhatTongHop_() {
  const d = JSON.parse(qlNoiBo_(function () { return qlDuLieu(KHOA); })), NG = 86400000;
  const dt = function (s) { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0; };
  const vn = function (s) { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + "/" + m[2] + "/" + m[1] : ""; };
  const chot = function (x) { return x.tt === "chot" || x.tt === "xong"; };
  const hn = dt(d.homNay), thang = d.homNay.slice(0, 7), bg = d.bg, TTC = { gui: "Đã gửi", chot: "Khách chốt", xong: "Đã làm xong", mat: "Mất khách" };
  // các danh sách việc (giống trang quản lý)
  const conNo = bg.filter(function (x) { return chot(x) && x.thu < x.tong; }).map(function (x) {
    const moc = dt(x.lich && x.lich.ngay) || dt(x.ngay) || hn;
    return [x.so, x.khach, x.sdt, x.tong, x.thu, x.tong - x.thu, Math.floor((hn - moc) / NG) - d.han];
  });
  d.xuat.filter(function (p) { return p.phai && p.thu < p.phai; }).forEach(function (p) {
    conNo.push(["Phiếu xuất " + p.so, p.doiTac, "", p.phai, p.thu, p.phai - p.thu, Math.floor((hn - (dt(p.ngay) || hn)) / NG) - d.han]);
  });
  conNo.sort(function (a, b) { return b[6] - a[6]; });
  const goiLai = bg.filter(function (x) { return x.tt === "gui" && dt(x.ngay) && Math.floor((Date.now() - Math.max(dt(x.ngay), +x.goi || 0)) / NG) >= d.goiSau; });
  const moi = {};
  bg.forEach(function (x) { const k = String(x.khach).trim().toLowerCase(); const t = Math.max(dt(x.lich && x.lich.ngay), dt(x.ngay)); if (k && (!moi[k] || t > moi[k].t)) moi[k] = { x: x, t: t }; });
  const lamLai = Object.keys(moi).map(function (k) { return moi[k].x; }).filter(function (x) { return x.tt === "xong" && !x.dk && (hn - (dt(x.lich && x.lich.ngay) || dt(x.ngay))) / NG >= 90; });
  const hetHang = d.hang.filter(function (h) { return h.min > 0 && h.ton <= h.min; });
  const homNay = bg.filter(function (x) { return chot(x) && x.lich && x.lich.ngay === d.homNay; });
  const ss = thFile_(), luc = "Cập nhật tự động lúc " + d.luc + " · đọc từ Sheet VIEGREEN - Báo giá · KHÔNG sửa tay (sẽ bị ghi đè)";
  // 1. Tổng quan
  const bgT = bg.filter(function (x) { return x.ngay.slice(0, 7) === thang; }), chotT = bgT.filter(chot);
  const g90 = bg.filter(function (x) { return x.tt !== "gui" && hn - dt(x.ngay) <= 90 * NG; });
  const tq = [
    ["Báo giá gửi tháng này", bgT.length, bgT.reduce(function (a, x) { return a + x.tong; }, 0)],
    ["Đã chốt tháng này", chotT.length, chotT.reduce(function (a, x) { return a + x.tong; }, 0)],
    ["Đã thu tháng này", "", bg.filter(function (x) { return x.thu && (x.ngayThu || x.ngay).slice(0, 7) === thang; }).reduce(function (a, x) { return a + x.thu; }, 0)],
    ["Công nợ còn phải thu", conNo.length, conNo.reduce(function (a, r) { return a + r[5]; }, 0)],
    ["Tỷ lệ chốt 90 ngày", g90.length ? Math.round(g90.filter(chot).length / g90.length * 100) + "%" : "—", ""],
    ["", "", ""],
    ["VIỆC CẦN XỬ LÝ", "Số lượng", ""],
    ["Công trình hôm nay", homNay.length, homNay.map(function (x) { return (x.lich.gio ? x.lich.gio + " " : "") + x.khach; }).join("; ")],
    ["Khách cần gọi lại", goiLai.length, goiLai.map(function (x) { return x.khach; }).join("; ")],
    ["Khách cũ đến hạn làm lại (90 ngày)", lamLai.length, lamLai.map(function (x) { return x.khach; }).join("; ")],
    ["Công nợ quá hạn", conNo.filter(function (r) { return r[6] > 0; }).length, conNo.filter(function (r) { return r[6] > 0; }).map(function (r) { return r[1]; }).join("; ")],
    ["Hàng dưới tồn tối thiểu", hetHang.length, hetHang.map(function (h) { return h.ten + " (còn " + h.ton + ")"; }).join("; ")],
    ["Khu vệ sinh hôm qua thiếu lượt", d.wcThieu.length, d.wcThieu.map(function (w) { return w.truong + " · " + w.khu; }).join("; ")],
    ["Bài Fanpage chờ duyệt", d.baiCho.length, d.baiCho.map(function (b) { return b.dv || b.ma; }).join("; ")]
  ];
  const s1 = thGhi_(ss, "Tổng quan", luc, ["Chỉ số", "Số lượng", "Giá trị (đ) / chi tiết"], tq, []);
  s1.getRange(3, 3, 4, 1).setNumberFormat("#,##0");
  s1.getRange(9, 1, 1, 3).setFontWeight("bold").setBackground("#e3f2ef");
  // 2. Theo tháng
  const th = [];
  for (let i = 0; i < 12; i++) {
    const t = new Date(new Date(hn).getFullYear(), new Date(hn).getMonth() - i, 1), k = Utilities.formatDate(t, Session.getScriptTimeZone(), "yyyy-MM");
    const ds = bg.filter(function (x) { return x.ngay.slice(0, 7) === k; }), c = ds.filter(chot), kt = ds.filter(function (x) { return x.tt !== "gui"; });
    th.push([Utilities.formatDate(t, Session.getScriptTimeZone(), "MM/yyyy"), ds.length, ds.reduce(function (a, x) { return a + x.tong; }, 0), c.reduce(function (a, x) { return a + x.tong; }, 0),
      kt.length ? Math.round(c.length / kt.length * 100) + "%" : "—", c.reduce(function (a, x) { return a + x.lai; }, 0),
      bg.filter(function (x) { return x.thu && (x.ngayThu || x.ngay).slice(0, 7) === k; }).reduce(function (a, x) { return a + x.thu; }, 0)]);
  }
  thGhi_(ss, "Theo tháng", luc, ["Tháng", "Số báo giá", "Giá trị gửi", "Đã chốt", "Tỷ lệ chốt", "Lãi gộp", "Đã thu"], th, [3, 4, 6, 7]);
  // 3. Báo giá
  thGhi_(ss, "Báo giá", luc, ["Số", "Ngày", "Khách", "Người liên hệ", "SĐT", "Địa điểm", "Giá trị", "Đã thu", "Trạng thái", "Lịch làm", "Nguồn khách"],
    bg.slice().sort(function (a, b) { return dt(b.ngay) - dt(a.ngay); }).map(function (x) {
      return [x.so, vn(x.ngay), x.khach, x.lh, x.sdt, x.dc, x.tong, x.thu, TTC[x.tt] || x.tt, x.lich ? vn(x.lich.ngay) + (x.lich.gio ? " " + x.lich.gio : "") : "", x.nguon];
    }), [7, 8]);
  // 4. Công nợ
  thGhi_(ss, "Công nợ", luc, ["Chứng từ", "Khách", "SĐT", "Phải thu", "Đã thu", "Còn nợ", "Quá hạn (ngày, âm = còn hạn)"], conNo, [4, 5, 6]);
  // 5. Tồn kho
  thGhi_(ss, "Tồn kho", luc, ["Mã", "Tên hàng", "Nhóm", "ĐVT", "Tồn", "Tối thiểu", "Giá nhập", "Giá trị tồn", "Tình trạng"],
    d.hang.map(function (h) { return [h.ma, h.ten, h.nhom, h.dv, h.ton, h.min, h.giaNhap, Math.max(0, h.ton) * h.giaNhap, h.min > 0 && h.ton <= h.min ? "Cần nhập thêm" : "Đủ hàng"]; }), [7, 8]);
  // 6. Khách hàng
  const kh = {};
  d.khach.forEach(function (k) { kh[String(k.ten).trim().toLowerCase()] = [k.ten, k.lh, k.sdt, k.diaBan || k.dc, k.nguon, 0, 0, ""]; });
  bg.forEach(function (x) { const k = String(x.khach).trim().toLowerCase(); const r = kh[k] || (kh[k] = [x.khach, x.lh, x.sdt, x.dc, x.nguon, 0, 0, ""]);
    r[5]++; if (chot(x)) r[6] += x.tong; if (x.ngay > r[7]) r[7] = x.ngay; });
  thGhi_(ss, "Khách hàng", luc, ["Khách", "Người liên hệ", "SĐT", "Địa bàn", "Nguồn", "Số báo giá", "Đã chốt (đ)", "Lần cuối"],
    Object.keys(kh).map(function (k) { const r = kh[k]; r[7] = vn(r[7]); return r; }).sort(function (a, b) { return b[6] - a[6]; }), [7]);
  // 7. Vệ sinh QR + tiền về
  thGhi_(ss, "Vệ sinh QR", luc, ["Trường / khách", "Số khu", "Lượt hôm qua", "Lượt trong tháng"], d.wc.map(function (w) { return [w.truong, w.khu, w.homQua, w.thang]; }), []);
  thGhi_(ss, "Tiền về", luc, ["Thời gian", "Ngân hàng", "Số tiền", "Nội dung", "Khớp báo giá"], d.tienVe.map(function (t) { return [t.luc, t.nh, t.tien, t.nd, t.khop || "Chưa khớp"]; }), [3]);
  ss.getSheets().forEach(function (sh) { if (/^(Sheet1|Trang tính1|Trang tính 1)$/.test(sh.getName())) ss.deleteSheet(sh); });
  ss.setActiveSheet(ss.getSheetByName("Tổng quan")); ss.moveActiveSheet(1);
  Logger.log("Tổng hợp: " + ss.getUrl());
  return ss.getUrl();
}
function saoLuuTuan(e) { if (laTrigger_(e)) return saoLuuTuan_(); }
function saoLuuTuan_() {
  const ngay = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"), thu = thuMuc_(SL_THU_MUC), kq = [];
  [[SS_ID, "Báo giá"], [SS_DANG_BAI, "Bài đăng"]].forEach(function (a) {
    const dau = "Sao lưu " + a[1] + " ";
    kq.push(DriveApp.getFileById(a[0]).makeCopy(dau + ngay, thu).getName());
    const ds = [], it = thu.getFiles();
    while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf(dau) === 0) ds.push(f); }
    ds.sort(function (x, y) { return y.getDateCreated() - x.getDateCreated(); }).slice(SL_GIU).forEach(function (f) { f.setTrashed(true); });   // chỉ giữ 12 bản mới nhất (bản cũ vào Thùng rác)
  });
  Logger.log("Đã sao lưu: " + kq.join(", ") + " -> " + thu.getUrl());
  return thu.getUrl();
}
function caiTuDong_() {
  tatTuDong_();
  ScriptApp.newTrigger("capNhatTongHop").timeBased().everyHours(1).create();
  ScriptApp.newTrigger("saoLuuTuan").timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(22).create();
  Logger.log("Tổng hợp: " + capNhatTongHop_() + "\nSao lưu: " + saoLuuTuan_());
}
function tatTuDong_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (/^(capNhatTongHop|saoLuuTuan)$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
}

// ===== KHẢO SÁT HÀI LÒNG SAU CÔNG TRÌNH (link ?ks=<số>&k=<chữ ký>) =====
const HEAD_DG = ["Thời gian", "Số báo giá", "Khách", "Số sao", "Nhận xét"];
const LINK_FB_DANH_GIA = "https://www.facebook.com/viegreenbn/reviews";
function linkKhaoSat_(so) { return goc_() + "ks=" + encodeURIComponent(so) + "&k=" + kyTen_(so); }
function dgDs_() {
  const tz = Session.getScriptTimeZone(), sh = sheet_("DanhGia", HEAD_DG), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, 5).getValues()).filter(function (r) { return r[1]; }).reverse().slice(0, 300).map(function (r) {
    const t = r[0] instanceof Date ? r[0] : new Date(r[0]);
    return { luc: isNaN(t) ? String(r[0]) : Utilities.formatDate(t, tz, "dd/MM/yyyy HH:mm"), ngay: isNaN(t) ? "" : Utilities.formatDate(t, tz, "yyyy-MM-dd"), so: String(r[1]), khach: String(r[2]), sao: +r[3] || 0, nx: String(r[4] || "") };
  });
}
function trangKhaoSat_(p) {
  const loi = function (t) { return trangLoi_(t).setTitle("VIEGREEN"); };
  if (!p.k || p.k !== kyTen_(p.ks)) return loi("Link không đúng hoặc đã hết hạn.");
  const sb = sheet_("BaoGia", HEAD_BG), i = timDong_(sb, p.ks);
  if (i < 2) return loi("Không tìm thấy công trình.");
  const cu = dgDs_().filter(function (x) { return x.so === String(p.ks); })[0] || null;
  const t = HtmlService.createTemplate(KS_HTML_);
  t.duLieu = JSON.stringify({ so: String(p.ks), k: p.k, mg: !/^HD/.test(String(p.ks)) && ttMa_(sb.getRange(i, 15).getValue()) === "xong" && mgCfg_().pct ? mgThe_(String(p.ks)) : null, khach: String(sb.getRange(i, 3).getValue()), cu: cu ? { sao: cu.sao, nx: cu.nx } : null,
    fb: qlCfg_().fbDanhGia || LINK_FB_DANH_GIA, gg: qlCfg_().ggDanhGia || PropertiesService.getScriptProperties().getProperty("LINK_GOOGLE_DANH_GIA") || "", logo: qlFavicon_() });
  return ganFavicon_(t.evaluate().setTitle("VIEGREEN – Đánh giá dịch vụ").addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL));
}
// PUBLIC: trang khảo sát ?ks (kiểm chữ ký link)
function khachDanhGia(so, k, sao, nx) {
  if (k !== kyTen_(so)) throw new Error("Link không đúng");
  sao = Math.max(1, Math.min(5, Math.round(+sao || 0)));
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sb = sheet_("BaoGia", HEAD_BG), i = timDong_(sb, so);
    if (i < 2) throw new Error("Không tìm thấy công trình");
    const sh = sheet_("DanhGia", HEAD_DG), n = sh.getLastRow();
    const dong = [new Date(), String(so), String(sb.getRange(i, 3).getValue()), sao, String(nx || "").slice(0, 1000)];
    let j = -1;
    if (n >= 2) sh.getRange(2, 2, n - 1, 1).getValues().forEach(function (r, x) { if (String(r[0]) === String(so)) j = x + 2; });
    if (j > 0) sh.getRange(j, 1, 1, 5).setValues([dong]); else sh.appendRow(dong);   // khách chấm lại thì ghi đè
    skGhi_("danhgia", dong[2] + " đánh giá " + sao + "★ công trình " + so + (nx ? ": “" + String(nx).slice(0, 80) + "”" : ""), dong[2], "kh", so);
  } finally { lock.releaseLock(); }
  return true;
}
const KS_HTML_ = "<!doctype html>\n<html lang=\"vi\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><base target=\"_top\">\n<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700;800&display=swap\">\n<style>\n*{box-sizing:border-box}body{margin:0;font-family:\"Be Vietnam Pro\",system-ui,Arial,sans-serif;background:linear-gradient(160deg,#e9f5f1,#f6faf8);color:#10201d;min-height:100vh}\nmain{max-width:480px;margin:0 auto;padding:28px 18px 40px}\n.the{background:#fff;border-radius:22px;box-shadow:0 12px 32px rgba(10,40,35,.1);padding:28px 22px;text-align:center}\n.logo{width:68px;height:68px;border-radius:18px;box-shadow:0 6px 18px rgba(14,122,107,.25)}\nh1{font-size:21px;margin:14px 0 4px;font-weight:800}\n.phu{color:#61736f;font-size:14px;margin:0 0 20px}\n.sao{display:flex;justify-content:center;gap:6px;margin:6px 0 4px}\n.sao button{border:0;background:none;font-size:44px;line-height:1;color:#d9e2df;cursor:pointer;padding:2px;transition:transform .12s,color .12s}\n.sao button.on{color:#f0a92b}.sao button:active{transform:scale(.9)}\n.nhan{height:20px;font-weight:700;color:#0e7a6b;font-size:14px;margin-bottom:14px}\ntextarea{width:100%;border:1px solid #e2ebe7;border-radius:14px;padding:12px;font:inherit;font-size:15px;resize:vertical;min-height:96px;background:#f6faf8}\ntextarea:focus{outline:0;border-color:#0e7a6b;box-shadow:0 0 0 3px #e2f4ef}\n.btn{display:block;width:100%;border:0;border-radius:14px;padding:14px;font:inherit;font-weight:700;font-size:16px;margin-top:14px;cursor:pointer;text-decoration:none;text-align:center}\n.chinh{background:linear-gradient(135deg,#17a383,#0b6157);color:#fff;box-shadow:0 8px 18px rgba(14,122,107,.3)}\n.chinh:disabled{opacity:.5}\n.phu-nut{background:#eef3f1;color:#10201d}\n.fb{background:#1877f2;color:#fff}.gg{background:#fff;color:#10201d;border:1px solid #e2ebe7}\n.xong h1{color:#0e7a6b}.loi{color:#c0352b;font-size:14px;margin-top:10px}\n.chan{color:#61736f;font-size:12px;margin-top:22px}html{background:linear-gradient(180deg,#f8fdfb 0%,#eef8f4 55%,#e7f4ef 100%) fixed;color-scheme:light;min-height:100%}body{background:transparent!important;position:relative}body::before{content:'';position:fixed;inset:-12vmax;z-index:-1;pointer-events:none;background:radial-gradient(38vmax 38vmax at 10% 8%,rgba(94,234,212,.55),transparent 70%),radial-gradient(34vmax 34vmax at 95% 12%,rgba(190,242,100,.45),transparent 70%),radial-gradient(40vmax 40vmax at 55% 100%,rgba(125,211,252,.38),transparent 70%);animation:vgTroi 26s ease-in-out infinite alternate}body::after{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background-image:linear-gradient(rgba(13,110,96,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(13,110,96,.06) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%);mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%)}@keyframes vgTroi{0%{transform:translate(0,0) scale(1)}100%{transform:translate(3vmax,2vmax) scale(1.06)}}@media (prefers-reduced-motion:reduce){body::before{animation:none}}.the{background:rgba(255,255,255,.78)!important;backdrop-filter:blur(18px) saturate(150%);-webkit-backdrop-filter:blur(18px) saturate(150%);border:1px solid rgba(255,255,255,.92)!important;box-shadow:0 24px 60px -26px rgba(8,73,63,.30),0 0 0 1px rgba(13,110,96,.05),inset 0 1px 0 #fff!important;border-radius:24px}.chinh{background:linear-gradient(110deg,#0d9488 0%,#10b981 55%,#65a30d 100%)!important;background-size:160% 100%!important;color:#fff!important;border:0!important;box-shadow:0 12px 26px -8px rgba(16,185,129,.55),inset 0 1px 0 rgba(255,255,255,.3)!important;transition:background-position .4s,transform .15s,box-shadow .2s}.chinh:hover:not(:disabled){background-position:100% 0!important;transform:translateY(-1px)}.logo{box-shadow:0 12px 28px rgba(16,185,129,.35),0 0 0 4px rgba(255,255,255,.7)!important}h1{letter-spacing:-.02em}textarea{background:rgba(255,255,255,.82)!important;border:1.5px solid rgba(13,110,96,.16)!important;border-radius:12px;transition:border-color .15s,box-shadow .2s}textarea:focus{outline:0!important;border-color:#14b8a6!important;box-shadow:0 0 0 4px rgba(20,184,166,.16)!important;background:#fff!important}.phu-nut{background:rgba(255,255,255,.75)!important;border:1px solid rgba(13,110,96,.14)}\n</style></head><body><main><div class=\"the\" id=\"the\"></div><div class=\"chan\">VIEGREEN · Chăm sóc không gian · Tri ân cội nguồn</div></main>\n<script>\nvar D = {}; try { D = <?!= duLieu ?>; } catch (e) { D = {}; }\nvar CHU = [\"\", \"Chưa hài lòng\", \"Cần cải thiện\", \"Tạm được\", \"Hài lòng\", \"Rất hài lòng\"];\nvar chon = (D.cu && D.cu.sao) || 0;\nfunction $(i) { return document.getElementById(i); }\nfunction esc(s) { return String(s == null ? \"\" : s).replace(/[&<>\"]/g, function (c) { return {\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\"}[c]; }); }\nfunction veHoi() {\n  var s = \"\";\n  for (var i = 1; i <= 5; i++) s += '<button type=\"button\" data-s=\"' + i + '\" class=\"' + (i <= chon ? \"on\" : \"\") + '\" aria-label=\"' + i + ' sao\">★</button>';\n  $(\"the\").innerHTML = (D.logo ? '<img class=\"logo\" src=\"' + esc(D.logo) + '\" alt=\"VIEGREEN\" onerror=\"this.style.display=\\'none\\'\">' : \"\") +\n    '<h1>Anh/chị hài lòng với dịch vụ?</h1><p class=\"phu\">' + esc(D.khach || \"\") + (D.cu ? \" · đã chấm trước đó, có thể sửa lại\" : \"\") + '</p>' +\n    '<div class=\"sao\" id=\"sao\">' + s + '</div><div class=\"nhan\" id=\"nhan\">' + (CHU[chon] || \"Chạm vào sao để chấm điểm\") + '</div>' +\n    '<textarea id=\"nx\" placeholder=\"Góp ý thêm (không bắt buộc)…\">' + esc(D.cu ? D.cu.nx : \"\") + '</textarea>' +\n    '<button class=\"btn chinh\" id=\"gui\"' + (chon ? \"\" : \" disabled\") + '>Gửi đánh giá</button><div class=\"loi\" id=\"loi\"></div>';\n}\nfunction mgThe() {\n  var m = D.mg; if (!m) return \"\";\n  return '<div style=\"margin:18px 0 4px;padding:16px;border:2px dashed #0e7a6b;border-radius:16px;background:#f2fbf8;text-align:left\">' +\n    '<div style=\"font-weight:800;color:#0e7a6b\">🎁 Quà cảm ơn: mã giảm ' + m.pct + '%' + (m.max ? ' (tối đa ' + Number(m.max).toLocaleString(\"vi-VN\") + ' đ)' : '') + '</div>' +\n    '<div style=\"font-size:26px;font-weight:800;letter-spacing:2px;margin:8px 0\">' + esc(m.ma) + '</div>' +\n    '<div style=\"font-size:13px;color:#61736f\">' + (m.dung ? 'Mã đã được sử dụng. Cảm ơn anh/chị đã đồng hành cùng VIEGREEN!' : 'Dùng cho lần làm tiếp theo, hoặc tặng người quen: người đó được giảm khi đặt dịch vụ VIEGREEN bằng mã này. Mỗi mã dùng 1 lần.') + '</div>' +\n    (m.dung ? '' : '<button class=\"btn chinh\" id=\"chia-mg\" type=\"button\">Tặng mã cho người quen</button>') + '</div>';\n}\nfunction veXong() {\n  var tot = chon >= 4;\n  $(\"the\").className = \"the xong\";\n  $(\"the\").innerHTML = (D.logo ? '<img class=\"logo\" src=\"' + esc(D.logo) + '\" alt=\"VIEGREEN\" onerror=\"this.style.display=\\'none\\'\">' : \"\") +\n    '<h1>Cảm ơn anh/chị!</h1><p class=\"phu\">' + (tot ? \"Rất vui vì anh/chị hài lòng. Anh/chị dành thêm 30 giây chia sẻ cảm nhận để nhiều người biết đến VIEGREEN nhé.\" : \"VIEGREEN đã ghi nhận góp ý và sẽ liên hệ lại sớm để khắc phục.\") + '</p>' +\n    (tot && D.gg ? '<a class=\"btn gg\" href=\"' + esc(D.gg) + '\" target=\"_blank\">⭐ Đánh giá trên Google</a>' : \"\") +\n    (tot && D.fb ? '<a class=\"btn fb\" href=\"' + esc(D.fb) + '\" target=\"_blank\">Đánh giá trên Facebook</a>' : \"\") +\n    mgThe() + '<button class=\"btn phu-nut\" id=\"sua\">Sửa lại đánh giá</button>';\n}\ndocument.addEventListener(\"click\", function (e) {\n  var b = e.target.closest(\"[data-s]\");\n  if (b) { chon = +b.getAttribute(\"data-s\"); var nx = $(\"nx\").value; veHoi(); $(\"nx\").value = nx; return; }\n  if (e.target.id === \"chia-mg\" && D.mg) {\n    var t = \"Mình tặng bạn mã \" + D.mg.ma + \" giảm \" + D.mg.pct + \"% khi đặt dịch vụ vệ sinh VIEGREEN. Bấm link để xem giá và gửi yêu cầu: \" + D.mg.link;\n    if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; }\n    try { navigator.clipboard.writeText(t); } catch (x) {}\n    e.target.textContent = \"Đã chép lời mời – dán vào Zalo / Facebook để gửi\"; return;\n  }\n  if (e.target.id === \"sua\") { $(\"the\").className = \"the\"; veHoi(); return; }\n  if (e.target.id === \"gui\" && chon) {\n    var g = $(\"gui\"); g.disabled = true; g.textContent = \"Đang gửi…\";\n    if (!(window.google && google.script && google.script.run)) { setTimeout(veXong, 400); return; }\n    google.script.run.withSuccessHandler(veXong).withFailureHandler(function (err) { g.disabled = false; g.textContent = \"Gửi đánh giá\"; $(\"loi\").textContent = \"Chưa gửi được: \" + (err && err.message || err); })\n      .khachDanhGia(D.so, D.k, chon, $(\"nx\").value);\n  }\n});\nveHoi();\n</script></body></html>\n";


// ===== CÀI ĐẶT RIÊNG TRONG TRANG QUẢN LÝ (chỉ đụng các ô dưới đây, giữ nguyên hạng mục/địa bàn/QR của công cụ báo giá) =====
const QL_CD_SO = ["hanTT", "cong", "dgKm", "laiSan", "giaMin", "ql", "luongCN", "vtNguoi", "goiSau", "mgPct", "mgMax"];
const QL_CD_CHU = ["tencty", "diachi", "mst", "lienhe", "email", "fb", "daiDien", "chucVu", "xuatphat", "stk", "dieukhoan", "fbDanhGia", "ggDanhGia", "tinKhaoSat", "tinNhacNo", "tinMoiLai", "nvTu", "nvDen", "nvNgay", "tinGuiBG", "tinMaGiam"];
// Cài đặt: nhớ tạm 10 phút (mỗi lượt chạy đọc 1 lần), xoá nhớ tạm ngay khi lưu Cài đặt. Trả bản sao mới mỗi lần gọi.
function qlCfg_() {
  if (DLP_DOC_) DLP_DOC_["CaiDat"] = 1;
  if (qlCfg_.s === undefined) {
    const c = CacheService.getScriptCache();
    let s = null;
    try { s = c.get("ql_cfg_v1"); } catch (e) {}
    if (!s) {
      const sh = sheet_("CaiDat", HEAD_CD), i = timDong_(sh, "cfg");
      s = JSON.stringify((i > 0 ? json_(sh.getRange(i, 2).getValue()) : null) || {});
      try { if (s.length < 90000) c.put("ql_cfg_v1", s, 600); } catch (e) {}
    }
    qlCfg_.s = s;
  }
  return JSON.parse(qlCfg_.s);
}
function qlCfgXoa_() { qlCfg_.s = undefined; try { CacheService.getScriptCache().remove("ql_cfg_v1"); } catch (e) {} }
function qlCaiDatXem_(cfg) {
  const o = {};
  QL_CD_SO.concat(QL_CD_CHU).forEach(function (k) { if (cfg[k] !== undefined && cfg[k] !== null) o[k] = cfg[k]; });
  const mg = mgCfg_(); o.mgPct = mg.pct; o.mgMax = mg.max;
  o.toTruong = Array.isArray(cfg.toTruong) ? cfg.toTruong : [];
  o.hm = (cfg.hm || []).map(function (h) { return String(h.ten || ""); });
  o.kv = (cfg.kv || []).map(function (x) { return String(x.ten || "") + " · " + (+x.km || 0) + " km"; });
  return o;
}
function qlLuuCaiDat(k, moi) {
  qlKt_(k);
  moi = moi || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("CaiDat", HEAD_CD), i = timDong_(sh, "cfg");
    const cfg = (i > 0 ? json_(sh.getRange(i, 2).getValue()) : null) || {};
    QL_CD_SO.forEach(function (key) { if (key in moi && moi[key] !== "" && moi[key] !== null && isFinite(+moi[key])) cfg[key] = Math.max(0, +moi[key]); });
    QL_CD_CHU.forEach(function (key) { if (key in moi) cfg[key] = String(moi[key] || "").slice(0, 1000); });
    if (Array.isArray(moi.toTruong)) cfg.toTruong = moi.toTruong.map(function (t) { return { ten: String((t && t.ten) || "").slice(0, 80), sdt: String((t && t.sdt) || "").slice(0, 30) }; }).filter(function (t) { return t.ten; }).slice(0, 50);
    const row = ["cfg", JSON.stringify(cfg), new Date()];
    if (i > 0) sh.getRange(i, 1, 1, 3).setValues([row]); else sh.appendRow(row);
    qlCfgXoa_();
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}


// ===== BẢN ĐỒ CÔNG TRÌNH: toạ độ địa chỉ (Google Maps geocoder, lưu sẵn ở sheet ToaDo để không tra lại) =====
const HEAD_TD = ["Địa chỉ", "Vĩ độ", "Kinh độ", "Kết quả tra", "Cập nhật"];
function tdKhoa_(s) { return String(s || "").trim().toLowerCase().replace(/\s+/g, " "); }
function tdDoc_() {
  const sh = sheet_("ToaDo", HEAD_TD), n = sh.getLastRow(), m = {};
  (n < 2 ? [] : sh.getRange(2, 1, n - 1, 4).getValues()).forEach(function (r, j) {
    if (r[0]) m[tdKhoa_(r[0])] = { lat: +r[1] || 0, lng: +r[2] || 0, kq: String(r[3] || ""), dong: j + 2 };
  });
  return { sh: sh, m: m };
}
// Gửi về trang: { "địa chỉ (chuẩn hoá)": [vĩ độ, kinh độ, kết quả tra] } — chỉ đọc, không tra mới
function tdXem_() {
  const m = tdDoc_().m, o = {};
  Object.keys(m).forEach(function (k) { o[k] = [m[k].lat, m[k].lng, m[k].kq]; });
  return o;
}
// Tra toạ độ cho các địa chỉ chưa có (tối đa 25 địa chỉ mỗi lần), ưu tiên vùng Bắc Ninh - Hà Nội
function qlBanDo(k, ds) {
  qlKt_(k);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const t = tdDoc_(), moi = [], gc = Maps.newGeocoder().setRegion("vn").setLanguage("vi").setBounds(20.75, 105.55, 21.45, 106.45);
    let lan = 0;
    (Array.isArray(ds) ? ds : []).slice(0, 300).forEach(function (dc) {
      const kk = tdKhoa_(dc);
      if (!kk || t.m[kk] || lan >= 25) return;
      lan++;
      const r = gc.geocode(String(dc));
      let o = { lat: 0, lng: 0, kq: "Không tìm thấy" };
      if (r && r.status === "OK" && r.results && r.results.length) {
        const g = r.results[0].geometry.location;
        o = { lat: +g.lat, lng: +g.lng, kq: String(r.results[0].formatted_address || "").slice(0, 200) };
      } else if (r && r.status && r.status !== "ZERO_RESULTS") return;   // lỗi tạm thời (hết lượt...): không lưu, lần sau tra lại
      t.m[kk] = o;
      moi.push([String(dc).slice(0, 300), o.lat, o.lng, o.kq, new Date()]);
    });
    if (moi.length) t.sh.getRange(t.sh.getLastRow() + 1, 1, moi.length, 5).setValues(moi);
  } finally { lock.releaseLock(); }
  return JSON.stringify({ td: tdXem_() });
}
// Đặt vị trí bằng tay (bấm lên bản đồ) khi địa chỉ tra sai / không tìm thấy
function qlDatViTri(k, dc, lat, lng) {
  qlKt_(k);
  lat = +lat; lng = +lng;
  if (!tdKhoa_(dc) || !isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("Vị trí không hợp lệ");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const t = tdDoc_(), o = t.m[tdKhoa_(dc)], row = [String(dc).slice(0, 300), lat, lng, "Đặt tay trên bản đồ", new Date()];
    if (o) t.sh.getRange(o.dong, 1, 1, 5).setValues([row]); else t.sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return JSON.stringify({ td: tdXem_() });
}

// ===== MÁY MÓC, DỤNG CỤ: ai giữ, đã chạy bao nhiêu công trình, hạn bảo dưỡng =====
// Lịch máy = danh sách {so, ngay} (công trình mang máy đi). Số lần chạy = "đã chạy trước đây" + số công trình đã làm xong.
const HEAD_MM = ["Mã", "Tên máy", "Loại", "Người giữ", "Trạng thái", "Đã chạy trước đây", "Bảo dưỡng sau (lần)", "Bảo dưỡng sau (ngày)", "Bảo dưỡng lần cuối", "Ghi chú", "Lịch máy (đừng sửa)", "Lịch sử (đừng sửa)", "Cập nhật"];
const MM_TT = { san: "Sẵn sàng", sua: "Đang sửa", ngung: "Ngừng dùng" };
function mmMaTT_(v) { const s = String(v || ""); for (const k in MM_TT) if (MM_TT[k] === s || k === s) return k; return "san"; }
function mmDong_(r) {
  const tz = Session.getScriptTimeZone(), bd = r[8] instanceof Date ? Utilities.formatDate(r[8], tz, "yyyy-MM-dd") : String(r[8] || "").slice(0, 10);
  return { ma: String(r[0]), ten: String(r[1]), loai: String(r[2]), giu: String(r[3]), tt: mmMaTT_(r[4]), goc: +r[5] || 0, bdLan: +r[6] || 0, bdNgay: +r[7] || 0,
    ngayBD: bd, gc: String(r[9] || ""), lich: json_(r[10]) || [], ls: (json_(r[11]) || []).slice(-30) };
}
function mmDs_() {
  const sh = sheet_("MayMoc", HEAD_MM), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_MM.length).getValues()).filter(function (r) { return r[0]; }).map(mmDong_);
}
// Gắn máy cho 1 công trình: bỏ công trình này khỏi lịch mọi máy rồi thêm vào các máy được chọn
function mmGanLich_(so, ngay, ds) {
  const sh = sheet_("MayMoc", HEAD_MM), n = sh.getLastRow();
  if (n < 2) return;
  const chon = {}; ds.slice(0, 30).forEach(function (m) { chon[String(m)] = 1; });
  const v = sh.getRange(2, 11, n - 1, 1).getValues(), ma = sh.getRange(2, 1, n - 1, 1).getValues();
  let doi = false;
  v.forEach(function (r, j) {
    const cu = json_(r[0]) || [], l = cu.filter(function (x) { return String(x.so) !== String(so); });
    if (chon[String(ma[j][0])] && ngay) l.push({ so: String(so), ngay: String(ngay) });
    if (l.length !== cu.length || chon[String(ma[j][0])]) { r[0] = JSON.stringify(l.slice(-400)); doi = true; }
  });
  if (doi) sh.getRange(2, 11, n - 1, 1).setValues(v);
}
// viec: "luu" (thêm / sửa máy), "tt" (đổi trạng thái), "bd" (ghi đã bảo dưỡng)
function qlMay(k, viec, g) {
  qlKt_(k);
  g = g || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("MayMoc", HEAD_MM), tz = Session.getScriptTimeZone(), homNay = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
    let i = g.ma ? timDong_(sh, g.ma) : -1;
    if (viec === "luu") {
      const ten = String(g.ten || "").trim().slice(0, 100);
      if (!ten) throw new Error("Nhập tên máy");
      if (i < 2) {   // máy mới: mã tự tăng M01, M02...
        const n = sh.getLastRow(), dsMa = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return +String(r[0]).replace(/\D/g, "") || 0; });
        const ma = "M" + String(Math.max(0, ...dsMa) + 1).padStart(2, "0");
        sh.getRange(n + 1, 9).setNumberFormat("@");
        sh.getRange(n + 1, 1, 1, 13).setValues([[ma, ten, "", "", MM_TT.san, 0, 0, 0, "", "", "[]", JSON.stringify([{ ngay: homNay, viec: "Thêm máy" }]), new Date()]]);
        i = n + 1;
      }
      const r = sh.getRange(i, 1, 1, 13).getValues()[0], ls = json_(r[11]) || [];
      if (String(r[3]) !== String(g.giu || "") && r[3] !== "") ls.push({ ngay: homNay, viec: "Giao cho " + (String(g.giu || "") || "kho") + " (trước: " + r[3] + ")" });
      sh.getRange(i, 9).setNumberFormat("@");
      sh.getRange(i, 2, 1, 9).setValues([[ten, String(g.loai || "").slice(0, 60), String(g.giu || "").slice(0, 80), r[4] || MM_TT.san,
        Math.max(0, Math.round(+g.goc || 0)), Math.max(0, Math.round(+g.bdLan || 0)), Math.max(0, Math.round(+g.bdNgay || 0)), String(g.ngayBD || "").slice(0, 10), String(g.gc || "").slice(0, 300)]]);
      sh.getRange(i, 12, 1, 2).setValues([[JSON.stringify(ls.slice(-100)), new Date()]]);
    } else {
      if (i < 2) throw new Error("Không thấy máy " + g.ma);
      const ls = json_(sh.getRange(i, 12).getValue()) || [];
      if (viec === "tt") {
        if (!MM_TT[g.tt]) throw new Error("Trạng thái không hợp lệ");
        sh.getRange(i, 5).setValue(MM_TT[g.tt]);
        ls.push({ ngay: homNay, viec: MM_TT[g.tt] + (g.gc ? ": " + String(g.gc).slice(0, 200) : "") });
      } else if (viec === "bd") {
        sh.getRange(i, 9).setNumberFormat("@").setValue(homNay);
        if (mmMaTT_(sh.getRange(i, 5).getValue()) === "sua") sh.getRange(i, 5).setValue(MM_TT.san);
        ls.push({ ngay: homNay, viec: "Bảo dưỡng" + (g.gc ? ": " + String(g.gc).slice(0, 200) : ""), chay: Math.max(0, Math.round(+g.chay || 0)) });
      } else throw new Error("Thao tác không hợp lệ");
      sh.getRange(i, 12, 1, 2).setValues([[JSON.stringify(ls.slice(-100)), new Date()]]);
    }
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}


// ===== NHÂN VIÊN THỊ TRƯỜNG: bán nước giặt / hàng công ty sản xuất + chào vệ sinh công nghiệp =====
// App nhân viên: URL_CHINH?nv=<KHOA_NV> (link chung, chọn tên, PIN tuỳ chọn). Vị trí chỉ gửi khi app đang mở (5 phút/lần) + mỗi phiếu.
const HEAD_NV = ["Mã", "Tên", "SĐT", "Khu vực", "Chỉ tiêu doanh số/tháng", "Chỉ tiêu điểm ghé/tháng", "Hoa hồng hàng (%)", "Hoa hồng vệ sinh (%)", "Mã PIN", "Trạng thái", "Ghi chú", "Cập nhật", "Đồng ý theo dõi vị trí", "Ngày nghỉ", "Nhận khách từ (mã NV)"];
const HEAD_PNV = ["Mã phiếu", "Thời gian", "Mã NV", "Tên NV", "Khách / cửa hàng", "SĐT", "Địa chỉ", "Vĩ độ", "Kinh độ", "Sai số (m)", "Ảnh (Drive id)", "Bán hàng (đừng sửa)", "Tiền hàng", "Chào vệ sinh (đừng sửa)", "Kết quả", "Hẹn gặp lại", "Ghi chú", "Trạng thái đơn", "Trạng thái khách VS", "Cập nhật", "Phiếu xuất kho"];
const HEAD_VT = ["Thời gian", "Mã NV", "Vĩ độ", "Kinh độ", "Sai số (m)"];
function nvKhoa_() {
  const pr = PropertiesService.getScriptProperties();
  let k = pr.getProperty("KHOA_NV");
  if (!k) { k = Utilities.getUuid().replace(/-/g, "").slice(0, 16); pr.setProperty("KHOA_NV", k); }
  return k;
}
function trangNV_(p) {
  if (String(p.nv) !== nvKhoa_()) return trangLoi_("Link nhân viên không đúng hoặc đã đổi. Xin link mới từ quản lý.", "Link không đúng");
  const t = HtmlService.createTemplateFromFile("nhanvien");
  t.cauHinh = JSON.stringify({ k: String(p.nv) });
  return ganFavicon_(t.evaluate().setTitle("VIEGREEN · Nhân viên")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL));
}
function nvDs_() {
  const sh = sheet_("NhanVien", HEAD_NV), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_NV.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    return { ma: String(r[0]), ten: String(r[1]), sdt: String(r[2]), kv: String(r[3]), ctDs: +r[4] || 0, ctDiem: +r[5] || 0, hhHang: +r[6] || 0, hhVs: +r[7] || 0,
      pin: String(r[8] || ""), tt: String(r[9]) === "Nghỉ" ? "nghi" : "lam", gc: String(r[10] || ""), dongY: String(r[12] || ""),
      ngayNghi: r[13] instanceof Date ? Utilities.formatDate(r[13], Session.getScriptTimeZone(), "yyyy-MM-dd") : String(r[13] || "").slice(0, 10),
      nhanTu: String(r[14] || "").split(",").map(function (s) { return s.trim(); }).filter(String) };
  });
}
// Kiểm mã PIN (bắt buộc), khoá 15 phút sau 5 lần sai. Dùng chung cho nhân viên thị trường (nv) và người đi công trình (ct).
function ktPin_(loai, x, pin) {
  if (!/^\d{4,6}$/.test(String(x.pin || ""))) throw new Error("Bạn chưa có mã PIN. Nhờ quản lý đặt mã PIN 4–6 số trong app quản lý rồi đăng nhập lại.");
  const c = CacheService.getScriptCache(), kc = "pin_" + loai + "_" + x.ma, sai = +c.get(kc) || 0;
  if (sai >= 5) throw new Error("Nhập sai mã PIN quá 5 lần. Vui lòng thử lại sau 15 phút.");
  if (String(pin || "") !== x.pin) { c.put(kc, String(sai + 1), 900); Utilities.sleep(500); throw new Error("Sai mã PIN" + (sai + 1 >= 3 ? " (còn " + (5 - sai - 1) + " lần thử)" : "")); }
  if (sai) c.remove(kc);
  return x;
}
function nvKtPin_(k, ma, pin) {
  if (String(k) !== nvKhoa_()) throw new Error("Link không đúng, xin link mới từ quản lý");
  const nv = nvDs_().filter(function (x) { return x.ma === String(ma) && x.tt !== "nghi"; })[0];
  if (!nv) throw new Error("Không thấy tên nhân viên, chọn lại tên");
  return ktPin_("nv", nv, pin);
}
// Giờ làm dạng khoá để so lần đồng ý theo dõi vị trí (đổi giờ làm thì phải đồng ý lại)
function nvGioKey_(g) { return g.tu + "-" + g.den + " " + g.ngay.join(","); }
function nvGioChu_(g) {
  const thu = function (n) { return n === 8 ? "Chủ nhật" : "Thứ " + n; }, d = g.ngay.slice().sort(function (a, b) { return a - b; });
  const lien = d.length > 2 && d.every(function (n, i) { return !i || n === d[i - 1] + 1; });
  return g.tu + "–" + g.den + ", " + (lien ? thu(d[0]) + " đến " + thu(d[d.length - 1]) : d.map(thu).join(", "));
}
function nvDaDongY_(nv) { return String(nv.dongY || "").split(" | ")[1] === nvGioKey_(nvGio_()); }
function nvKt_(k, ma, pin) {
  const nv = nvKtPin_(k, ma, pin);
  if (!nvDaDongY_(nv)) throw new Error("CAN_DONG_Y|" + nvGioChu_(nvGio_()));
  return nv;
}
// Bàn giao khách của nhân viên nghỉ (cu) cho nhân viên đang làm (moi): đại lý phụ trách, kế hoạch viếng thăm chưa ghé từ hôm nay, và danh sách khách đã ghé (app người mới thấy khách + lịch hẹn của người cũ)
function nvBanGiao_(cu, moi) {
  const ds = nvDs_(), a = ds.filter(function (x) { return x.ma === cu; })[0], b = ds.filter(function (x) { return x.ma === moi; })[0];
  if (!a) throw new Error("Không thấy nhân viên nghỉ");
  if (!b || b.ma === a.ma || b.tt === "nghi") throw new Error("Chọn người nhận đang làm, khác người nghỉ");
  const k = function (s) { return String(s || "").trim().toLowerCase(); }, kq = { dl: 0, kh: 0 };
  const shD = sheet_("DaiLy", HEAD_DL), nD = shD.getLastRow();
  if (nD >= 2) { const col = shD.getRange(2, 11, nD - 1, 1).getValues(); let doi = false;
    col.forEach(function (r) { if (r[0] && (k(r[0]) === k(a.ten) || k(r[0]) === k(a.ma))) { r[0] = b.ten; kq.dl++; doi = true; } });
    if (doi) shD.getRange(2, 11, nD - 1, 1).setValues(col); }
  const shK = sheet_("KeHoachGhe", HEAD_KHG), nK = shK.getLastRow(), hn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  if (nK >= 2) { const v = shK.getRange(2, 1, nK - 1, 11).getValues(); let doi = false;
    v.forEach(function (r) { const ngay = r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), "yyyy-MM-dd") : String(r[1] || "").slice(0, 10);
      if (String(r[2]) === a.ma && String(r[10] || "cho") === "cho" && ngay >= hn) { r[2] = b.ma; kq.kh++; doi = true; } });
    if (doi) shK.getRange(2, 3, nK - 1, 1).setValues(v.map(function (r) { return [r[2]]; })); }
  const shN = sheet_("NhanVien", HEAD_NV), j = timDong_(shN, b.ma);
  if (j >= 2) { const nhan = b.nhanTu.concat(a.nhanTu, [a.ma]).filter(function (x, i, arr) { return x && x !== b.ma && arr.indexOf(x) === i; });
    shN.getRange(j, 15).setNumberFormat("@").setValue(nhan.join(",")); }
  return kq;
}
// PUBLIC: app nhân viên (?nv), kiểm link + PIN. Ghi lần đồng ý theo dõi vị trí cho giờ làm hiện tại.
function nvDongY(k, ma, pin) {
  const nv = nvKtPin_(k, ma, pin), lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("NhanVien", HEAD_NV), i = timDong_(sh, nv.ma);
    if (i < 2) throw new Error("Không thấy tên nhân viên");
    sh.getRange(i, 13).setNumberFormat("@").setValue(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm") + " | " + nvGioKey_(nvGio_()));
  } finally { lock.releaseLock(); }
  return nvCuaToi(k, ma, pin);
}
// Tồn kho hiện tại = tồn ban đầu + nhập - xuất (sheet PhieuKho); "cho" = đơn thị trường chưa giao
function tonHang_() {
  const sp = sheet_("PhieuKho", HEAD_PK), np = sp.getLastRow(), ton = {};
  (np < 2 ? [] : sp.getRange(2, 1, np - 1, 8).getValues()).forEach(function (r) { if (r[0]) ton[String(r[4])] = (ton[String(r[4])] || 0) + (String(r[1]) === "Xuất" ? -1 : 1) * (+r[7] || 0); });
  return ton;
}
function nvHang_() {
  const sh = sheet_("HangHoa", HEAD_HH), n = sh.getLastRow(), ton = tonHang_(), cho = dbGiu_();
  pnvDoc_("").forEach(function (p) { if (p.ttDon === "moi" && !p.px) p.don.forEach(function (x) { cho[x.ma] = (cho[x.ma] || 0) + x.sl; }); });
  const ds = (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_HH.length).getValues()).filter(function (r) { return r[0]; })
    .map(function (r) { const ma = String(r[0]), t = (+r[6] || 0) + (ton[ma] || 0); return { ma: ma, ten: String(r[1]), nhom: String(r[2]), dv: String(r[3]), gia: +r[5] || 0, giaSi: +r[9] || 0, siTu: +r[10] || 0, ton: t, cho: cho[ma] || 0 }; });
  const coGia = ds.filter(function (h) { return h.gia > 0; });
  return coGia.length ? coGia : ds;
}
function pnvDong_(r, tz) {
  const luc = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, "yyyy-MM-dd HH:mm") : String(r[1] || "");
  const hen = r[15] instanceof Date ? Utilities.formatDate(r[15], tz, "yyyy-MM-dd") : String(r[15] || "").slice(0, 10);
  return { id: String(r[0]), luc: luc, ngay: luc.slice(0, 10), ma: String(r[2]), ten: String(r[3]), khach: String(r[4]), sdt: String(r[5]), dc: String(r[6]),
    lat: +r[7] || 0, lng: +r[8] || 0, acc: +r[9] || 0, anh: String(r[10] || ""), don: nvDonDs_(r[11]), giao: (json_(r[11]) || {}).giao || null, tien: +r[12] || 0, vs: json_(r[13]),
    kq: String(r[14] || ""), hen: hen, gc: String(r[16] || ""), ttDon: String(r[17] || ""), ttVs: String(r[18] || ""), px: String(r[20] || "") };
}
function nvDonDs_(v) { const o = json_(v); return Array.isArray(o) ? o : (o && Array.isArray(o.ds) ? o.ds : []); }
// Đọc phiếu từ ngày "tu" (yyyy-MM-dd), có thể lọc theo nhân viên
function pnvDoc_(tu, ma) {
  const sh = sheet_("PhieuNV", HEAD_PNV), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, HEAD_PNV.length).getValues().filter(function (r) { return r[0] && (!ma || String(r[2]) === ma); })
    .map(function (r) { return pnvDong_(r, tz); }).filter(function (p) { return !tu || p.ngay >= tu; });
}
// Khách VS đã chốt: khớp SĐT phiếu chào VS với báo giá khách chốt / làm xong
function nvKhopBG_(bg) {
  const m = {};
  (bg || []).forEach(function (b) { const s = String(b.sdt || "").replace(/\D/g, ""); if (s.length >= 9 && (b.tt === "chot" || b.tt === "xong")) m[s.slice(-9)] = { so: b.so, tong: b.tong, ngay: b.ngay }; });
  return m;
}
function nvBgGon_() {
  const sb = sheet_("BaoGia", HEAD_BG), nb = sb.getLastRow();
  return (nb < 2 ? [] : sb.getRange(2, 1, nb - 1, 15).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    const st = json_(r[13]) || {}, f = st.f || {};
    return { so: String(r[0]), sdt: String(f.sdtkh || ""), tong: +r[8] || 0, tt: ttMa_(r[14]), ngay: "" };
  });
}
// ---- Gọi từ app nhân viên ----
function nvBatDau(k) {
  if (String(k) !== nvKhoa_()) throw new Error("Link không đúng, xin link mới từ quản lý");
  return JSON.stringify({ nv: nvDs_().filter(function (x) { return x.tt !== "nghi"; }).map(function (x) { return { ma: x.ma, ten: x.ten, kv: x.kv, coPin: !!x.pin }; }), ct: ctDs_().filter(function (x) { return x.tt !== "nghi"; }).map(function (x) { return { ma: x.ma, ten: x.ten, vt: x.vt, coPin: !!x.pin }; }), hang: nvHang_(), gio: nvGio_() });
}
function nvCuaToi(k, ma, pin) {
  const nv = nvKt_(k, ma, pin), tz = Session.getScriptTimeZone(), now = new Date();
  const homNay = Utilities.formatDate(now, tz, "yyyy-MM-dd"), thang = homNay.slice(0, 7);
  const ps = pnvDoc_(Utilities.formatDate(new Date(now.getTime() - 120 * 864e5), tz, "yyyy-MM-dd"), nv.ma);
  const khop = nvKhopBG_(nvBgGon_());
  const tu120 = Utilities.formatDate(new Date(now.getTime() - 120 * 864e5), tz, "yyyy-MM-dd");
  const psAll = (nv.nhanTu || []).reduce(function (a, m) { return a.concat(pnvDoc_(tu120, m)); }, []).concat(ps);   // + khách nhận bàn giao từ người đã nghỉ
  const thangNay = ps.filter(function (p) { return p.ngay.slice(0, 7) === thang; });
  const dsHang = thangNay.filter(function (p) { return p.ttDon !== "huy"; }).reduce(function (s, p) { return s + p.tien; }, 0);
  const daGiao = dbThuThangNV_(nv.ma, thang);   // hoa hồng bán hàng tính trên tiền hàng đã thu trong tháng
  const vsChot = thangNay.filter(function (p) { return p.vs && khop[String(p.sdt).replace(/\D/g, "").slice(-9)]; });
  const tienVs = vsChot.reduce(function (s, p) { return s + khop[String(p.sdt).replace(/\D/g, "").slice(-9)].tong; }, 0);
  const khach = {};
  psAll.forEach(function (p) { const kk = String(p.khach).trim().toLowerCase(); if (kk) khach[kk] = { ten: p.khach, sdt: p.sdt, dc: p.dc, lat: p.lat, lng: p.lng }; });
  const henHN = {};
  psAll.forEach(function (p) { if (p.hen && p.hen <= homNay) { const kk = String(p.khach).trim().toLowerCase(); if (!henHN[kk] || henHN[kk].hen < p.hen) henHN[kk] = p; } });
  // bỏ hẹn đã ghé lại sau ngày hẹn
  const hen = Object.keys(henHN).map(function (kk) { return henHN[kk]; }).filter(function (p) {
    return !psAll.some(function (q) { return String(q.khach).trim().toLowerCase() === String(p.khach).trim().toLowerCase() && q.luc > p.luc; });
  }).map(function (p) { return { khach: p.khach, sdt: p.sdt, dc: p.dc, hen: p.hen, gc: p.gc }; });
  return JSON.stringify({ toi: { ma: nv.ma, ten: nv.ten, ctDs: nv.ctDs, ctDiem: nv.ctDiem, hhHang: nv.hhHang, hhVs: nv.hhVs }, homNay: homNay,
    hnay: ps.filter(function (p) { return p.ngay === homNay; }).map(function (p) { return { luc: p.luc.slice(11), khach: p.khach, tien: p.tien, vs: !!p.vs, kq: p.kq }; }),
    thang: { diem: thangNay.length, ds: dsHang, daGiao: daGiao, vs: thangNay.filter(function (p) { return p.vs; }).length, vsChot: vsChot.length, tienVs: tienVs,
      hh: Math.round(daGiao * nv.hhHang / 100 + tienVs * nv.hhVs / 100) },
    don: ps.filter(function (p) { return p.don.length; }).slice(-30).reverse().map(function (p) { return { luc: p.luc, khach: p.khach, tien: p.tien, tt: p.ttDon, giao: p.giao, ds: p.don }; }),
    hang: nvHang_(), kh: khgDoc_(homNay, homNay, nv.ma),
    dl: dlCuaNV_(nv), hen: hen, khach: Object.keys(khach).map(function (kk) { return khach[kk]; }).slice(-300) });
}
function nvThuMucAnh_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty("ANH_NV_ID");
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) {} }
  const it = DriveApp.getFoldersByName("VIEGREEN - Ảnh thị trường"), f = it.hasNext() ? it.next() : DriveApp.createFolder("VIEGREEN - Ảnh thị trường");
  pr.setProperty("ANH_NV_ID", f.getId());
  return f;
}
function nvLuuPhieu(k, ma, pin, g) {
  const nv = nvKt_(k, ma, pin);
  g = g || {};
  const khach = String(g.khach || "").trim().slice(0, 120);
  if (!khach) throw new Error("Nhập tên khách / cửa hàng");
  const tz = Session.getScriptTimeZone(), now = new Date();
  const trongGio = nvTrongGio_(nvGio_()), lat = trongGio && isFinite(+g.lat) && +g.lat ? +(+g.lat).toFixed(6) : "", lng = trongGio && isFinite(+g.lng) && +g.lng ? +(+g.lng).toFixed(6) : "";
  let anh = "";
  const m = String(g.anh || "").match(/^data:image\/(jpeg|png);base64,(.+)$/);
  if (m && m[2].length < 4000000) {
    const f = nvThuMucAnh_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), "image/" + m[1],
      Utilities.formatDate(now, tz, "yyMMdd-HHmm") + " " + nv.ten + " - " + khach.slice(0, 40) + (m[1] === "png" ? ".png" : ".jpg")));
    anh = f.getId();
  }
  const don = (Array.isArray(g.don) ? g.don : []).map(function (x) { return { ma: String(x.ma || "").slice(0, 30), ten: String(x.ten || "").slice(0, 100), dv: String(x.dv || "").slice(0, 20), sl: Math.max(0, +x.sl || 0), gia: Math.max(0, Math.round(+x.gia || 0)) }; })
    .filter(function (x) { return x.sl > 0; }).slice(0, 50);
  const tien = don.reduce(function (s, x) { return s + x.sl * x.gia; }, 0);
  const gg = g.giao || {}, giao = { dc: String(gg.dc || g.dc || "").slice(0, 200), nhan: String(gg.nhan || "").slice(0, 80), sdt: String(gg.sdt || g.sdt || "").slice(0, 30), ngay: String(gg.ngay || "").slice(0, 10), gc: String(gg.gc || "").slice(0, 200) };
  if (don.length && !giao.dc) throw new Error("Nhập địa chỉ giao hàng");
  const vs = g.vs ? { loai: String(g.vs.loai || "").slice(0, 60), dt: Math.max(0, +g.vs.dt || 0), nhuCau: String(g.vs.nhuCau || "").slice(0, 400), henKS: String(g.vs.henKS || "").slice(0, 10) } : null;
  const id = "TT-" + Utilities.formatDate(now, tz, "yyMMdd-HHmmss") + "-" + nv.ma;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("PhieuNV", HEAD_PNV), i = sh.getLastRow() + 1;
    sh.getRange(i, 16).setNumberFormat("@");
    sh.getRange(i, 1, 1, HEAD_PNV.length).setValues([[id, now, nv.ma, nv.ten, khach, String(g.sdt || "").slice(0, 30), String(g.dc || "").slice(0, 200), lat, lng, Math.round(+g.acc || 0) || "",
      anh, don.length ? JSON.stringify({ ds: don, giao: giao }) : "", tien, vs ? JSON.stringify(vs) : "", String(g.kq || "").slice(0, 20), String(g.hen || "").slice(0, 10), String(g.gc || "").slice(0, 500),
      don.length ? "moi" : "", vs ? "moi" : "", now, ""]]);
    if (don.length) sh.getRange(i, 21).setValue(dbTuNV_(id, nv, khach, String(g.sdt || "").slice(0, 30), String(g.dc || "").slice(0, 200), don, giao, String(g.gc || "").slice(0, 300)));   // sổ đơn: giữ hàng, thu đủ mới trừ kho
    const dlK = dlTheoKhach_(g.sdt, khach);   // khách là đại lý -> tự ghi 1 lần chăm sóc "Ghé"
    if (dlK) dlGhiCS_(dlK.ma, { cach: "ghe", nd: "Ghé thăm" + (g.kq ? " · " + String(g.kq).slice(0, 20) : "") + (don.length ? " · đặt " + tien.toLocaleString("vi-VN") + " đ" : "") + (g.gc ? " · " + String(g.gc).slice(0, 120) : ""), hen: String(g.hen || "").slice(0, 10), nguoi: nv.ten });
    if (lat !== "") sheet_("ViTriNV", HEAD_VT).appendRow([now, nv.ma, lat, lng, Math.round(+g.acc || 0) || ""]);
    if (g.kh) khgCheckOut_(g.kh, nv.ma, id, g.kq, now);   // phiếu gửi từ điểm kế hoạch = check-out
    skGhi_("nv", nv.ten + " ghé " + khach + (don.length ? " · đặt hàng " + tien.toLocaleString("vi-VN") + " đ" : "") + (vs ? " · cần báo giá vệ sinh" : "") + (g.kq ? " · " + String(g.kq).slice(0, 20) : ""), nv.ten, don.length ? "ban" : "tt", id);
  } finally { lock.releaseLock(); }
  return nvCuaToi(k, ma, pin);
}
function nvViTri(k, ma, pin, lat, lng, acc) {
  const nv = nvKt_(k, ma, pin);
  if (!isFinite(+lat) || !isFinite(+lng) || !+lat) return "bo qua";
  if (!nvTrongGio_(nvGio_())) return "ngoai gio";   // ngoài giờ làm: không lưu vị trí
  sheet_("ViTriNV", HEAD_VT).appendRow([new Date(), nv.ma, +(+lat).toFixed(6), +(+lng).toFixed(6), Math.round(+acc || 0) || ""]);
  return "ok";
}
// ---- Trang quản lý ----
function vtDoc_(ngay, ma) {
  const sh = sheet_("ViTriNV", HEAD_VT), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  const tu = Math.max(2, n - 6000);   // đọc phần cuối sheet (đủ vài ngày)
  return sh.getRange(tu, 1, n - tu + 1, 5).getValues().filter(function (r) { return r[0] instanceof Date && (!ma || String(r[1]) === ma); })
    .map(function (r) { return { luc: Utilities.formatDate(r[0], tz, "yyyy-MM-dd HH:mm"), ma: String(r[1]), lat: +r[2], lng: +r[3], acc: +r[4] || 0 }; })
    .filter(function (v) { return !ngay || v.luc.slice(0, 10) === ngay; });
}
function qlNvXem_(bg) {
  const tz = Session.getScriptTimeZone(), now = new Date(), homNay = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const vt = vtDoc_(""), cuoi = {};
  vt.forEach(function (v) { cuoi[v.ma] = v; });
  return { ds: nvDs_().map(function (x) { const o = Object.assign({}, x); o.coPin = !!x.pin; delete o.pin; return o; }),
    phieu: pnvDoc_(Utilities.formatDate(new Date(now.getTime() - 100 * 864e5), tz, "yyyy-MM-dd")),
    vtCuoi: cuoi, vtHomNay: vtNgay_(homNay), khop: nvKhopBG_(bg), link: goc_() + "nv=" + nvKhoa_(), gio: nvGio_(),
    kh: khgDoc_(Utilities.formatDate(new Date(now.getTime() - 45 * 864e5), tz, "yyyy-MM-dd"), Utilities.formatDate(new Date(now.getTime() + 62 * 864e5), tz, "yyyy-MM-dd")) };
}
// Ảnh cửa hàng của nhân viên để riêng tư trên Drive; app quản lý (đã đăng nhập) xem qua hàm này. lon = true: ảnh gốc, ngược lại ảnh nhỏ.
function qlAnhNV(k, id, lon) {
  qlKt_(k);
  id = String(id || "");
  const sh = sheet_("PhieuNV", HEAD_PNV), n = sh.getLastRow();
  const shK = sheet_("KeHoachGhe", HEAD_KHG), nK = shK.getLastRow();
  if (!id || !((n >= 2 && sh.getRange(2, 11, n - 1, 1).getValues().some(function (r) { return String(r[0]) === id; })) || (nK >= 2 && shK.getRange(2, 17, nK - 1, 1).getValues().some(function (r) { return String(r[0]) === id; })))) throw new Error("Không thấy ảnh");
  const f = DriveApp.getFileById(id);
  let b = null;
  if (!lon) { try { b = f.getThumbnail(); } catch (x) { b = null; } }
  if (!b || b.getBytes().length < 300) b = f.getBlob();
  if (b.getBytes().length > 4500000) throw new Error("Ảnh quá lớn");
  return "data:" + (b.getContentType() || "image/jpeg") + ";base64," + Utilities.base64Encode(b.getBytes());
}
function qlNvHanhTrinh(k, ma, ngay) {
  qlKt_(k);
  return JSON.stringify(vtNgay_(String(ngay || "").slice(0, 10), String(ma || "")));
}
// ===== KẾ HOẠCH VIẾNG THĂM: quản lý giao điểm cần ghé theo ngày; nhân viên check-in (bắt buộc ảnh + vị trí), so khoảng cách với địa chỉ khách; gửi phiếu = check-out =====
const HEAD_KHG = ["Mã", "Ngày", "Mã NV", "Khách / cửa hàng", "SĐT", "Địa chỉ", "Vĩ độ khách", "Kinh độ khách", "Nguồn toạ độ", "Ghi chú giao việc", "Trạng thái", "Check-in lúc", "Vĩ độ check-in", "Kinh độ check-in", "Sai số (m)", "Cách địa chỉ (m)", "Ảnh check-in (Drive id)", "Check-out lúc", "Kết quả", "Phiếu ghé", "Người giao", "Cập nhật"];
const KHG_XA = 300, KHG_XA_TRA = 1000;   // cách toạ độ khách hơn 300 m (toạ độ từ GPS phiếu cũ) / 1000 m (toạ độ tra từ địa chỉ, kém chính xác) -> cảnh báo
function khgKc_(a1, o1, a2, o2) {
  const r = Math.PI / 180, dA = (a2 - a1) * r, dO = (o2 - o1) * r;
  const x = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dO / 2) * Math.sin(dO / 2);
  return Math.round(2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(x))));
}
function khgDong_(r, tz) {
  const f = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, "yyyy-MM-dd HH:mm") : String(v || ""); };
  const ngay = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, "yyyy-MM-dd") : String(r[1] || "").slice(0, 10);
  const kc = r[15] === "" || r[15] === null ? null : +r[15], nguon = String(r[8] || "");
  return { id: String(r[0]), ngay: ngay, ma: String(r[2]), khach: String(r[3] || ""), sdt: String(r[4] || ""), dc: String(r[5] || ""), lat: +r[6] || 0, lng: +r[7] || 0, nguon: nguon, gc: String(r[9] || ""),
    tt: String(r[10] || "cho"), ci: f(r[11]), ciLat: +r[12] || 0, ciLng: +r[13] || 0, acc: +r[14] || 0, kc: kc, xa: kc !== null && kc > (/^Tra/.test(nguon) ? KHG_XA_TRA : KHG_XA),
    anh: String(r[16] || ""), co: f(r[17]), kq: String(r[18] || ""), phieu: String(r[19] || ""), nguoi: String(r[20] || "") };
}
function khgDoc_(tu, den, ma) {
  const sh = sheet_("KeHoachGhe", HEAD_KHG), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, HEAD_KHG.length).getValues().filter(function (r) { return r[0] && (!ma || String(r[2]) === ma); })
    .map(function (r) { return khgDong_(r, tz); }).filter(function (x) { return (!tu || x.ngay >= tu) && (!den || x.ngay <= den); })
    .sort(function (a, b) { return a.ngay.localeCompare(b.ngay) || a.id.localeCompare(b.id); });
}
// Toạ độ khách để so check-in: ưu tiên vị trí GPS của phiếu ghé cũ ở đúng khách đó (sai số <= 150 m), sau đó mới tra địa chỉ trên bản đồ
function khgToaDo_(ds) {
  const ps = pnvDoc_("").filter(function (p) { return p.lat && p.lng && (!p.acc || p.acc <= 150); });
  const t = tdDoc_(); let gc = null, moi = [];
  const kq = ds.map(function (x) {
    const s9 = sdt9_(x.sdt), k = String(x.khach || "").trim().toLowerCase();
    const p = ps.filter(function (q) { return (s9.length === 9 && sdt9_(q.sdt) === s9) || (k && String(q.khach).trim().toLowerCase() === k); }).pop();
    if (p) return { lat: p.lat, lng: p.lng, nguon: "GPS phiếu ghé " + p.ngay };
    const kk = tdKhoa_(x.dc);
    if (!kk) return { lat: "", lng: "", nguon: "" };
    if (!t.m[kk] && moi.length < 25) {
      gc = gc || Maps.newGeocoder().setRegion("vn").setLanguage("vi").setBounds(20.75, 105.55, 21.45, 106.45);
      const r = gc.geocode(String(x.dc));
      let o = { lat: 0, lng: 0, kq: "Không tìm thấy" };
      if (r && r.status === "OK" && r.results && r.results.length) { const g = r.results[0].geometry.location; o = { lat: +g.lat, lng: +g.lng, kq: String(r.results[0].formatted_address || "").slice(0, 200) }; }
      if (r && (r.status === "OK" || r.status === "ZERO_RESULTS")) { t.m[kk] = o; moi.push([String(x.dc).slice(0, 300), o.lat, o.lng, o.kq, new Date()]); }
    }
    const o = t.m[kk];
    return o && o.lat ? { lat: o.lat, lng: o.lng, nguon: "Tra địa chỉ" } : { lat: "", lng: "", nguon: "" };
  });
  if (moi.length) t.sh.getRange(t.sh.getLastRow() + 1, 1, moi.length, 5).setValues(moi);
  return kq;
}
// g = { ma: mã NV, ngay: [yyyy-MM-dd, ...], ds: [{khach, sdt, dc, gc}] } -> mỗi ngày × mỗi khách một dòng
function khgThem_(g, nguoi) {
  const nv = nvDs_().filter(function (x) { return x.ma === String(g.ma || ""); })[0];
  if (!nv) throw new Error("Chọn nhân viên");
  const ngay = (Array.isArray(g.ngay) ? g.ngay : [g.ngay]).map(function (d) { return String(d || "").slice(0, 10); }).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).slice(0, 31);
  if (!ngay.length) throw new Error("Chọn ngày");
  const ds = (Array.isArray(g.ds) ? g.ds : []).map(function (x) { return { khach: String(x.khach || "").trim().slice(0, 120), sdt: String(x.sdt || "").slice(0, 30), dc: String(x.dc || "").trim().slice(0, 200), gc: String(x.gc || "").slice(0, 300) }; })
    .filter(function (x) { return x.khach; }).slice(0, 60);
  if (!ds.length) throw new Error("Thêm ít nhất một khách cần ghé");
  if (ngay.length * ds.length > 400) throw new Error("Nhiều quá: tối đa 400 điểm mỗi lần giao");
  const td = khgToaDo_(ds), sh = sheet_("KeHoachGhe", HEAD_KHG), now = new Date(), tz = Session.getScriptTimeZone(), rows = [];
  let so = 0;
  ngay.forEach(function (d) { ds.forEach(function (x, j) {
    rows.push(["KH-" + Utilities.formatDate(now, tz, "yyMMddHHmmss") + "-" + String(++so).padStart(3, "0"), d, nv.ma, x.khach, x.sdt, x.dc, td[j].lat, td[j].lng, td[j].nguon, x.gc, "cho", "", "", "", "", "", "", "", "", "", String(nguoi || ""), now]);
  }); });
  const i = sh.getLastRow() + 1;
  sh.getRange(i, 2, rows.length, 1).setNumberFormat("@"); sh.getRange(i, 5, rows.length, 1).setNumberFormat("@");
  sh.getRange(i, 1, rows.length, HEAD_KHG.length).setValues(rows);
}
function khgXoa_(id) {
  const sh = sheet_("KeHoachGhe", HEAD_KHG), i = timDong_(sh, String(id || ""));
  if (i < 2) throw new Error("Không thấy điểm kế hoạch");
  if (String(sh.getRange(i, 11).getValue()) !== "cho") throw new Error("Nhân viên đã check-in điểm này, không xoá được");
  sh.deleteRow(i);
}
// PUBLIC: app nhân viên — check-in tại khách trong kế hoạch: bắt buộc ảnh chụp tại chỗ + vị trí
function nvCheckIn(k, ma, pin, g) {
  const nv = nvKt_(k, ma, pin); g = g || {};
  const lat = +g.lat, lng = +g.lng;
  if (!isFinite(lat) || !isFinite(lng) || !lat || !lng) throw new Error("Chưa lấy được vị trí. Bật định vị rồi thử lại");
  const m = String(g.anh || "").match(/^data:image\/(jpeg|png);base64,(.+)$/);
  if (!m || m[2].length >= 4000000) throw new Error("Cần chụp ảnh tại chỗ để check-in");
  const tz = Session.getScriptTimeZone(), now = new Date(), homNay = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("KeHoachGhe", HEAD_KHG), i = timDong_(sh, String(g.id || ""));
    if (i < 2) throw new Error("Không thấy điểm này trong kế hoạch");
    const x = khgDong_(sh.getRange(i, 1, 1, HEAD_KHG.length).getValues()[0], tz);
    if (x.ma !== nv.ma) throw new Error("Điểm này không phải của bạn");
    if (x.ngay !== homNay) throw new Error("Điểm này không thuộc kế hoạch hôm nay");
    if (x.tt === "xong") throw new Error("Điểm này đã gửi phiếu rồi");
    const f = nvThuMucAnh_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), "image/" + m[1], Utilities.formatDate(now, tz, "yyMMdd-HHmm") + " " + nv.ten + " - check-in " + x.khach.slice(0, 40) + (m[1] === "png" ? ".png" : ".jpg")));
    const kc = x.lat && x.lng ? khgKc_(x.lat, x.lng, lat, lng) : "";
    sh.getRange(i, 11, 1, 7).setValues([["ci", now, +lat.toFixed(6), +lng.toFixed(6), Math.round(+g.acc || 0) || "", kc, f.getId()]]);
    sh.getRange(i, 22).setValue(now);
    skGhi_("checkin", nv.ten + " check-in " + x.khach, nv.ten, "tt", String(g.id || ""));
    if (nvTrongGio_(nvGio_())) sheet_("ViTriNV", HEAD_VT).appendRow([now, nv.ma, +lat.toFixed(6), +lng.toFixed(6), Math.round(+g.acc || 0) || ""]);
  } finally { lock.releaseLock(); }
  return nvCuaToi(k, ma, pin);
}
// Gửi phiếu từ điểm kế hoạch = check-out: ghi giờ ra, kết quả, mã phiếu
function khgCheckOut_(id, ma, phieu, kq, now) {
  const sh = sheet_("KeHoachGhe", HEAD_KHG), i = timDong_(sh, String(id || ""));
  if (i < 2 || String(sh.getRange(i, 3).getValue()) !== ma) return;
  sh.getRange(i, 11).setValue("xong");
  sh.getRange(i, 18, 1, 3).setValues([[now, String(kq || "").slice(0, 20), phieu]]);
  sh.getRange(i, 22).setValue(now);
}
// Vị trí trong 1 ngày (yyyy-MM-dd): tìm nhị phân trên cột thời gian (sheet ghi nối đuôi theo giờ),
// nên xem được hành trình cả những ngày cũ (trước đây chỉ đọc 6000 dòng cuối -> ngày cũ ra trống).
function vtNgay_(ngay, ma) {
  const sh = sheet_("ViTriNV", HEAD_VT), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2 || !/^\d{4}-\d\d-\d\d$/.test(ngay)) return [];
  const t0 = Utilities.parseDate(ngay + " 00:00:00", tz, "yyyy-MM-dd HH:mm:ss").getTime(), t1 = t0 + 864e5;
  const tg = sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return r[0] instanceof Date ? r[0].getTime() : 0; });
  const tim = function (t) { let a = 0, b = tg.length; while (a < b) { const c = (a + b) >> 1; if (tg[c] < t) a = c + 1; else b = c; } return a; };
  const a = Math.max(0, tim(t0) - 30), b = Math.min(tg.length, tim(t1) + 30);
  if (b <= a) return [];
  return sh.getRange(a + 2, 1, b - a, 5).getValues().filter(function (r) { return r[0] instanceof Date && r[0].getTime() >= t0 && r[0].getTime() < t1 && (!ma || String(r[1]) === ma); })
    .map(function (r) { return { luc: Utilities.formatDate(r[0], tz, "yyyy-MM-dd HH:mm"), ma: String(r[1]), lat: +r[2], lng: +r[3], acc: +r[4] || 0 }; });
}
// PUBLIC (trang quản lý, đã đăng nhập): số liệu vị trí nhẹ để bản đồ tự cập nhật mỗi phút, không phải tải lại toàn bộ.
function qlNvViTri(k) {
  qlKt_(k);
  const tz = Session.getScriptTimeZone(), now = new Date(), homNay = Utilities.formatDate(now, tz, "yyyy-MM-dd"), cuoi = {};
  vtDoc_("").forEach(function (v) { cuoi[v.ma] = v; });
  return JSON.stringify({ luc: Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm:ss"), homNay: homNay, vtCuoi: cuoi, vtHomNay: vtNgay_(homNay), phieuHN: pnvDoc_(homNay) });
}
// viec: "luu" (thêm/sửa nhân viên), "don" (đơn: giao/huy/moi), "vs" (khách VS: bao/khong/moi)
function qlNV(k, viec, g) {
  qlKt_(k);
  g = g || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (viec === "luu") {
      const sh = sheet_("NhanVien", HEAD_NV), ten = String(g.ten || "").trim().slice(0, 80);
      if (!ten) throw new Error("Nhập tên nhân viên");
      if (g.pin !== "__giu__" && String(g.pin || "") && !/^\d{4,6}$/.test(String(g.pin))) throw new Error("Mã PIN là 4–6 chữ số");
      let i = g.ma ? timDong_(sh, g.ma) : -1;
      if (i < 2) {
        if (g.tt !== "nghi" && !/^\d{4,6}$/.test(String(g.pin || ""))) throw new Error("Nhập mã PIN 4–6 số cho nhân viên (bắt buộc)");
        const n = sh.getLastRow(), so = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return +String(r[0]).replace(/\D/g, "") || 0; });
        i = n + 1;
        sh.getRange(i, 1).setValue("NV" + String(Math.max.apply(null, [0].concat(so)) + 1).padStart(2, "0"));
      }
      const pinCu = String(sh.getRange(i, 9).getValue() || ""), pin = g.pin === "__giu__" ? pinCu : String(g.pin || "").replace(/\D/g, "").slice(0, 6);
      if (g.tt !== "nghi" && !/^\d{4,6}$/.test(pin)) throw new Error("Nhập mã PIN 4–6 số cho nhân viên (bắt buộc)");
      sh.getRange(i, 3).setNumberFormat("@"); sh.getRange(i, 9).setNumberFormat("@");
      sh.getRange(i, 2, 1, 11).setValues([[ten, String(g.sdt || "").slice(0, 30), String(g.kv || "").slice(0, 80), Math.max(0, Math.round(+g.ctDs || 0)), Math.max(0, Math.round(+g.ctDiem || 0)),
        Math.max(0, +g.hhHang || 0), Math.max(0, +g.hhVs || 0), pin, g.tt === "nghi" ? "Nghỉ" : "Đang làm", String(g.gc || "").slice(0, 300), new Date()]]);
      // Nghỉ việc: ghi ngày nghỉ; có chọn người nhận thì bàn giao đại lý phụ trách, kế hoạch chưa ghé, danh sách khách đã ghé
      const maNV = String(sh.getRange(i, 1).getValue()), cuNghi = sh.getRange(i, 14).getValue();
      sh.getRange(i, 14).setNumberFormat("@");
      if (g.tt === "nghi") {
        const nn = /^\d{4}-\d{2}-\d{2}$/.test(String(g.ngayNghi || "")) ? String(g.ngayNghi) : (cuNghi instanceof Date ? Utilities.formatDate(cuNghi, Session.getScriptTimeZone(), "yyyy-MM-dd") : String(cuNghi || "") || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"));
        sh.getRange(i, 14).setValue(nn);
        if (g.giao) nvBanGiao_(maNV, String(g.giao));
      } else sh.getRange(i, 14).setValue("");
    } else if (viec === "don" || viec === "vs") {
      const sh = sheet_("PhieuNV", HEAD_PNV), i = timDong_(sh, g.id);
      if (i < 2) throw new Error("Không thấy phiếu " + g.id);
      const ok = viec === "don" ? ["moi", "giao", "huy"] : ["moi", "bao", "khong"];
      if (ok.indexOf(g.tt) < 0) throw new Error("Trạng thái không hợp lệ");
      const refDon = viec === "don" ? String(sh.getRange(i, 21).getValue() || "") : "";
      if (/^DH-/.test(refDon)) dbTheoNV_(refDon, g.tt, "");
      sh.getRange(i, viec === "don" ? 18 : 19).setValue(g.tt);
      if (viec === "don" && !/^DH-/.test(refDon)) nvDonKho_(sh, i, g.tt);   // đã giao -> tạo phiếu xuất kho (vào công nợ); bỏ giao -> xoá phiếu đó
      sh.getRange(i, 20).setValue(new Date());
    } else if (viec === "khThem") khgThem_(g, qlKt_(k).ten);
    else if (viec === "khXoa") khgXoa_(g.id);
    else throw new Error("Thao tác không hợp lệ");
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}


// ===== NỐI: đơn thị trường đã giao -> phiếu xuất kho (trừ tồn, vào công nợ) =====
function nvDonKho_(sh, i, tt) {
  const r = sh.getRange(i, 1, 1, 21).getValues()[0], pxCu = String(r[20] || ""), sk = sheet_("PhieuKho", HEAD_PK);
  if (tt !== "giao") {   // huỷ / mở lại đơn: bỏ phiếu xuất đã tạo tự động
    if (pxCu) { xoaPhieu_(sk, pxCu, "nv-" + r[0]); sh.getRange(i, 21).setValue(""); }
    return;
  }
  if (pxCu) return;
  const o = json_(r[11]) || {}, ds = Array.isArray(o) ? o : (o.ds || []), gi = o.giao || {};
  if (!ds.length) return;
  const tz = Session.getScriptTimeZone(), now = new Date(), dau = "PX-" + Utilities.formatDate(now, tz, "yyMMdd") + "-";
  const n = sk.getLastRow(), co = {};
  (n < 2 ? [] : sk.getRange(2, 1, n - 1, 1).getValues()).forEach(function (x) { co[String(x[0])] = 1; });
  let k = 0, so;
  do { k++; so = dau + (k < 10 ? "0" : "") + k; } while (co[so]);
  const ph = { id: "nv-" + r[0], loai: "xuat", so: so, ngay: Utilities.formatDate(now, tz, "yyyy-MM-dd"), doiTac: String(r[4]), nguoi: String(r[3]), chungTu: String(r[0]),
    ghiChu: "Đơn thị trường " + r[3] + (gi.dc ? " · giao " + gi.dc : ""), sdt: String(gi.sdt || r[5] || ""), nvPhieu: String(r[2]),
    dong: ds.map(function (x) { return { ma: x.ma, sl: +x.sl || 0, gia: +x.gia || 0 }; }), luc: now.getTime(), daThu: 0 };
  const hh = {}, sv = sheet_("HangHoa", HEAD_HH), m = sv.getLastRow();
  if (m > 1) sv.getRange(2, 1, m - 1, 4).getValues().forEach(function (x) { hh[String(x[0])] = x; });
  const rows = ph.dong.map(function (x, j) { const h = hh[x.ma] || [];
    return [so, "Xuất", ph.ngay, ph.doiTac, x.ma, h[1] || "", h[3] || "", x.sl, x.gia, x.sl * x.gia, ph.ghiChu, now, j === 0 ? JSON.stringify(ph) : ""]; });
  const r0 = sk.getLastRow() + 1;
  sk.getRange(r0, 3, rows.length, 1).setNumberFormat("@");
  sk.getRange(r0, 1, rows.length, HEAD_PK.length).setValues(rows);
  sh.getRange(i, 21).setValue(so);
}
// Ghi khách trả tiền cho 1 phiếu xuất (cộng dồn "daThu" trong dữ liệu phiếu)
function qlThuPhieu(k, so, tien) {
  qlKt_(k);
  tien = Math.round(+tien || 0);
  if (!tien) throw new Error("Số tiền không hợp lệ");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sk = sheet_("PhieuKho", HEAD_PK), n = sk.getLastRow(), v = n < 2 ? [] : sk.getRange(2, 1, n - 1, HEAD_PK.length).getValues();
    let j = -1;
    for (let a = 0; a < v.length; a++) if (String(v[a][0]) === String(so) && v[a][12]) { j = a; break; }
    if (j < 0) throw new Error("Không thấy phiếu " + so);
    const ph = json_(v[j][12]) || {};
    ph.daThu = Math.max(0, (+ph.daThu || 0) + tien);
    ph.ngayThu = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
    sk.getRange(j + 2, 13).setValue(JSON.stringify(ph));
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}
// Công cụ báo giá cũ: mở báo giá mới với tên / SĐT / địa chỉ khách điền sẵn (&kh=&sdt=&dc=&lh=)
function qlDienKhach_(p) {
  if (p.mau) return mauDienSan_(p);
  if (!p.kh) return "";
  const o = { khach: String(p.kh).slice(0, 120), sdtkh: String(p.sdt || "").slice(0, 30), dc: String(p.dc || "").slice(0, 200), lh: String(p.lh || "").slice(0, 80), mg: String(p.mg || "").slice(0, 12), nguon: nguonNhan_(p.nguon) };
  return '<script>(function(){var O=' + JSON.stringify(o).replace(/</g, "\\u003c").replace(/\//g, "\\u002f") + ',n=0,t=setInterval(function(){n++;var e=document.getElementById("khach");if(e||n>40){clearInterval(t);if(!e)return;Object.keys(O).forEach(function(id){var x=document.getElementById(id);if(x&&O[id]){x.value=O[id];x.dispatchEvent(new Event("input",{bubbles:true}));x.dispatchEvent(new Event("change",{bubbles:true}));}});try{e.scrollIntoView();}catch(z){}}},400);})();</script>';
}


// ===== Giờ làm việc của nhân viên thị trường: chỉ lấy / lưu vị trí trong khung này (Cài đặt › Nhân viên thị trường) =====
// nvNgay: thứ trong tuần, 2..7 = thứ 2..thứ 7, 8 = Chủ nhật. Mặc định 07:30–17:30, thứ 2 đến thứ 7.
function nvGio_() {
  const c = qlCfg_(), gio = function (v, md) { const m = String(v || "").trim().match(/^(\d{1,2})[:h.](\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? String(+m[1]).padStart(2, "0") + ":" + m[2] : md; };
  const ngay = String(c.nvNgay || "").split(/[^\d]+/).filter(Boolean).map(Number).filter(function (n) { return n >= 2 && n <= 8; });
  return { tu: gio(c.nvTu, "07:30"), den: gio(c.nvDen, "17:30"), ngay: ngay.length ? ngay : [2, 3, 4, 5, 6, 7] };
}
function nvTrongGio_(g, d) {
  const tz = Session.getScriptTimeZone(), t = d || new Date(), hm = Utilities.formatDate(t, tz, "HH:mm"), u = +Utilities.formatDate(t, tz, "u");   // u: 1 = thứ 2 ... 7 = CN
  return g.ngay.indexOf(u === 7 ? 8 : u + 1) >= 0 && hm >= g.tu && hm <= g.den;
}


// ===== TRANG CÔNG KHAI: KHÁCH TỰ GỬI YÊU CẦU BÁO GIÁ (URL_CHINH?yc  · thêm &nguon=facebook|zalo|google để biết khách đến từ đâu) =====
// Giá ước tính tính ở máy chủ theo đúng cách công cụ báo giá (công thợ + hoá chất + máy + xe, quản lý %, lãi sàn); trang khách chỉ thấy khoảng giá.
const HEAD_YC = ["Mã", "Thời gian", "Họ tên", "SĐT", "Dịch vụ", "Diện tích", "Khu vực", "Địa chỉ", "Ước tính", "Nguồn", "Ghi chú", "Trạng thái", "Cập nhật", "Email", "Báo giá đã gửi", "Đã gửi email lúc", "Mã giảm giá"];
const YC_HM = [{ ten: "Vệ sinh sau xây dựng", ns: 65, hc: 3000, may: 1500 }, { ten: "Vệ sinh nhà xưởng", ns: 120, hc: 1500, may: 1000 }, { ten: "Vệ sinh định kỳ văn phòng", ns: 150, hc: 800, may: 500 },
  { ten: "Đánh bóng / phủ bóng sàn", ns: 50, hc: 4000, may: 2500 }, { ten: "Lau kính mặt ngoài", ns: 40, hc: 2000, may: 1500 }];
function ycCfg_() {
  const c = qlCfg_();
  return { hm: (Array.isArray(c.hm) && c.hm.length ? c.hm : YC_HM), kv: (Array.isArray(c.kv) ? c.kv : []), cong: +c.cong || 400000, ql: c.ql === undefined ? 5 : +c.ql || 0,
    giaMin: +c.giaMin || 1500000, dgKm: c.dgKm === undefined ? 5000 : +c.dgKm || 0, laiSan: +c.laiSan || 25, c: c };
}
function trangYC_(p) {
  const y = ycCfg_(), c = y.c;
  const t = HtmlService.createTemplateFromFile("yeucau");
  t.cauHinh = JSON.stringify({ cty: String(c.tencty || "Công ty TNHH VIEGREEN"), dt: String(c.lienhe || ""), fb: String(c.fb || ""), dc: String(c.diachi || ""),
    dv: y.hm.map(function (h, i) { return { i: i, ten: String(h.ten || ""), dv: String(h.dv || "m²"), moTa: String(h.moTa || "") }; }).filter(function (h) { return h.ten; }),
    theoDoi: p.ma && String(p.t || "") === kyTen_("yc" + p.ma) ? ycXem_(String(p.ma)) : null,
    kv: y.kv.map(function (k) { return String(k.ten || ""); }).filter(String), nguon: String(p.nguon || "").slice(0, 30), mgBat: !!mgCfg_().pct, mg: mgCongKhai_(p.mg) }).replace(/</g, "\\u003c");
  return ganFavicon_(t.evaluate().setTitle("Báo giá vệ sinh nhanh · VIEGREEN")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL));
}
// Khoảng giá ước tính (chưa VAT) cho 1 hạng mục: g = {i: số thứ tự hạng mục, dt: diện tích/số lượng, kv: số thứ tự khu vực (-1 = khác)}
const GIA_WEB_M2 = 20000;   // giá m² thật (anh Dương chốt 20.000 đ/m²)
const WEB_CONG = 1.1;       // trang khách ?yc hiện cao hơn ~10% (cả đơn giá m² lẫn đơn tối thiểu) để báo giá thật không bị thấy cao
function ycTinh_(y, g) {
  const h = y.hm[+g.i], dt = Math.max(0, +g.dt || 0);
  if (!h || !dt || dt > 1000000) return null;
  if (+h.giaBan > 0) {   // hạng mục giá bán cố định (VD theo giờ): đúng giá, tính tối thiểu mỗi lần, không tính tiền xe (khách xa cử nhân viên gần đó)
    const q = Math.max(dt, +h.minSL || 0), gia0 = Math.round(q * h.giaBan);
    return { thap: gia0, cao: gia0, ten: String(h.ten), dv: String(h.dv || "giờ"), ngay: 1, sl: q, dg: +h.giaBan };
  }
  const cong = Math.max(1, Math.ceil(dt / Math.max(1, +h.ns || 1))), ngay = Math.max(1, Math.ceil(cong / 4));
  if (String(h.dv || "m²") === "m²") {   // trang khách tự xem: đơn giá m² + 10%, áp đơn tối thiểu + 10%
    const dgW = Math.round(GIA_WEB_M2 * WEB_CONG / 100) * 100, minW = Math.round((+y.giaMin || 0) * WEB_CONG / 10000) * 10000;
    const gm = Math.max(Math.round(dt * dgW), minW);
    return { thap: gm, cao: gm, ten: String(h.ten), dv: "m²", ngay: ngay, sl: dt, dg: dgW, toiThieu: gm > Math.round(dt * dgW) ? minW : 0 };
  }
  const k = y.kv[+g.kv], km = k ? (+k.km || 0) : 15;
  const tt = cong * y.cong + dt * (+h.hc || 0) + dt * (+h.may || 0) + km * 2 * y.dgKm * ngay, von = tt * (1 + y.ql / 100);
  const tron = function (v) { return Math.round(v / 50000) * 50000; };
  // Giá tối thiểu 1 đơn chỉ áp khi lập báo giá việc làm 1 lần, không áp cho khoảng ước tính trên web
  const thap = tron(von / (1 - y.laiSan / 100)), cao = tron(von / (1 - Math.min(70, y.laiSan + 12) / 100));
  return { thap: thap, cao: Math.max(cao, thap + 100000), ten: String(h.ten), dv: String(h.dv || "m²"), ngay: ngay };
}
// PUBLIC: trang yêu cầu báo giá ?yc
function ycUocTinh(g) { return JSON.stringify(ycTinh_(ycCfg_(), g || {})); }
// PUBLIC: trang yêu cầu báo giá ?yc (giới hạn 300/ngày, chống gửi trùng)
function ycGui(g) {
  g = g || {};
  if (g.web) return JSON.stringify({ ok: true });   // ô bẫy chống máy gửi rác
  const sdt = String(g.sdt || "").replace(/[^\d+]/g, "");
  if (sdt.replace(/\D/g, "").length < 9 || sdt.length > 13) throw new Error("Số điện thoại chưa đúng");
  const ten = String(g.ten || "").trim().slice(0, 80);
  if (!ten) throw new Error("Vui lòng nhập tên");
  const y = ycCfg_(), uoc = ycTinh_(y, g), h = y.hm[+g.i];
  const mgYC = String(g.mg || "").trim() ? mgKiem_(g.mg, "").ma : "";   // mã sai -> báo khách ngay
  let id = "";
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("YeuCau", HEAD_YC), n = sh.getLastRow(), now = new Date(), tz = Session.getScriptTimeZone(), homNay = Utilities.formatDate(now, tz, "yyyy-MM-dd");
    const cuoi = n < 2 ? [] : sh.getRange(Math.max(2, n - 299), 1, Math.min(300, n - 1), 4).getValues();
    const trongNgay = cuoi.filter(function (r) { return r[1] instanceof Date && Utilities.formatDate(r[1], tz, "yyyy-MM-dd") === homNay; });
    if (trongNgay.length >= 300) throw new Error("Hệ thống đang bận, vui lòng gọi điện trực tiếp");
    if (trongNgay.some(function (r) { return String(r[3]).replace(/\D/g, "") === sdt.replace(/\D/g, "") && now - r[1] < 10 * 60 * 1000; })) return JSON.stringify({ ok: true, uoc: uoc });   // gửi trùng trong 10 phút
    id = "YC-" + Utilities.formatDate(now, tz, "yyMMdd-HHmmss");
    sh.getRange(n + 1, 4).setNumberFormat("@");
    sh.getRange(n + 1, 1, 1, HEAD_YC.length).setValues([[id, now, ten, sdt, g.i === "hang" ? "Mua nước giặt / hoá chất" : String(h ? h.ten : (g.dichVu || "Khác")).slice(0, 80), Math.max(0, +g.dt || 0) || "",
      String(y.kv[+g.kv] ? y.kv[+g.kv].ten : (g.kvKhac || "")).slice(0, 80), String(g.dc || "").slice(0, 200), uoc ? uoc.thap + "-" + uoc.cao : "", nguonNhan_(g.nguon),
      String(g.gc || "").slice(0, 500), "moi", now, /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(g.email || "").trim()) ? String(g.email).trim().slice(0, 120) : "", "", "", mgYC]]);
    skGhi_("yc", "Yêu cầu báo giá web: " + ten + " · " + (g.i === "hang" ? "Mua nước giặt / hoá chất" : String(h ? h.ten : (g.dichVu || "Khác")).slice(0, 60)), ten, "viec:ycMoi", id);
  } finally { lock.releaseLock(); }
  return JSON.stringify({ ok: true, uoc: uoc, theoDoi: id ? ycLinkTheoDoi_(id) : "" });
}
// Đổi mã nguồn trên link (?yc&nguon=...) sang đúng nhãn "Khách biết qua đâu" của báo giá và báo cáo
function nguonNhan_(s) {
  s = String(s || "").trim().slice(0, 30);
  const m = { facebook: "Facebook", fb: "Facebook", fanpage: "Facebook", nhom: "Nhóm Facebook", toroi: "Tờ rơi", gioithieu: "Người quen", zalo: "Zalo", google: "Google Maps", tiktok: "TikTok" };
  return m[s.toLowerCase()] || s;
}
function ycDs_() {
  const sh = sheet_("YeuCau", HEAD_YC), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  const tu = Math.max(2, n - 299);
  return sh.getRange(tu, 1, n - tu + 1, HEAD_YC.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    return { id: String(r[0]), luc: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, "yyyy-MM-dd HH:mm") : String(r[1]), ten: String(r[2]), sdt: String(r[3]), dv: String(r[4]), dt: +r[5] || 0,
      kv: String(r[6]), dc: String(r[7]), uoc: String(r[8]), nguon: nguonNhan_(r[9]), gc: String(r[10]), tt: String(r[11] || "moi"), email: String(r[13] || ""), bgSo: String(r[14] || ""), daMail: r[15] ? "co" : "", mg: String(r[16] || "") };
  }).reverse();
}
function qlYC(k, id, tt) {
  qlKt_(k);
  if (["moi", "goi", "bao", "khong"].indexOf(tt) < 0) throw new Error("Trạng thái không hợp lệ");
  const sh = sheet_("YeuCau", HEAD_YC), i = timDong_(sh, id);
  if (i < 2) throw new Error("Không thấy yêu cầu " + id);
  sh.getRange(i, 12, 1, 2).setValues([[tt, new Date()]]);
  return qlDuLieu(k);
}

// ===== CHIẾN DỊCH CHĂM SÓC KHÁCH: danh sách khách + tin soạn sẵn, thư ký gửi qua Zalo và đánh dấu kết quả =====
const HEAD_CDICH = ["Mã", "Tên chiến dịch", "Ngày tạo", "Nhóm khách", "Mẫu tin", "Danh sách (đừng sửa)", "Trạng thái", "Cập nhật"];
function cdDs_() {
  const sh = sheet_("ChienDich", HEAD_CDICH), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  const tu = Math.max(2, n - 59);
  return sh.getRange(tu, 1, n - tu + 1, HEAD_CDICH.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    return { id: String(r[0]), ten: String(r[1]), ngay: r[2] instanceof Date ? Utilities.formatDate(r[2], tz, "yyyy-MM-dd") : String(r[2]).slice(0, 10), nhom: String(r[3]), tin: String(r[4]),
      ds: json_(r[5]) || [], tt: String(r[6] || "dang") };
  }).reverse();
}
// viec: "tao" {ten, nhom, mau, tin, ds:[{ten, khach, sdt, so}]}, "dong" {id, i, tt: chua|gui|traloi|chot|bo}, "xong" {id}
// Khách đã nhắn KHÔNG: lưu số (9 số cuối) trong CaiDat, không đưa vào chiến dịch sau
function ktDs_() { const sh = sheet_("CaiDat", HEAD_CD), i = timDong_(sh, "khongTin"); const d = i > 0 ? json_(sh.getRange(i, 2).getValue()) : null; return Array.isArray(d) ? d : []; }
function ktLuu_(ds) { const sh = sheet_("CaiDat", HEAD_CD), i = timDong_(sh, "khongTin"), row = ["khongTin", JSON.stringify(ds), new Date()]; if (i > 0) sh.getRange(i, 1, 1, 3).setValues([row]); else sh.appendRow(row); }
function qlChienDich(k, viec, g) {
  qlKt_(k);
  g = g || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("ChienDich", HEAD_CDICH), now = new Date(), tz = Session.getScriptTimeZone();
    const kt = ktDs_().map(function (x) { return x.s9; });
    if (viec === "khongTin") {
      const s9 = String(g.sdt || "").replace(/\D/g, "").slice(-9);
      if (s9.length < 9) throw new Error("Số điện thoại không hợp lệ");
      const ds = ktDs_().filter(function (x) { return x.s9 !== s9; });
      if (!g.bo) ds.push({ s9: s9, sdt: String(g.sdt || "").slice(0, 30), ten: String(g.ten || "").slice(0, 80), luc: Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm") });
      ktLuu_(ds);
      if (!g.bo && g.id) {   // khách đang ở trong chiến dịch: ghi luôn là bỏ qua
        const i = timDong_(sh, g.id), cd = i > 1 ? json_(sh.getRange(i, 6).getValue()) || [] : [], x = cd[+g.i];
        if (x && String(x.sdt || "").replace(/\D/g, "").slice(-9) === s9) { x.tt = "bo"; x.luc = Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm"); sh.getRange(i, 6).setValue(JSON.stringify(cd)); sh.getRange(i, 8).setValue(now); }
      }
    } else if (viec === "tao") {
      const ds = (Array.isArray(g.ds) ? g.ds : []).slice(0, 800).map(function (x) { return { ten: String(x.ten || "").slice(0, 80), khach: String(x.khach || "").slice(0, 120), sdt: String(x.sdt || "").slice(0, 30), so: String(x.so || "").slice(0, 40), tt: "chua", luc: "" }; })
        .filter(function (x) { return x.sdt && kt.indexOf(String(x.sdt).replace(/\D/g, "").slice(-9)) < 0; });
      if (!ds.length) throw new Error("Nhóm này chưa có khách nào có số điện thoại (hoặc tất cả đã báo không nhận tin)");
      sh.appendRow(["CD-" + Utilities.formatDate(now, tz, "yyMMdd-HHmmss"), String(g.ten || "Chiến dịch").slice(0, 100), now, String(g.nhom || "").slice(0, 30) + (g.mau ? "|" + String(g.mau).slice(0, 20) : ""), String(g.tin || "").slice(0, 1500), JSON.stringify(ds), "dang", now]);
    } else {
      const i = timDong_(sh, g.id);
      if (i < 2) throw new Error("Không thấy chiến dịch " + g.id);
      if (viec === "dong") {
        if (["chua", "gui", "traloi", "chot", "bo"].indexOf(g.tt) < 0) throw new Error("Trạng thái không hợp lệ");
        const ds = json_(sh.getRange(i, 6).getValue()) || [], x = ds[+g.i];
        if (!x) throw new Error("Không thấy khách trong danh sách");
        x.tt = g.tt; x.luc = Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm");
        sh.getRange(i, 6).setValue(JSON.stringify(ds));
      } else if (viec === "xong") sh.getRange(i, 7).setValue("xong");
      else throw new Error("Thao tác không hợp lệ");
      sh.getRange(i, 8).setValue(now);
    }
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}


// ===== YÊU CẦU WEB <-> BÁO GIÁ: khi bấm "Link khách" cho 1 báo giá, khớp SĐT với khách đã gửi yêu cầu =====
// -> trang theo dõi của khách hiện báo giá + nút Đồng ý; nếu khách để lại email thì tự gửi mail (1 lần).
function ycLinkTheoDoi_(id) { return goc_() + "yc&ma=" + encodeURIComponent(id) + "&t=" + kyTen_("yc" + id); }
function soTien_(v) { return String(Math.round(+v || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " đ"; }
function ycTimBaoGia_(s9) {   // báo giá mới nhất của SĐT này đã có link khách
  const sb = sheet_("BaoGia", HEAD_BG), nb = sb.getLastRow();
  if (nb < 2 || s9.length < 9) return null;
  const v = sb.getRange(2, 1, nb - 1, 24).getValues();
  for (let a = v.length - 1; a >= 0; a--) {
    const f = (json_(v[a][13]) || {}).f || {};
    if (v[a][0] && v[a][23] && String(f.sdtkh || "").replace(/\D/g, "").slice(-9) === s9) return v[a];
  }
  return null;
}
function ycXem_(id) {
  const sh = sheet_("YeuCau", HEAD_YC), i = timDong_(sh, id);
  if (i < 2) return { loi: "Không tìm thấy yêu cầu" };
  const r = sh.getRange(i, 1, 1, HEAD_YC.length).getValues()[0], tz = Session.getScriptTimeZone();
  let b = null;
  if (r[14]) { const sb = sheet_("BaoGia", HEAD_BG), j = timDong_(sb, String(r[14])); if (j > 1) { const x = sb.getRange(j, 1, 1, 24).getValues()[0]; if (x[23]) b = x; } }
  if (!b) b = ycTimBaoGia_(String(r[3]).replace(/\D/g, "").slice(-9));
  return { id: String(r[0]), ten: String(r[2]), dv: String(r[4]), dt: +r[5] || 0, kv: String(r[6]), uoc: String(r[8]), tt: String(r[11] || "moi"),
    luc: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, "dd/MM/yyyy HH:mm") : "",
    bg: b ? { so: String(b[0]), tong: +b[8] || 0, tt: ttMa_(b[14]), dong: String(b[22] || ""), thu: +b[16] || 0, mg: !/^HD/.test(String(b[0])) && ttMa_(b[14]) === "xong" && mgCfg_().pct ? mgThe_(String(b[0])) : null, lk: goc_() + "xem=" + encodeURIComponent(String(b[0])) + "&k=" + kyTen_(String(b[0])) } : null };
}
function ycGanBaoGia_(so) {
  const sb = sheet_("BaoGia", HEAD_BG), i = timDong_(sb, so);
  if (i < 2) return;
  const r = sb.getRange(i, 1, 1, 24).getValues()[0], f = (json_(r[13]) || {}).f || {}, s9 = String(f.sdtkh || "").replace(/\D/g, "").slice(-9);
  if (s9.length < 9) return;
  const sh = sheet_("YeuCau", HEAD_YC), n = sh.getLastRow();
  if (n < 2) return;
  const v = sh.getRange(2, 1, n - 1, HEAD_YC.length).getValues();
  let j = -1;
  for (let a = v.length - 1; a >= 0; a--) if (String(v[a][3]).replace(/\D/g, "").slice(-9) === s9 && String(v[a][11]) !== "khong") { j = a; break; }
  if (j < 0) return;
  const dong = j + 2;
  sh.getRange(dong, 12, 1, 4).setValues([[String(v[j][11]) === "moi" || String(v[j][11]) === "goi" ? "bao" : String(v[j][11]), new Date(), String(v[j][13] || ""), so]]);
  const email = String(v[j][13] || "").trim();
  if (!email || v[j][15] || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
  const c = qlCfg_(), cty = String(c.tencty || "VIEGREEN"), link = goc_() + "xem=" + encodeURIComponent(so) + "&k=" + kyTen_(so);
  const e = function (s) { return String(s || "").replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); };
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#10201d;max-width:560px">'
    + "<p>Chào " + e(v[j][2]) + ",</p><p>" + e(cty) + " gửi anh/chị <b>báo giá " + e(so) + "</b> cho " + e(v[j][4]) + (r[8] ? ": tổng <b>" + soTien_(r[8]) + "</b>" : "") + ".</p>"
    + '<p><a href="' + link + '" style="display:inline-block;background:#0e7a6b;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Xem báo giá và bấm Đồng ý</a></p>'
    + "<p>Anh/chị cần điều chỉnh gì cứ trả lời email này hoặc gọi " + e(c.lienhe || "") + ".</p><p>Trân trọng,<br>" + e(cty) + "</p></div>";
  MailApp.sendEmail({ to: email, subject: cty + " gửi báo giá " + so, htmlBody: html, name: cty, replyTo: String(c.email || "") || undefined });
  sh.getRange(dong, 16).setValue(new Date());
}
// Chạy tay 1 lần trong trình chỉnh sửa để cấp quyền gửi email (gửi 1 mail thử về chính tài khoản này)
function capQuyenEmail_() {
  const toi = Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(toi, "VIEGREEN – đã bật gửi báo giá qua email", "Từ giờ khách gửi yêu cầu trên trang báo giá nhanh có để lại email sẽ tự nhận báo giá khi anh bấm \"Link khách\" trong công cụ báo giá.");
  Logger.log("Đã cấp quyền email. Còn gửi được hôm nay: " + MailApp.getRemainingDailyQuota());
}


// ===== MÃ GIẢM GIÁ SAU MỖI CÔNG TRÌNH XONG: khách tự dùng lần sau hoặc tặng người quen; mỗi mã dùng 1 lần =====
// Mã = "VG" + 6 ký tự từ chữ ký báo giá (không đoán được). Mức giảm ở Cài đặt (mgPct %, tối đa mgMax đ; mgPct = 0 là tắt).
const HEAD_MG = ["Mã", "Từ báo giá", "Chủ mã", "SĐT chủ mã", "Dùng ở báo giá", "Khách dùng", "SĐT khách dùng", "Loại", "Dùng lúc"];
function mgCfg_() { const c = qlCfg_(); return { pct: c.mgPct === undefined ? 5 : Math.min(50, Math.max(0, +c.mgPct || 0)), max: c.mgMax === undefined ? 300000 : Math.max(0, +c.mgMax || 0) }; }
function maGiamCua_(so) { return "VG" + kyTen_("mg" + so).slice(0, 6).toUpperCase(); }
function mgChu_(ma) {   // mã -> nguồn: công trình đã xong (VG…) hoặc phiếu in (VP…)
  ma = String(ma || "").trim().toUpperCase().replace(/\s+/g, "");
  if (/^VP[0-9A-F]{6}$/.test(ma)) {
    const sp = sheet_("PhieuGiam", HEAD_PG), ip = timDong_(sp, ma);
    if (ip < 2) return null;
    const r = sp.getRange(ip, 1, 1, HEAD_PG.length).getValues()[0], han = String(r[5] || "");
    if (String(r[8]) === "huy") return { loi: "Phiếu giảm giá này đã bị huỷ" };
    if (han && han < Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd")) return { loi: "Phiếu giảm giá đã hết hạn ngày " + han.split("-").reverse().join("/") };
    return { ma: ma, phieu: true, dot: String(r[1]), so: "", khach: "Phiếu in " + r[1] + (r[6] ? " · " + r[6] : ""), sdt: "", pct: Math.min(50, Math.max(0, +r[3] || 0)), max: Math.max(0, +r[4] || 0) };
  }
  if (!/^VG[0-9A-F]{6}$/.test(ma)) return null;
  const sb = sheet_("BaoGia", HEAD_BG), n = sb.getLastRow();
  if (n < 2) return null;
  const v = sb.getRange(2, 1, n - 1, 15).getValues();
  for (let a = v.length - 1; a >= 0; a--) if (v[a][0] && !/^HD/.test(String(v[a][0])) && ttMa_(v[a][14]) === "xong" && maGiamCua_(String(v[a][0])) === ma) {
    const f = (json_(v[a][13]) || {}).f || {};
    return { ma: ma, so: String(v[a][0]), khach: String(v[a][2]), sdt: String(f.sdtkh || "") };
  }
  return null;
}
function mgDs_() {
  const sh = sheet_("MaGiam", HEAD_MG), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, HEAD_MG.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    return { ma: String(r[0]), tu: String(r[1]), chu: String(r[2]), so: String(r[4]), khach: String(r[5]), loai: String(r[7]), luc: r[8] instanceof Date ? Utilities.formatDate(r[8], tz, "dd/MM/yyyy") : String(r[8]) };
  });
}
// Kiểm tra mã cho báo giá `so` (để trống = khách mới trên web). Trả {ma, pct, max, chu} hoặc báo lỗi dễ hiểu.
function mgKiem_(ma, so) {
  const c = mgCfg_(), chu = mgChu_(ma);
  if (!chu) throw new Error("Mã giảm giá không đúng");
  if (chu.loi) throw new Error(chu.loi);
  if (!chu.phieu && !c.pct) throw new Error("Chương trình mã giảm giá đang tạm dừng");
  if (so && chu.so === String(so)) throw new Error("Mã này là quà của chính báo giá " + so + ", dùng cho lần làm sau");
  const dd = mgDs_().filter(function (x) { return x.ma === chu.ma && x.so !== String(so || ""); });
  if (dd.length) throw new Error("Mã đã được dùng cho báo giá " + dd[0].so + (dd[0].luc ? " lúc " + dd[0].luc : "") + " – không dùng lại được");
  return { ma: chu.ma, pct: chu.phieu ? chu.pct : c.pct, max: chu.phieu ? chu.max : c.max, chu: chu };
}
function mgCongKhai_(ma) { if (!ma) return null; try { const k = mgKiem_(ma, ""); return { ma: k.ma, pct: k.pct, max: k.max }; } catch (x) { return null; } }
function mgThe_(so) {   // mã tặng khách của 1 công trình đã xong (cho trang khảo sát / theo dõi)
  const c = mgCfg_(), ma = maGiamCua_(so);
  return { ma: ma, pct: c.pct, max: c.max, link: goc_() + "yc&nguon=gioithieu&mg=" + ma, dung: mgDs_().some(function (x) { return x.ma === ma; }) };
}
// Lưu báo giá -> ghi / gỡ lượt dùng mã theo ô "Mã giảm giá" của báo giá đó
function mgGhi_(so, khach, f) {
  const sh = sheet_("MaGiam", HEAD_MG), ma = String((f && f.mg) || "").trim().toUpperCase();
  let co = false;
  const n = sh.getLastRow();
  if (n >= 2) {
    const v = sh.getRange(2, 1, n - 1, 5).getValues();
    for (let a = v.length - 1; a >= 0; a--) if (String(v[a][4]) === String(so)) { if (String(v[a][0]) === ma && !co) co = true; else sh.deleteRow(a + 2); }
  }
  if (!ma || co) return;
  let k; try { k = mgKiem_(ma, so); } catch (x) { return; }
  const s9 = function (s) { return String(s || "").replace(/\D/g, "").slice(-9); }, sdt = String((f && f.sdtkh) || "");
  const tu = !k.chu.phieu && ((s9(sdt).length === 9 && s9(sdt) === s9(k.chu.sdt)) || chuan_(khach) === chuan_(k.chu.khach));
  const dong = sh.getLastRow() + 1;
  sh.getRange(dong, 1, 1, HEAD_MG.length).setNumberFormat("@");
  sh.getRange(dong, 1, 1, HEAD_MG.length).setValues([[k.ma, k.chu.so || "Phiếu " + k.chu.dot, k.chu.khach, k.chu.sdt, String(so), String(khach || ""), sdt, k.chu.phieu ? "Phiếu in" : tu ? "Tự dùng" : "Giới thiệu", Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm")]]);
}

// ===== TIỀN VỀ (SePay): báo ngay cho chủ + cảm ơn khách (nếu khách để lại email trên trang báo giá nhanh) =====
function ycEmailSdt_(sdt) {
  const s9 = String(sdt || "").replace(/\D/g, "").slice(-9);
  if (s9.length < 9) return "";
  const sh = sheet_("YeuCau", HEAD_YC), n = sh.getLastRow();
  if (n < 2) return "";
  const v = sh.getRange(2, 1, n - 1, 14).getValues();
  for (let a = v.length - 1; a >= 0; a--) if (String(v[a][3]).replace(/\D/g, "").slice(-9) === s9 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v[a][13]).trim())) return String(v[a][13]).trim();
  return "";
}
function baoTienVe_(so, tien) {
  const sb = sheet_("BaoGia", HEAD_BG), i = timDong_(sb, so);
  if (i < 2) return;
  const r = sb.getRange(i, 1, 1, 17).getValues()[0], f = (json_(r[13]) || {}).f || {}, c = qlCfg_(), cty = String(c.tencty || "VIEGREEN");
  const tong = +r[8] || 0, da = +r[16] || 0, con = Math.max(0, tong - da);
  const e = function (s) { return String(s || "").replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); };
  const toi = Session.getEffectiveUser().getEmail();
  if (toi) MailApp.sendEmail({ to: toi, subject: "Tiền về " + soTien_(tien) + " · " + so + " · " + r[2],
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px">Khách <b>' + e(r[2]) + "</b> vừa chuyển <b>" + soTien_(tien) + "</b> cho báo giá <b>" + e(so) + "</b>.<br>Đã thu " + soTien_(da) + " / " + soTien_(tong)
      + (con ? ' · <b style="color:#c0352b">còn ' + soTien_(con) + "</b>" : ' · <b style="color:#0e7a6b">đã thu đủ</b>') + "<br>" + (f.sdtkh ? "SĐT khách: " + e(f.sdtkh) : "") + "</div>" });
  const mail = ycEmailSdt_(f.sdtkh);
  if (mail) MailApp.sendEmail({ to: mail, subject: cty + " đã nhận thanh toán " + soTien_(tien) + " · " + so, name: cty, replyTo: String(c.email || "") || undefined,
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;color:#10201d;max-width:560px"><p>Chào ' + e(f.lh || r[2]) + ",</p><p>" + e(cty) + " đã nhận <b>" + soTien_(tien) + "</b> cho báo giá <b>" + e(so) + "</b>"
      + (con ? ". Số còn lại: <b>" + soTien_(con) + "</b>." : ". Anh/chị đã thanh toán đủ.") + "</p><p>Cảm ơn anh/chị đã tin tưởng " + e(cty) + "!</p></div>" });
}


// ===== PHIẾU GIẢM GIÁ IN GIẤY: tạo theo đợt (người mang đi công trình phát cho khách), mã VP + 6 ký tự, mỗi phiếu dùng 1 lần =====
const HEAD_PG = ["Mã", "Đợt", "Tạo lúc", "Giảm %", "Tối đa (đ)", "Hạn dùng", "Người mang", "Ghi chú", "Trạng thái"];
function pgDs_() {
  const sh = sheet_("PhieuGiam", HEAD_PG), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, HEAD_PG.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    return { ma: String(r[0]), dot: String(r[1]), luc: String(r[2]), pct: +r[3] || 0, max: +r[4] || 0, han: String(r[5] || ""), nguoi: String(r[6] || ""), gc: String(r[7] || ""), tt: String(r[8] || "") };
  });
}
// viec: "tao" {so (1-200), pct, max, han yyyy-MM-dd, nguoi, gc} | "huy" {dot} (huỷ các phiếu CHƯA dùng của đợt) | "huyMa" {ma}
function qlPhieu(k, viec, g) {
  qlKt_(k);
  g = g || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("PhieuGiam", HEAD_PG), tz = Session.getScriptTimeZone(), now = new Date();
    if (viec === "tao") {
      const so = Math.round(+g.so || 0), pct = +g.pct, max = Math.max(0, Math.round(+g.max || 0)), han = String(g.han || "");
      if (!(so >= 1 && so <= 200)) throw new Error("Số phiếu từ 1 đến 200");
      if (!(pct > 0 && pct <= 50)) throw new Error("Mức giảm từ 1% đến 50%");
      if (han && !/^\d{4}-\d{2}-\d{2}$/.test(han)) throw new Error("Hạn dùng không đúng");
      const co = {}; pgDs_().forEach(function (x) { co[x.ma] = 1; co["dot:" + x.dot] = 1; });
      const dot = "P" + Utilities.formatDate(now, tz, "yyMMdd-HHmmss"), luc = Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm"), dong = [];
      if (co["dot:" + dot]) throw new Error("Vừa tạo một đợt phiếu, đợi vài giây rồi tạo tiếp");
      while (dong.length < so) {
        const ma = "VP" + Utilities.getUuid().replace(/-/g, "").slice(0, 6).toUpperCase();
        if (co[ma]) continue; co[ma] = 1;
        dong.push([ma, dot, luc, pct, max, han, String(g.nguoi || "").slice(0, 80), String(g.gc || "").slice(0, 200), ""]);
      }
      const d0 = sh.getLastRow() + 1;
      sh.getRange(d0, 1, so, HEAD_PG.length).setNumberFormat("@");
      sh.getRange(d0, 1, so, HEAD_PG.length).setValues(dong);
    } else if (viec === "huy" || viec === "huyMa") {
      const dung = {}; mgDs_().forEach(function (x) { dung[x.ma] = 1; });
      const n = sh.getLastRow();
      if (n >= 2) {
        const v = sh.getRange(2, 1, n - 1, 2).getValues();
        v.forEach(function (r, i) { if (!dung[String(r[0])] && (viec === "huy" ? String(r[1]) === String(g.dot) : String(r[0]) === String(g.ma))) sh.getRange(i + 2, 9).setValue("huy"); });
      }
    } else throw new Error("Việc lạ");
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}


// ===== NGƯỜI ĐI CÔNG TRÌNH (tách riêng với nhân viên thị trường): sheet NguoiCongTrinh, nhật ký tại công trình: sheet NhatKyCT =====
// Quản lý xếp tên vào lịch (tổ trưởng + người đi cùng); người đó mở app nhân viên -> "Đi công trình" -> chọn tên -> thấy công trình của mình.
const HEAD_CT = ["Mã", "Tên", "SĐT", "Vai trò", "Mã PIN", "Trạng thái", "Ghi chú", "Cập nhật"];
const HEAD_NK = ["Thời gian", "Số báo giá", "Mã người", "Tên", "Việc", "Nội dung", "Vĩ độ", "Kinh độ", "Số tiền"];
function ctDs_() {
  const sh = sheet_("NguoiCongTrinh", HEAD_CT), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_CT.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    return { ma: String(r[0]), ten: String(r[1]), sdt: String(r[2]), vt: String(r[3] || "Thợ"), pin: String(r[4] || ""), tt: String(r[5]) === "Nghỉ" ? "nghi" : "lam", gc: String(r[6] || "") };
  });
}
function nkDs_(so) {
  const sh = sheet_("NhatKyCT", HEAD_NK), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  if (n < 2) return [];
  const tu = Math.max(2, n - 1999);
  return sh.getRange(tu, 1, n - tu + 1, HEAD_NK.length).getValues().filter(function (r) { return r[1] && (!so || String(r[1]) === String(so)); }).map(function (r) {
    return { luc: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, "yyyy-MM-dd HH:mm") : String(r[0]), so: String(r[1]), ma: String(r[2]), ten: String(r[3]), viec: String(r[4]), nd: String(r[5] || ""), lat: +r[6] || 0, lng: +r[7] || 0, tien: +r[8] || 0 };
  }).slice(so ? -200 : -400);
}
function nkGhi_(so, nguoi, viec, nd, lat, lng, tien) {
  skGhi_("ct", nguoi.ten + ": " + viec + " · " + so + (+tien ? " · " + (+tien).toLocaleString("vi-VN") + " đ" : "") + (nd && String(nd).indexOf("data:") !== 0 ? " · " + String(nd).slice(0, 60) : ""), nguoi.ten, "lich", so);
  sheet_("NhatKyCT", HEAD_NK).appendRow([new Date(), String(so), nguoi.ma, nguoi.ten, viec, String(nd || "").slice(0, 300), isFinite(+lat) && +lat ? +(+lat).toFixed(6) : "", isFinite(+lng) && +lng ? +(+lng).toFixed(6) : "", +tien || ""]);
}
function ctKt_(k, ma, pin) {
  if (String(k) !== nvKhoa_()) throw new Error("Link không đúng, xin link mới từ quản lý");
  const x = ctDs_().filter(function (y) { return y.ma === String(ma) && y.tt !== "nghi"; })[0];
  if (!x) throw new Error("Không thấy tên, chọn lại tên");
  return ktPin_("ct", x, pin);
}
// Công trình (báo giá đã chốt có lịch) mà người này được xếp: là tổ trưởng hoặc có tên trong "người đi cùng"
function ctCuaNguoi_(ten) {
  const sb = sheet_("BaoGia", HEAD_BG), nb = sb.getLastRow(), tz = Session.getScriptTimeZone(), now = new Date();
  const tu = Utilities.formatDate(new Date(now.getTime() - 20 * 864e5), tz, "yyyy-MM-dd"), den = Utilities.formatDate(new Date(now.getTime() + 30 * 864e5), tz, "yyyy-MM-dd"), k = chuan_(ten);
  if (nb < 2 || !k) return [];
  const nk = nkDs_(""), may = mmDs_(), vc = viecCfg_(), ckAll = ckTatCa_();
  return sb.getRange(2, 1, nb - 1, HEAD_BG.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    const lich = json_(r[19]) || {}, tt = ttMa_(r[14]);
    if (!lich.ngay || lich.ngay < tu || lich.ngay > den || (tt !== "chot" && tt !== "xong")) return null;
    const ng = Array.isArray(lich.nguoi) ? lich.nguoi.map(String) : [];
    if (chuan_(lich.tTruong) !== k && !ng.some(function (x) { return chuan_(x) === k; })) return null;
    const st = json_(r[13]) || {}, f = st.f || {}, anh = json_(r[21]) || [], so = String(r[0]), nks = nk.filter(function (x) { return x.so === so; });
    return { so: so, khach: String(r[2]), dc: String(r[3]), sdt: String(f.sdtkh || ""), lh: String(f.lh || ""), ngay: String(lich.ngay), gio: String(lich.gio || ""), to: String(lich.tTruong || ""), sdtTo: String(lich.tSdt || ""),
      nguoi: ng, gc: String(lich.doi || ""), hm: (st.lines || []).map(function (l) { return String(l.ten || "") + (l.dt ? " · " + l.dt : ""); }).filter(String).slice(0, 8),
      gia: +r[4] || 0, tong: +r[8] || 0, thu: +r[16] || 0, tt: tt, xn: String(r[22] || ""), mg: String(f.mg || ""), anhT: anh.filter(function (a) { return a.loai === "truoc"; }).length, anhS: anh.filter(function (a) { return a.loai === "sau"; }).length,
      may: may.filter(function (m) { return (m.lich || []).some(function (l) { return l.so === so; }); }).map(function (m) { return m.ten; }),
      ck: viecBG_(st, vc), ckDa: ckAll[so] || {},
      nk: nks.map(function (x) { return { luc: x.luc, ten: x.ten, viec: x.viec, nd: x.nd }; }) };
  }).filter(Boolean).sort(function (a, b) { return (a.ngay + a.gio).localeCompare(b.ngay + b.gio); });
}
function ctCuaToi(k, ma, pin) {
  const x = ctKt_(k, ma, pin), tz = Session.getScriptTimeZone();
  return JSON.stringify({ toi: { ma: x.ma, ten: x.ten, vt: x.vt }, homNay: Utilities.formatDate(new Date(), tz, "yyyy-MM-dd"), viec: ctCuaNguoi_(x.ten) });
}
// Giảm theo mã cho 1 báo giá đã có: trả {m, giam, giaCK, vatTien, tong, loi, giamCu} hoặc báo lỗi
function ctTinhMa_(r, ma, so) {
  const st = json_(r[13]) || {}, f = st.f || {};
  if (f.mg) throw new Error("Công trình này đã dùng mã " + f.mg + ", mỗi công trình dùng 1 mã");
  const m = mgKiem_(ma, so), gia = +r[4] || 0, vat = +r[7] || 0, von = +r[9] || 0, giamCu = Math.max(0, gia - (+r[6] || gia));
  const giam = Math.min(Math.round(gia * m.pct / 100), m.max || Infinity);
  if (giam <= giamCu) throw new Error("Báo giá đã giảm " + soTien_(giamCu) + ", nhiều hơn mã này (" + soTien_(giam) + ")");
  const giaCK = gia - giam, vatTien = Math.round(giaCK * vat / 100);
  return { m: m, giam: giam, giaCK: giaCK, vatTien: vatTien, tong: giaCK + vatTien, loi: giaCK - von, giamCu: giamCu, tongCu: +r[8] || 0, st: st, f: f };
}
// viec: tick {id, on} | checkin {lat,lng,acc} | anh {loai: truoc|sau, anh: dataURL} | kiemMa {ma} | ma {ma} | thu {tien, cach: tm|ck} | xong {}
function ctViec(k, ma, pin, so, viec, g) {
  const x = ctKt_(k, ma, pin);
  g = g || {};
  if (!ctCuaNguoi_(x.ten).some(function (v) { return v.so === String(so); })) throw new Error("Công trình này không có tên bạn, nhờ quản lý xếp lại");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("BaoGia", HEAD_BG), i = timDong_(sh, so);
    if (i < 2) throw new Error("Không thấy công trình " + so);
    const r = sh.getRange(i, 1, 1, HEAD_BG.length).getValues()[0];
    if (viec === "checkin") nkGhi_(so, x, "Check-in", g.acc ? "sai số " + Math.round(+g.acc) + " m" : "", g.lat, g.lng);
    else if (viec === "anh") {
      const mm = String(g.anh || "").match(/^data:image\/(jpeg|png);base64,(.+)$/);
      if (!mm || mm[2].length > 4000000) throw new Error("Ảnh không hợp lệ");
      const loai = g.loai === "sau" ? "sau" : "truoc";
      const f = thuMuc_("VIEGREEN - Ảnh nghiệm thu").createFile(Utilities.newBlob(Utilities.base64Decode(mm[2]), "image/" + mm[1], so + "-" + loai + "-" + Date.now() + (mm[1] === "png" ? ".png" : ".jpg")));
      const ds = json_(r[21]) || [];
      ds.push({ id: f.getId(), loai: loai, luc: Date.now(), nguoi: x.ten });
      sh.getRange(i, 22).setValue(JSON.stringify(ds));
      nkGhi_(so, x, loai === "sau" ? "Ảnh sau" : "Ảnh trước", "", g.lat, g.lng);
    }
    else if (viec === "kiemMa") { const t = ctTinhMa_(r, g.ma, so); return JSON.stringify({ ok: true, ma: t.m.ma, pct: t.m.pct, max: t.m.max, giam: t.giam, tongCu: t.tongCu, tong: t.tong, phieu: !!t.m.chu.phieu }); }
    else if (viec === "ma") {
      const t = ctTinhMa_(r, g.ma, so);
      t.f.mg = t.m.ma; t.f.ck = String(t.m.pct); t.st.f = t.f;
      sh.getRange(i, 6, 1, 6).setValues([[t.m.pct, t.giaCK, r[7], t.tong, r[9], t.loi]]);
      sh.getRange(i, 14).setValue(JSON.stringify(t.st));
      mgGhi_(so, String(r[2]), t.f);
      nkGhi_(so, x, "Dùng mã giảm giá", t.m.ma + ": giảm " + soTien_(t.giam) + " · tổng " + soTien_(t.tongCu) + " → " + soTien_(t.tong), g.lat, g.lng, -(t.tongCu - t.tong));
    }
    else if (viec === "thu") {
      const tien = Math.round(+g.tien || 0);
      if (!(tien > 0)) throw new Error("Nhập số tiền khách trả");
      const da = Math.max(0, (+r[16] || 0) + tien);
      sh.getRange(i, 18).setNumberFormat("@");
      sh.getRange(i, 17, 1, 2).setValues([[da, Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm")]]);
      nkGhi_(so, x, "Thu tiền", (g.cach === "ck" ? "Chuyển khoản " : "Tiền mặt ") + soTien_(tien), g.lat, g.lng, tien);
    }
    else if (viec === "tick") {
      const id = String(g.id || "").slice(0, 120); if (!id) throw new Error("Thiếu việc");
      return JSON.stringify({ ok: true, ckDa: ckGhi_(String(so), id, !!g.on, x.ten) });
    }
    else if (viec === "xong") {
      if (ttMa_(r[14]) !== "chot" && ttMa_(r[14]) !== "xong") throw new Error("Công trình chưa ở trạng thái khách chốt");
      const conViec = viecCon_(viecBG_(json_(r[13]) || {}, viecCfg_()), ckTatCa_()[String(so)]);
      if (conViec) throw new Error("Còn " + conViec + " việc chuẩn chưa tick. Làm đủ rồi mới báo làm xong.");
      sh.getRange(i, 15).setValue(TT.xong);
      nkGhi_(so, x, "Báo làm xong", String(g.gc || "").slice(0, 200), g.lat, g.lng);
    }
    else throw new Error("Việc không hợp lệ");
  } finally { lock.releaseLock(); }
  return ctCuaToi(k, ma, pin);
}
// Quản lý thêm / sửa người đi công trình
function qlCT(k, viec, g) {
  qlKt_(k);
  g = g || {};
  if (viec !== "luu") throw new Error("Thao tác không hợp lệ");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_("NguoiCongTrinh", HEAD_CT), ten = String(g.ten || "").trim().slice(0, 80);
    if (!ten) throw new Error("Nhập tên");
    if (g.pin !== "__giu__" && String(g.pin || "") && !/^\d{4,6}$/.test(String(g.pin))) throw new Error("Mã PIN là 4–6 chữ số");
    let i = g.ma ? timDong_(sh, g.ma) : -1;
    if (i < 2) {
      if (g.tt !== "nghi" && !/^\d{4,6}$/.test(String(g.pin || ""))) throw new Error("Nhập mã PIN 4–6 số (bắt buộc)");
      if (ctDs_().some(function (y) { return chuan_(y.ten) === chuan_(ten); })) throw new Error("Đã có người tên " + ten + ", đặt tên khác (VD thêm tên tổ)");
      const n = sh.getLastRow(), so = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return +String(r[0]).replace(/\D/g, "") || 0; });
      i = n + 1;
      sh.getRange(i, 1).setValue("CT" + String(Math.max.apply(null, [0].concat(so)) + 1).padStart(2, "0"));
    }
    const pinCu = String(sh.getRange(i, 5).getValue() || ""), pin = g.pin === "__giu__" ? pinCu : String(g.pin || "").replace(/\D/g, "").slice(0, 6);
    if (g.tt !== "nghi" && !/^\d{4,6}$/.test(pin)) throw new Error("Nhập mã PIN 4–6 số (bắt buộc)");
    sh.getRange(i, 3).setNumberFormat("@"); sh.getRange(i, 5).setNumberFormat("@");
    sh.getRange(i, 2, 1, 7).setValues([[ten, String(g.sdt || "").slice(0, 30), g.vt === "Tổ trưởng" ? "Tổ trưởng" : "Thợ", pin, g.tt === "nghi" ? "Nghỉ" : "Đang làm", String(g.gc || "").slice(0, 300), new Date()]]);
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}


// ===== MẪU BÁO GIÁ theo loại công trình (sheet MauBaoGia): lưu từ báo giá có sẵn hoặc chọn hạng mục; mở công cụ báo giá điền sẵn =====
const HEAD_MBG = ["Mã", "Tên mẫu", "Loại công trình", "Dữ liệu (đừng sửa)", "Cập nhật"];
function mauDs_() {
  const sh = sheet_("MauBaoGia", HEAD_MBG), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_MBG.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    const o = json_(r[3]) || {};
    return { ma: String(r[0]), ten: String(r[1]), loai: String(r[2] || ""), lines: Array.isArray(o.lines) ? o.lines : [], f: o.f || {}, vat: +o.vat || 0, ns: o.ns || null };
  });
}
const MAU_F = ["kieu", "buoi", "thang", "cachTinh", "lai", "pp", "tho", "ngu", "kv", "km"];
// viec: "tuBG" {so, ten, loai} | "tao" {ten, loai, lines:[{ten, dt}]} | "xoa" {ma}
function qlMau(k, viec, g) {
  qlKt_(k);
  g = g || {};
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_("MauBaoGia", HEAD_MBG);
    if (viec === "xoa") { const i = timDong_(sh, g.ma); if (i > 1) sh.deleteRow(i); }
    else if (viec === "tuBG" || viec === "tao") {
      const ten = String(g.ten || "").trim().slice(0, 80);
      if (!ten) throw new Error("Đặt tên mẫu");
      let o;
      if (viec === "tuBG") {
        const sb = sheet_("BaoGia", HEAD_BG), i = timDong_(sb, g.so);
        if (i < 2) throw new Error("Không thấy báo giá " + g.so);
        const st = json_(sb.getRange(i, 14).getValue()) || {}, f = st.f || {}, ff = {};
        MAU_F.forEach(function (x) { if (f[x] !== undefined && f[x] !== "") ff[x] = String(f[x]); });
        o = { lines: (st.lines || []).map(function (l) { return { ten: String(l.ten || ""), dt: l.dt }; }).filter(function (l) { return l.ten; }), f: ff, vat: +st.vat || 0, ns: st.ns || null };
      } else {
        o = { lines: (Array.isArray(g.lines) ? g.lines : []).map(function (l) { return { ten: String(l.ten || "").slice(0, 100), dt: Math.max(0, +l.dt || 0) || "" }; }).filter(function (l) { return l.ten; }).slice(0, 30), f: {}, vat: 0, ns: null };
      }
      if (!o.lines.length) throw new Error("Mẫu chưa có hạng mục nào");
      const n = sh.getLastRow(), so = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return +String(r[0]).replace(/\D/g, "") || 0; });
      sh.appendRow(["M" + String(Math.max.apply(null, [0].concat(so)) + 1).padStart(2, "0"), ten, String(g.loai || "").slice(0, 60), JSON.stringify(o), new Date()]);
    } else throw new Error("Việc lạ");
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}
// Công cụ báo giá: &mau=M01&dts=500,120&kh=&sdt=&dc=&lh= -> điền hạng mục của mẫu (diện tích sửa được) + thông tin khách
function mauDienSan_(p) {
  const m = mauDs_().filter(function (x) { return x.ma === String(p.mau); })[0];
  if (!m) return "";
  const dts = String(p.dts || "").split(",");
  const lines = m.lines.map(function (l, i) { const v = dts[i] !== undefined && dts[i] !== "" ? +dts[i] : l.dt; return { hm: 0, ten: l.ten, dt: isFinite(v) ? v : l.dt }; });
  const f = {}; Object.keys(m.f || {}).forEach(function (x) { f[x] = m.f[x]; });
  const kh = { khach: String(p.kh || "").slice(0, 120), sdtkh: String(p.sdt || "").slice(0, 30), dc: String(p.dc || "").slice(0, 200), lh: String(p.lh || "").slice(0, 80) };
  const O = JSON.stringify({ f: f, lines: lines, vat: m.vat, ns: m.ns, kh: kh }).replace(/</g, "\\u003c").replace(/\//g, "\\u002f");
  return '<script>(function(){var O=' + O + ',n=0,t=setInterval(function(){n++;var e=document.getElementById("khach");if((e&&typeof dienLai==="function")||n>50){clearInterval(t);if(!e||typeof dienLai!=="function")return;try{dienLai(O.f,O.lines,O.vat,O.ns);}catch(z){}Object.keys(O.kh).forEach(function(id){var x=document.getElementById(id);if(x&&O.kh[id]){x.value=O.kh[id];x.dispatchEvent(new Event("input",{bubbles:true}));}});try{e.scrollIntoView();}catch(z){}}},400);})();</script>';
}

// ===== HỢP ĐỒNG VỆ SINH ĐỊNH KỲ (sheet HopDong): mỗi buổi = 1 dòng BaoGia số "HDxx-yyMMdd" (đã chốt, có lịch) =====
// -> lịch làm, app Đi công trình, ảnh, thu tiền, công nợ, báo cáo dùng chung. Giá tháng chia đều các buổi trong tháng.
const HEAD_HD = ["Mã", "Khách", "SĐT", "Người liên hệ", "Địa chỉ", "Công việc", "Giá mỗi tháng", "Chi phí mỗi tháng", "VAT %", "Chu kỳ (đừng sửa)", "Từ ngày", "Đến ngày", "Tổ trưởng", "SĐT tổ trưởng", "Người đi cùng", "Ghi chú", "Trạng thái", "Cập nhật"];
function hdDs_() {
  const sh = sheet_("HopDong", HEAD_HD), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_HD.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    return { ma: String(r[0]), khach: String(r[1]), sdt: String(r[2]), lh: String(r[3]), dc: String(r[4]), viec: String(r[5]), gia: +r[6] || 0, von: +r[7] || 0, vat: +r[8] || 0,
      ck: json_(r[9]) || { kieu: "tuan", thu: [2], gio: "08:00" }, tu: String(r[10]), den: String(r[11]), to: String(r[12]), sdtTo: String(r[13]), nguoi: json_(r[14]) || [], gc: String(r[15] || ""), tt: String(r[16] || "dang") };
  });
}
function hdNgay_(hd, tu, den) {   // các ngày làm (yyyy-MM-dd) của hợp đồng trong [tu, den]
  const tz = Session.getScriptTimeZone(), out = [], a = tu > hd.tu ? tu : hd.tu, b = hd.den && hd.den < den ? hd.den : den;
  if (!a || !b || a > b) return out;
  const p = a.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2], 12);
  for (let k = 0; k < 800; k++) {
    const iso = Utilities.formatDate(d, tz, "yyyy-MM-dd");
    if (iso > b) break;
    const thu = d.getDay() === 0 ? 8 : d.getDay() + 1;
    if (hd.ck.kieu === "thang" ? (hd.ck.ngay || []).indexOf(d.getDate()) >= 0 : (hd.ck.thu || []).indexOf(thu) >= 0) out.push(iso);
    d.setDate(d.getDate() + 1);
  }
  return out;
}
function hdTaoBuoi_(hd, den) {
  if (hd.tt !== "dang") return 0;
  const tz = Session.getScriptTimeZone(), hn = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const ngay = hdNgay_(hd, hn, den);
  if (!ngay.length) return 0;
  const sb = sheet_("BaoGia", HEAD_BG), nb = sb.getLastRow(), co = {};
  if (nb >= 2) sb.getRange(2, 1, nb - 1, 1).getValues().forEach(function (r) { co[String(r[0])] = 1; });
  const dong = [];
  ngay.forEach(function (iso) {
    const so = hd.ma + "-" + iso.slice(2).replace(/-/g, "");
    if (co[so]) return;
    const thang = iso.slice(0, 7), ca = hdNgay_(hd, thang + "-01", thang + "-31"), n = Math.max(1, ca.length), i = ca.indexOf(iso);
    const gia = Math.floor(hd.gia / n) + (i === n - 1 ? hd.gia - Math.floor(hd.gia / n) * n : 0), von = Math.round(hd.von / n), vatTien = Math.round(gia * hd.vat / 100);
    const p = iso.split("-"), ngayVN = (+p[2]) + "/" + (+p[1]) + "/" + p[0];
    const lich = { ngay: iso, gio: String(hd.ck.gio || ""), tTruong: hd.to, tSdt: hd.sdtTo, nguoi: hd.nguoi, doi: hd.gc };
    const st = { hd: hd.ma, f: { khach: hd.khach, sdtkh: hd.sdt, lh: hd.lh, dc: hd.dc, kieu: "hd" }, lines: [{ ten: hd.viec || "Vệ sinh định kỳ", dt: 1 }], vat: hd.vat };
    dong.push([so, ngayVN, hd.khach, hd.dc, gia, 0, gia, hd.vat, gia + vatTien, von, gia - von, "Hợp đồng " + hd.ma, new Date(), JSON.stringify(st), TT.chot,
      "", "", "", "", JSON.stringify(lich), "", "", "", "", "", "Hợp đồng định kỳ", ""]);
  });
  if (!dong.length) return 0;
  const d0 = sb.getLastRow() + 1;
  if (sb.getMaxRows() < d0 + dong.length) sb.insertRowsAfter(sb.getMaxRows(), dong.length + 20);
  sb.getRange(d0, 2, dong.length, 1).setNumberFormat("@");
  sb.getRange(d0, 1, dong.length, dong[0].length).setValues(dong);
  return dong.length;
}
function hdXoaSau_(ma, tuNgay) {   // xoá buổi CHƯA làm từ ngày tuNgay trở đi (chưa thu, chưa ảnh, chưa làm xong)
  const sb = sheet_("BaoGia", HEAD_BG), nb = sb.getLastRow();
  if (nb < 2) return 0;
  const v = sb.getRange(2, 1, nb - 1, 22).getValues(); let xoa = 0;
  for (let a = v.length - 1; a >= 0; a--) {
    if (String(v[a][0]).indexOf(ma + "-") !== 0) continue;
    const l = json_(v[a][19]) || {};
    if (l.ngay >= tuNgay && ttMa_(v[a][14]) === "chot" && !(+v[a][16]) && !(json_(v[a][21]) || []).length) { sb.deleteRow(a + 2); xoa++; }
  }
  return xoa;
}
function hdTuGiaHan_() {   // mỗi ngày 1 lần: tạo buổi cho 45 ngày tới
  const pr = PropertiesService.getScriptProperties(), tz = Session.getScriptTimeZone(), hn = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  if (pr.getProperty("HD_LAN") === hn) return;
  const den = Utilities.formatDate(new Date(Date.now() + 45 * 864e5), tz, "yyyy-MM-dd");
  hdDs_().forEach(function (hd) { if (hd.tt === "dang") hdTaoBuoi_(hd, den); });
  pr.setProperty("HD_LAN", hn);
}
// viec: "luu" {ma?, khach, sdt, lh, dc, viec, gia, von, vat, ck:{kieu:tuan|thang, thu:[2..8], ngay:[1..31], gio}, tu, den, to, sdtTo, nguoi:[], gc} | "dung" {ma}
function qlHopDong(k, viec, g) {
  qlKt_(k);
  g = g || {};
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const sh = sheet_("HopDong", HEAD_HD), tz = Session.getScriptTimeZone(), hn = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
    if (viec === "dung") {
      const i = timDong_(sh, g.ma); if (i < 2) throw new Error("Không thấy hợp đồng");
      sh.getRange(i, 17, 1, 2).setValues([["dung", new Date()]]);
      hdXoaSau_(String(g.ma), Utilities.formatDate(new Date(Date.now() + 864e5), tz, "yyyy-MM-dd"));
    } else if (viec === "luu") {
      const khach = String(g.khach || "").trim().slice(0, 120);
      if (!khach) throw new Error("Nhập tên khách");
      const gia = Math.round(+g.gia || 0); if (!(gia > 0)) throw new Error("Nhập giá mỗi tháng");
      const ck = g.ck || {}, kieu = ck.kieu === "thang" ? "thang" : "tuan";
      const thu = (Array.isArray(ck.thu) ? ck.thu : []).map(Number).filter(function (x) { return x >= 2 && x <= 8; });
      const ngay = (Array.isArray(ck.ngay) ? ck.ngay : []).map(Number).filter(function (x) { return x >= 1 && x <= 31; });
      if (kieu === "tuan" ? !thu.length : !ngay.length) throw new Error("Chọn ngày làm trong tuần / trong tháng");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(g.tu || ""))) throw new Error("Chọn ngày bắt đầu");
      if (g.den && !/^\d{4}-\d{2}-\d{2}$/.test(String(g.den))) throw new Error("Ngày kết thúc không đúng");
      let i = g.ma ? timDong_(sh, g.ma) : -1, ma = String(g.ma || "");
      if (i < 2) {
        const n = sh.getLastRow(), so = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return +String(r[0]).replace(/\D/g, "") || 0; });
        ma = "HD" + String(Math.max.apply(null, [0].concat(so)) + 1).padStart(2, "0"); i = n + 1;
      }
      const row = [ma, khach, String(g.sdt || "").slice(0, 30), String(g.lh || "").slice(0, 80), String(g.dc || "").slice(0, 200), String(g.viec || "").slice(0, 200), gia, Math.max(0, Math.round(+g.von || 0)), Math.max(0, +g.vat || 0),
        JSON.stringify({ kieu: kieu, thu: thu, ngay: ngay, gio: String(ck.gio || "").slice(0, 5) }), String(g.tu), String(g.den || ""), String(g.to || "").slice(0, 80), String(g.sdtTo || "").slice(0, 30),
        JSON.stringify((Array.isArray(g.nguoi) ? g.nguoi : []).map(String).slice(0, 20)), String(g.gc || "").slice(0, 300), "dang", new Date()];
      sh.getRange(i, 1, 1, row.length).setNumberFormat("@");
      sh.getRange(i, 7, 1, 3).setNumberFormat("0");
      sh.getRange(i, 1, 1, row.length).setValues([row]);
      hdXoaSau_(ma, hn > String(g.tu) ? Utilities.formatDate(new Date(Date.now() + 864e5), tz, "yyyy-MM-dd") : String(g.tu));   // sửa hợp đồng: dựng lại các buổi chưa làm
      const hd = hdDs_().filter(function (x) { return x.ma === ma; })[0];
      hdTaoBuoi_(hd, Utilities.formatDate(new Date(Date.now() + 45 * 864e5), tz, "yyyy-MM-dd"));
    } else throw new Error("Việc lạ");
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}

// ===== BÁO CÁO THÁNG (PDF) gửi email chủ + lưu Drive "VIEGREEN - Báo cáo tháng"; tự gửi ngày 1 hằng tháng nếu bật =====
function bcTuDong_() { return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === "guiBaoCaoThang"; }); }
function bcHtml_(thang) {
  const d = JSON.parse(qlNoiBo_(function () { return qlDuLieu(KHOA); })), c = qlCfg_(), cty = String(c.tencty || "VIEGREEN");
  const e = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); };
  const chot = function (b) { return b.tt === "chot" || b.tt === "xong"; }, bgT = d.bg.filter(function (b) { return String(b.ngay).slice(0, 7) === thang; }), chT = bgT.filter(chot);
  const tong = chT.reduce(function (a, b) { return a + b.tong; }, 0), lai = chT.reduce(function (a, b) { return a + (+b.lai || 0); }, 0);
  const thu = d.bg.filter(function (b) { return String(b.ngayThu).slice(0, 7) === thang; }).reduce(function (a, b) { return a + (+b.thu || 0); }, 0);
  const no = d.bg.filter(chot).reduce(function (a, b) { return a + Math.max(0, b.tong - (+b.thu || 0)); }, 0);
  const dau = {}; d.bg.slice().sort(function (a, b) { return a.ngay < b.ngay ? -1 : 1; }).forEach(function (b) { const k = String(b.khach).toLowerCase(); if (!dau[k]) dau[k] = b.ngay; });
  const khMoi = Object.keys(dau).filter(function (k) { return String(dau[k]).slice(0, 7) === thang; }).length;
  const nguon = {}; bgT.forEach(function (b) { const k = b.nguon || "Chưa ghi"; nguon[k] = (nguon[k] || 0) + 1; });
  const to = {}; chT.filter(function (b) { return b.lich && b.lich.to; }).forEach(function (b) { const o = to[b.lich.to] = to[b.lich.to] || { n: 0, tien: 0, xong: 0 }; o.n++; o.tien += b.tong; if (b.tt === "xong") o.xong++; });
  const khT = {}; chT.forEach(function (b) { khT[b.khach] = (khT[b.khach] || 0) + b.tong; });
  const top = Object.keys(khT).sort(function (a, b) { return khT[b] - khT[a]; }).slice(0, 8);
  const dg = (d.danhGia || []).filter(function (x) { return x.ngay.slice(0, 7) === thang; }), sao = dg.length ? (dg.reduce(function (a, x) { return a + x.sao; }, 0) / dg.length).toFixed(1) : "—";
  const mgT = (d.mgDung || []).filter(function (x) { return /\d{2}\/\d{2}\/\d{4}/.test(x.luc) && x.luc.slice(6, 10) + "-" + x.luc.slice(3, 5) === thang; }).length;
  const hdDang = (d.hd || []).filter(function (h) { return h.tt === "dang"; });
  const o = function (t, v, m) { return '<td style="padding:12px;border:1px solid #e2ebe7;border-radius:8px;width:25%"><div style="font-size:11px;color:#61736f;text-transform:uppercase">' + t + '</div><div style="font-size:20px;font-weight:bold;color:' + (m || "#10201d") + '">' + v + "</div></td>"; };
  const bang = function (cot, dong) { return '<table style="width:100%;border-collapse:collapse;font-size:12px;margin:6px 0 16px"><tr>' + cot.map(function (x) { return '<th style="text-align:left;background:#f2f7f5;padding:7px;border-bottom:1px solid #d9e2df">' + x + "</th>"; }).join("") + "</tr>" + (dong.length ? dong.join("") : '<tr><td colspan="' + cot.length + '" style="padding:8px;color:#61736f">Không có</td></tr>') + "</table>"; };
  const td = function (x, r) { return '<td style="padding:7px;border-bottom:1px solid #eef2f0' + (r ? ";text-align:right" : "") + '">' + x + "</td>"; };
  const ttm = thang.split("-").reverse().join("/");
  return '<div style="font-family:Arial,sans-serif;color:#10201d;max-width:760px"><div style="background:#0e7a6b;color:#fff;padding:18px 20px;border-radius:10px"><div style="font-size:12px;opacity:.85">' + e(cty) + '</div><div style="font-size:22px;font-weight:bold">Báo cáo tháng ' + ttm + '</div><div style="font-size:12px;opacity:.85">Lập tự động lúc ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm") + "</div></div>"
    + '<table style="width:100%;border-spacing:8px;margin:10px -8px"><tr>' + o("Doanh thu chốt", soTien_(tong)) + o("Lãi dự kiến", soTien_(lai), "#1b8048") + o("Tiền đã thu", soTien_(thu)) + o("Công nợ hiện tại", soTien_(no), "#c0352b") + "</tr><tr>"
    + o("Báo giá trong tháng", bgT.length) + o("Công trình chốt", chT.length) + o("Khách mới", khMoi) + o("Điểm đánh giá TB", sao + (dg.length ? " (" + dg.length + ")" : "")) + "</tr></table>"
    + "<h3 style='margin:14px 0 4px'>Khách hàng lớn trong tháng</h3>" + bang(["Khách", "Giá trị chốt"], top.map(function (k) { return "<tr>" + td(e(k)) + td(soTien_(khT[k]), 1) + "</tr>"; }))
    + "<h3 style='margin:14px 0 4px'>Tổ đội</h3>" + bang(["Tổ trưởng", "Công trình", "Đã xong", "Giá trị"], Object.keys(to).map(function (k) { return "<tr>" + td(e(k)) + td(to[k].n, 1) + td(to[k].xong, 1) + td(soTien_(to[k].tien), 1) + "</tr>"; }))
    + "<h3 style='margin:14px 0 4px'>Khách đến từ đâu</h3>" + bang(["Nguồn", "Số báo giá"], Object.keys(nguon).map(function (k) { return "<tr>" + td(e(k)) + td(nguon[k], 1) + "</tr>"; }))
    + "<h3 style='margin:14px 0 4px'>Khác</h3>" + bang(["Mục", "Số liệu"], ["<tr>" + td("Hợp đồng định kỳ đang chạy") + td(hdDang.length + " · " + soTien_(hdDang.reduce(function (a, h) { return a + h.gia; }, 0)) + "/tháng", 1) + "</tr>", "<tr>" + td("Lượt dùng mã giảm giá") + td(mgT, 1) + "</tr>", "<tr>" + td("Yêu cầu báo giá từ web") + td((d.yc || []).filter(function (y) { return String(y.luc).slice(0, 7) === thang; }).length, 1) + "</tr>"])
    + '<div style="font-size:11px;color:#61736f;margin-top:10px">Số liệu lấy từ app quản lý VIEGREEN. Doanh thu, lãi tính theo ngày báo giá; tiền đã thu theo ngày thu gần nhất.</div></div>';
}
function bcGui_(thang) {
  const html = bcHtml_(thang), cty = String(qlCfg_().tencty || "VIEGREEN"), ten = "Bao cao thang " + thang + ".pdf";
  const pdf = Utilities.newBlob(html, "text/html", "bc.html").getAs("application/pdf").setName(ten);
  const f = thuMuc_("VIEGREEN - Báo cáo tháng").createFile(pdf);
  const toi = Session.getEffectiveUser().getEmail();
  if (toi) MailApp.sendEmail({ to: toi, subject: cty + " · Báo cáo tháng " + thang.split("-").reverse().join("/"), htmlBody: html, attachments: [pdf], name: cty });
  return f.getUrl();
}
function guiBaoCaoThang(e) { if (laTrigger_(e)) guiBaoCaoThang_(); }
function guiBaoCaoThang_() {   // chạy theo lịch ngày 1: báo cáo tháng trước
  const d = new Date(), t = new Date(d.getFullYear(), d.getMonth() - 1, 15);
  bcGui_(Utilities.formatDate(t, Session.getScriptTimeZone(), "yyyy-MM"));
}
// viec: "gui" {thang: yyyy-MM} | "bat" | "tat"
function qlBaoCao(k, viec, g) {
  qlKt_(k);
  g = g || {};
  if (viec === "gui") { if (!/^\d{4}-\d{2}$/.test(String(g.thang || ""))) throw new Error("Chọn tháng"); return JSON.stringify({ ok: true, url: bcGui_(String(g.thang)) }); }
  if (viec === "bat") { if (!bcTuDong_()) ScriptApp.newTrigger("guiBaoCaoThang").timeBased().onMonthDay(1).atHour(7).create(); return JSON.stringify({ ok: true, bat: true }); }
  if (viec === "tat") { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "guiBaoCaoThang") ScriptApp.deleteTrigger(t); }); return JSON.stringify({ ok: true, bat: false }); }
  throw new Error("Việc lạ");
}


// ===== TÀI KHOẢN ĐĂNG NHẬP TRANG QUẢN LÝ =====
// Tài khoản lưu ở Script Properties QL_TK (mật khẩu băm: HMAC với khoá bí mật QL_TIEU + 200 vòng SHA-256 + muối, không lưu chữ thường);
// mỗi phiên đăng nhập là 1 property QLP_<token> (30 ngày) để đăng nhập không phải chờ khoá.
// Link riêng (?m=KHOA) chỉ vào thẳng khi CHƯA có tài khoản nào (để tạo tài khoản đầu tiên). Có tài khoản rồi thì phải đăng nhập;
// quên mật khẩu: “Quên mật khẩu?” (mã gửi Gmail chủ). Mất hết cách vào: xoá Script Property QL_TK trong Cài đặt dự án.
// Máy chủ tự gọi (báo cáo tháng, tổng hợp…) vẫn dùng KHOA qua qlNoiBo_.
let QL_NOI_BO = false;
function qlNoiBo_(f) { QL_NOI_BO = true; try { return f(); } finally { QL_NOI_BO = false; } }
function qlTK_() { return json_(PropertiesService.getScriptProperties().getProperty("QL_TK")) || []; }
function qlLuuTK_(ds) { PropertiesService.getScriptProperties().setProperty("QL_TK", JSON.stringify(ds)); }
function qlTieu_() {
  const P = PropertiesService.getScriptProperties(); let t = P.getProperty("QL_TIEU");
  if (!t) { t = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, ""); P.setProperty("QL_TIEU", t); }
  return t;
}
// v = 2: kiểu mới (nhanh, ~0,1 giây); không có v: kiểu cũ 2000 vòng (giữ để tài khoản cũ nếu có vẫn vào được)
function qlBam_(mk, salt, v) {
  if (v === 2) {
    const sb = Utilities.newBlob(String(salt)).getBytes(), SH = Utilities.DigestAlgorithm.SHA_256;
    let h = Utilities.computeHmacSha256Signature(salt + "|" + mk, qlTieu_(), Utilities.Charset.UTF_8);
    for (let i = 0; i < 200; i++) h = Utilities.computeDigest(SH, h.concat(sb));
    return Utilities.base64Encode(h);
  }
  let h = salt + "|" + mk;
  for (let i = 0; i < 2000; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  return h;
}
function qlKhop_(u, mk) { return qlBam_(mk, u.salt, u.v) === u.hash; }
function qlDatMK_(u, mk) { u.salt = Utilities.getUuid().replace(/-/g, ""); u.v = 2; u.hash = qlBam_(qlKiemMK_(mk), u.salt, 2); }
function qlTok_(k) { k = String(k || ""); return /^[a-f0-9]{44}$/.test(k) ? "QLP_" + k : ""; }
// Toàn bộ phiên (chỉ dùng cho việc ít khi làm: đặt lại MK, xoá TK). Tự dọn phiên hết hạn.
function qlPhien_() {
  const P = PropertiesService.getScriptProperties(), all = P.getProperties(), o = {}, now = Date.now();
  Object.keys(all).forEach(function (key) {
    if (key.indexOf("QLP_") !== 0) return;
    const v = json_(all[key]);
    if (!v || v.han < now) P.deleteProperty(key); else o[key.slice(4)] = v;
  });
  return o;
}
function qlXoaPhien_(loc) {   // loc(token, phien) -> true thì xoá
  const P = PropertiesService.getScriptProperties(), o = qlPhien_();
  Object.keys(o).forEach(function (t) { if (loc(t, o[t])) P.deleteProperty("QLP_" + t); });
}
function qlTim_(k) {
  k = String(k || "");
  if (!k) return null;
  if (k === KHOA) return QL_NOI_BO || !qlTK_().length ? { ten: "chu", hien: "Link riêng", vt: "chu" } : null;
  const key = qlTok_(k); if (!key) return null;
  const ph = json_(PropertiesService.getScriptProperties().getProperty(key));
  if (!ph || ph.han < Date.now()) return null;
  const u = qlTK_().filter(function (x) { return x.ten === ph.u; })[0];
  return u ? { ten: u.ten, hien: u.hien, vt: u.vt } : null;
}
function qlKiemMK_(mk) { mk = String(mk || ""); if (mk.length < 6) throw new Error("Mật khẩu ít nhất 6 ký tự"); if (mk.length > 100) throw new Error("Mật khẩu quá dài"); return mk; }
// PUBLIC: màn đăng nhập (khóa 15 phút sau 5 lần sai)
function qlDangNhap(ten, mk) {
  ten = String(ten || "").trim().toLowerCase(); mk = String(mk || "");
  const c = CacheService.getScriptCache(), kc = "dn_" + Utilities.base64EncodeWebSafe(ten).slice(0, 60), sai = +c.get(kc) || 0;
  if (sai >= 5) throw new Error("Sai mật khẩu quá 5 lần. Vui lòng thử lại sau 15 phút.");
  const u = qlTK_().filter(function (x) { return x.ten === ten; })[0];
  if (!u || !qlKhop_(u, mk)) { c.put(kc, String(sai + 1), 900); Utilities.sleep(700); throw new Error("Sai tên đăng nhập hoặc mật khẩu" + (sai + 1 >= 3 ? " (còn " + (5 - sai - 1) + " lần thử)" : "")); }
  if (sai) c.remove(kc);
  const tok = qlTaoPhien_(u.ten);
  if (Math.random() < 0.2) {   // thỉnh thoảng dọn: phiên hết hạn, mỗi tài khoản giữ tối đa 10 phiên mới nhất
    const o = qlPhien_(), dem = {};
    Object.keys(o).sort(function (a, b) { return o[b].han - o[a].han; }).forEach(function (t) {
      dem[o[t].u] = (dem[o[t].u] || 0) + 1;
      if (dem[o[t].u] > 10) PropertiesService.getScriptProperties().deleteProperty("QLP_" + t);
    });
  }
  return JSON.stringify({ k: tok, hien: u.hien, dl: qlNhanh_(tok) });
}
function qlTaoPhien_(ten) {
  const tok = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "").slice(0, 12);
  PropertiesService.getScriptProperties().setProperty("QLP_" + tok, JSON.stringify({ u: ten, han: Date.now() + 30 * 864e5, luc: Date.now() }));
  return tok;
}
// ===== Bản chụp số liệu để vào app ngay (không gồm thông tin tài khoản; gắn lại theo người xem khi trả) =====
function qlLuuNhanh_(o) {
  try {
    const s = JSON.stringify(Object.assign({}, o, { toi: null, tk: [] })), N = 90000, n = Math.ceil(s.length / N), m = {};
    if (n > 40) return;
    for (let i = 0; i < n; i++) m["dl_" + i] = s.substr(i * N, N);
    m.dl_n = String(n);
    CacheService.getScriptCache().putAll(m, 21600);
  } catch (e) { Logger.log("Lưu bản chụp số liệu: " + e); }
}
function qlNhanh_(k) {
  try {
    const c = CacheService.getScriptCache(), n = +c.get("dl_n") || 0;
    if (!n) return "";
    const keys = []; for (let i = 0; i < n; i++) keys.push("dl_" + i);
    const v = c.getAll(keys); let s = "";
    for (let i = 0; i < n; i++) { if (v["dl_" + i] == null) return ""; s += v["dl_" + i]; }
    const o = JSON.parse(s);
    o.toi = qlTim_(k); o.tk = qlTK_().map(function (u) { return { ten: u.ten, hien: u.hien, vt: u.vt }; }); o.banChup = true;
    return JSON.stringify(o);
  } catch (e) { return ""; }
}
function qlDuLieuNhanh(k) { qlKt_(k); return qlNhanh_(k); }
// PUBLIC: màn đăng nhập (chỉ xóa phiên của chính mã k)
function qlDangXuat(k) {
  const key = qlTok_(k); if (key) PropertiesService.getScriptProperties().deleteProperty(key);
  return true;
}
// viec: "tao" {ten, hien, mk, vt: chu|ql} (chủ) | "datLai" {ten, mk} (chủ) | "xoa" {ten} (chủ) | "doiMK" {cu, moi} (chính mình)
function qlTaiKhoan(k, viec, g) {
  const toi = qlKt_(k); g = g || {};
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ds = qlTK_();
    if (viec === "doiMK") {
      const u = ds.filter(function (x) { return x.ten === toi.ten; })[0];
      if (!u) throw new Error("Đang mở bằng link riêng: dùng “Đặt lại mật khẩu” trong danh sách tài khoản");
      if (!qlKhop_(u, String(g.cu || ""))) throw new Error("Mật khẩu hiện tại không đúng");
      qlDatMK_(u, g.moi);
    } else if (viec === "thoatKhac") {   // đăng xuất tài khoản mình trên các máy khác (giữ máy đang dùng)
      qlXoaPhien_(function (t, p) { return p.u === toi.ten && t !== k; });
    } else {
      if (toi.vt !== "chu") throw new Error("Chỉ tài khoản chủ mới quản lý được tài khoản");
      if (viec === "tao") {
        const ten = String(g.ten || "").trim().toLowerCase();
        if (!/^[a-z0-9._-]{3,30}$/.test(ten)) throw new Error("Tên đăng nhập 3–30 ký tự, chỉ chữ không dấu, số, dấu chấm, gạch");
        if (ds.some(function (x) { return x.ten === ten; })) throw new Error("Đã có tài khoản " + ten);
        const moi = { ten: ten, hien: String(g.hien || ten).trim().slice(0, 60), vt: VT_TEN_[g.vt] ? g.vt : "chu", tao: Date.now() };
        qlDatMK_(moi, g.mk); ds.push(moi);
      } else if (viec === "datLai") {
        const u = ds.filter(function (x) { return x.ten === String(g.ten); })[0]; if (!u) throw new Error("Không thấy tài khoản");
        qlDatMK_(u, g.mk);
        qlXoaPhien_(function (t, p) { return p.u === u.ten && t !== k; });   // đặt lại: đăng xuất các máy khác
      } else if (viec === "xoa") {
        const u = ds.filter(function (x) { return x.ten === String(g.ten); })[0]; if (!u) throw new Error("Không thấy tài khoản");
        if (u.ten === toi.ten) throw new Error("Không tự xoá tài khoản đang đăng nhập");
        if (u.vt === "chu" && ds.filter(function (x) { return x.vt === "chu"; }).length <= 1) throw new Error("Phải còn ít nhất 1 tài khoản chủ");
        ds.splice(ds.indexOf(u), 1);
        qlXoaPhien_(function (t, p) { return p.u === u.ten; });
      } else if (viec === "doiVT") {
        const u = ds.filter(function (x) { return x.ten === String(g.ten); })[0]; if (!u) throw new Error("Không thấy tài khoản");
        if (!VT_TEN_[g.vt]) throw new Error("Quyền không hợp lệ");
        if (u.vt === "chu" && g.vt !== "chu" && ds.filter(function (x) { return x.vt === "chu"; }).length <= 1) throw new Error("Phải còn ít nhất 1 tài khoản chủ");
        u.vt = g.vt;
      } else throw new Error("Việc lạ");
    }
    qlLuuTK_(ds);
  } finally { lock.releaseLock(); }
  if (k === KHOA && viec === "tao") {   // tạo tài khoản đầu tiên bằng link riêng: đăng nhập luôn tài khoản vừa tạo (link riêng hết hiệu lực từ đây)
    const tok = qlTaoPhien_(String(g.ten || "").trim().toLowerCase()), dl = JSON.parse(qlDuLieu(tok));
    dl.phienMoi = tok;
    return JSON.stringify(dl);
  }
  return qlDuLieu(k);
}


// ===== QUÊN MẬT KHẨU: mã 6 số gửi về email chủ (tài khoản Google chạy app), hiệu lực 15 phút, sai 5 lần huỷ mã =====
function qlAnMail_(m) { m = String(m || ""); const i = m.indexOf("@"); return i > 1 ? m.charAt(0) + "***" + m.slice(i - 1) : m; }
// PUBLIC: màn đăng nhập (tối đa 10 mã mỗi giờ, mã gửi về email chủ)
function qlQuenMK(ten) {
  ten = String(ten || "").trim().toLowerCase();
  const c = CacheService.getScriptCache(), mail = Session.getEffectiveUser().getEmail();
  if (!+c.get("qm_lan")) c.put("qm_lan", "0", 3600);
  if (+c.get("qm_lan") >= 10) throw new Error("Đã gửi quá nhiều mã trong 1 giờ, vui lòng thử lại sau");
  c.put("qm_lan", String(+c.get("qm_lan") + 1), 3600);
  const u = qlTK_().filter(function (x) { return x.ten === ten; })[0];
  if (u && mail) {
    const ma = String(Math.floor(100000 + Math.random() * 900000)), cty = String(qlCfg_().tencty || "VIEGREEN");
    c.put("qm_" + Utilities.base64EncodeWebSafe(ten).slice(0, 60), JSON.stringify({ ma: ma, sai: 0 }), 900);
    MailApp.sendEmail({ to: mail, name: cty, subject: cty + " · Mã đặt lại mật khẩu: " + ma,
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;color:#10201d"><p>Có yêu cầu đặt lại mật khẩu trang quản lý cho tài khoản <b>' + u.ten + "</b> (" + String(u.hien).replace(/[<>&]/g, "") + ').</p><p style="font-size:30px;font-weight:bold;letter-spacing:6px;color:#0e7a6b">' + ma + "</p><p>Mã có hiệu lực 15 phút. Nếu không phải anh/chị yêu cầu, bỏ qua email này, mật khẩu cũ vẫn giữ nguyên.</p></div>" });
  }
  return JSON.stringify({ ok: true, mail: qlAnMail_(mail) });   // luôn trả giống nhau, không lộ tài khoản nào tồn tại
}
// PUBLIC: màn đăng nhập (mã 6 số, 5 lần sai thì hủy)
function qlDatLaiMa(ten, ma, moi) {
  ten = String(ten || "").trim().toLowerCase();
  const c = CacheService.getScriptCache(), kc = "qm_" + Utilities.base64EncodeWebSafe(ten).slice(0, 60), o = json_(c.get(kc));
  if (!o) throw new Error("Mã đã hết hạn hoặc chưa gửi, bấm “Gửi mã” lại");
  if (String(ma || "").trim() !== o.ma) { o.sai++; if (o.sai >= 5) c.remove(kc); else c.put(kc, JSON.stringify(o), 900); throw new Error(o.sai >= 5 ? "Sai mã quá 5 lần, vui lòng gửi mã mới" : "Mã không đúng"); }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ds = qlTK_(), u = ds.filter(function (x) { return x.ten === ten; })[0];
    if (!u) throw new Error("Không thấy tài khoản");
    qlDatMK_(u, moi);
    qlLuuTK_(ds);
    qlXoaPhien_(function (t, p) { return p.u === ten; });
    c.remove(kc); c.remove("dn_" + Utilities.base64EncodeWebSafe(ten).slice(0, 60));
  } finally { lock.releaseLock(); }
  return true;
}


// ===== Trang thông báo / lỗi chung (giao diện Aurora Glass) =====
function trangLoi_(t, tieu) {
  const e = function (x) { return String(x == null ? "" : x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  const html = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap"><style>' + "html{background:linear-gradient(180deg,#f8fdfb 0%,#eef8f4 55%,#e7f4ef 100%) fixed;color-scheme:light;min-height:100%}body{background:transparent!important;position:relative}body::before{content:'';position:fixed;inset:-12vmax;z-index:-1;pointer-events:none;background:radial-gradient(38vmax 38vmax at 10% 8%,rgba(94,234,212,.55),transparent 70%),radial-gradient(34vmax 34vmax at 95% 12%,rgba(190,242,100,.45),transparent 70%),radial-gradient(40vmax 40vmax at 55% 100%,rgba(125,211,252,.38),transparent 70%);animation:vgTroi 26s ease-in-out infinite alternate}body::after{content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;background-image:linear-gradient(rgba(13,110,96,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(13,110,96,.06) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%);mask-image:radial-gradient(ellipse 85% 60% at 50% 18%,#000 20%,transparent 75%)}@keyframes vgTroi{0%{transform:translate(0,0) scale(1)}100%{transform:translate(3vmax,2vmax) scale(1.06)}}@media (prefers-reduced-motion:reduce){body::before{animation:none}}"
    + "*{box-sizing:border-box}body{margin:0;font-family:'Be Vietnam Pro',system-ui,'Segoe UI',Roboto,sans-serif;color:#07211c;min-height:100vh;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;padding:24px;box-sizing:border-box}"
    + ".the{max-width:440px;width:100%;text-align:center;padding:34px 26px 28px;border-radius:26px;background:rgba(255,255,255,.76);backdrop-filter:blur(20px) saturate(150%);-webkit-backdrop-filter:blur(20px) saturate(150%);border:1px solid rgba(255,255,255,.95);box-shadow:0 30px 70px -26px rgba(8,73,63,.34),inset 0 1px 0 #fff}"
    + ".ic{width:60px;height:60px;border-radius:18px;margin:0 auto 16px;display:grid;place-items:center;color:#fff;font-size:28px;font-weight:800;background:linear-gradient(135deg,#0d9488,#10b981 55%,#84cc16);box-shadow:0 14px 30px rgba(16,185,129,.4)}"
    + "h1{font-size:20px;margin:0 0 8px;letter-spacing:-.01em}p{margin:0;color:#36524c;font-size:15px;line-height:1.55}.vg{margin-top:22px;font-size:12px;font-weight:700;letter-spacing:2px;color:#0d8a75}"
    + "</style></head><body><div class=\"the\"><div class=\"ic\">!</div><h1>" + e(tieu || "Không mở được trang") + "</h1><p>" + e(t) + "</p><div class=\"vg\">VIEGREEN</div></div></body></html>";
  return ganFavicon_(HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL).setTitle("VIEGREEN").addMetaTag("viewport", "width=device-width, initial-scale=1"));
}


// ===== BÁN HÀNG (19/11/2026): sổ đơn, giữ hàng, thu đủ tiền mới trừ kho, giao hàng, công nợ theo khách, đại lý & chăm sóc, báo cáo =====
// Mỗi đơn (lên ở trang quản lý hoặc nhân viên thị trường đặt) là 1 dòng sheet DonBan. Lúc đặt: hàng "đang giữ" (chưa trừ tồn).
// Khi đơn được thu ĐỦ tiền -> tạo phiếu xuất trong PhieuKho (trừ kho thật), kho = "tru". Huỷ đơn chưa trừ kho -> nhả hàng giữ.
// Xuất hoá chất / vật tư cho công trình (không thu tiền) -> trừ kho ngay bằng phiếu xuất nội bộ (giá 0).
const HEAD_DL = ["Mã", "Tên đại lý / khách", "Người liên hệ", "SĐT", "Địa chỉ", "Cấp", "Hạn mức nợ", "Hạn thanh toán (ngày)", "Chăm sóc mỗi (ngày)", "Chiết khấu (%)", "NV phụ trách", "Ghi chú", "Trạng thái", "Cập nhật", "Nhật ký chăm sóc (đừng sửa)"];
const HEAD_DB = ["Số đơn", "Ngày", "Khách", "Mã đại lý", "SĐT", "Tổng tiền", "Đã thu", "Giao hàng", "Kho", "Phiếu xuất", "Nguồn", "Cập nhật", "Dữ liệu (đừng sửa)"];
const DL_CAP = ["Đại lý cấp 1", "Đại lý cấp 2", "Cửa hàng / khách lẻ"];
const DB_GIAO = { cho: "Chờ giao", xong: "Đã giao", huy: "Đã huỷ" }, DB_KHO = { giu: "Đang giữ hàng", tru: "Đã trừ kho", huy: "Đã nhả hàng" };
function dlDs_() {
  const sh = sheet_("DaiLy", HEAD_DL), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, 1, n - 1, HEAD_DL.length).getValues()).filter(function (r) { return r[0]; }).map(function (r) {
    const cs = json_(r[14]);
    return { ma: String(r[0]), ten: String(r[1]), lh: String(r[2] || ""), sdt: String(r[3] || ""), dc: String(r[4] || ""), cap: String(r[5] || DL_CAP[2]), hanMuc: +r[6] || 0,
      hanTT: r[7] === "" || r[7] === null ? null : +r[7] || 0, chuKy: +r[8] || 0, ck: +r[9] || 0, nv: String(r[10] || ""), gc: String(r[11] || ""), tt: String(r[12]) === "Ngừng" ? "ngung" : "dang", cs: Array.isArray(cs) ? cs : [] };
  });
}
function banNgay_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, "yyyy-MM-dd");
  const s = String(v || "");
  if (/^\d{4}-\d\d-\d\d/.test(s)) return s.slice(0, 10);
  const d = ngayVN_(s);
  return d ? Utilities.formatDate(d, tz, "yyyy-MM-dd") : "";
}
// ---- Sổ đơn ----
function dbDs_() {
  const sh = sheet_("DonBan", HEAD_DB), n = sh.getLastRow();
  return (n < 2 ? [] : sh.getRange(2, HEAD_DB.length, n - 1, 1).getValues()).map(function (r) { return json_(r[0]); }).filter(function (o) { return o && o.so; });
}
function dbTim_(so) { return dbDs_().filter(function (o) { return o.so === String(so); })[0] || null; }
function dbGhi_(o) {   // gọi khi đang giữ khoá
  const sh = sheet_("DonBan", HEAD_DB);
  o.tong = tienPhieu_(o);
  let i = timDong_(sh, o.so);
  if (i < 2) i = sh.getLastRow() + 1;
  sh.getRange(i, 2).setNumberFormat("@"); sh.getRange(i, 5).setNumberFormat("@");
  sh.getRange(i, 1, 1, HEAD_DB.length).setValues([[o.so, o.ngay, o.khach, o.dl || "", o.sdt || "", o.tong, +o.thu || 0, DB_GIAO[(o.giao || {}).tt] || "Lấy tại chỗ", DB_KHO[o.kho] || "", o.px || "", o.nguon === "nv" ? "Nhân viên " + (o.nvTen || o.nv || "") : "Trang quản lý", new Date(), JSON.stringify(o)]]);
  return o;
}
function dbSoMoi_(now) {
  const sh = sheet_("DonBan", HEAD_DB), n = sh.getLastRow(), co = {}, dau = "DH-" + Utilities.formatDate(now, Session.getScriptTimeZone(), "yyMMdd") + "-";
  (n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues()).forEach(function (x) { co[String(x[0])] = 1; });
  let k = 0, so;
  do { k++; so = dau + (k < 10 ? "0" : "") + k; } while (co[so]);
  return so;
}
function pxSoMoi_(sk, now) {
  const dau = "PX-" + Utilities.formatDate(now, Session.getScriptTimeZone(), "yyMMdd") + "-", n = sk.getLastRow(), co = {};
  (n < 2 ? [] : sk.getRange(2, 1, n - 1, 1).getValues()).forEach(function (x) { co[String(x[0])] = 1; });
  let k = 0, so;
  do { k++; so = dau + (k < 10 ? "0" : "") + k; } while (co[so]);
  return so;
}
function banHH_() {
  const sv = sheet_("HangHoa", HEAD_HH), m = sv.getLastRow(), hh = {};
  if (m > 1) sv.getRange(2, 1, m - 1, 5).getValues().forEach(function (x) { if (x[0]) hh[String(x[0])] = x; });
  return hh;
}
// Thu đủ tiền -> trừ kho thật (tạo phiếu xuất). Gọi khi đang giữ khoá.
function dbTruKho_(o, nguoi) {
  if (o.kho !== "giu" || (+o.thu || 0) < tienPhieu_(o)) return false;
  const sk = sheet_("PhieuKho", HEAD_PK), now = new Date(), tz = Session.getScriptTimeZone(), hh = banHH_(), so = pxSoMoi_(sk, now);
  const ph = { id: "don-" + o.so, loai: "xuat", so: so, ngay: Utilities.formatDate(now, tz, "yyyy-MM-dd"), doiTac: o.khach, sdt: o.sdt || "", nguoi: nguoi || o.nguoi || "", chungTu: o.so, nvPhieu: o.nv || "",
    ghiChu: "Đơn " + o.so + " đã thu đủ" + (o.gc ? " · " + o.gc : ""), dong: o.dong, giam: o.giam || 0, giamPct: !!o.giamPct, vat: +o.vat || 0, luc: now.getTime(), daThu: tienPhieu_(o), don: o.so };
  const rows = o.dong.map(function (x, j) { const h = hh[x.ma] || [];
    return [so, "Xuất", ph.ngay, o.khach, x.ma, h[1] || x.ten || "", h[3] || x.dv || "", x.sl, x.gia, x.sl * x.gia, ph.ghiChu, now, j === 0 ? JSON.stringify(ph) : ""]; });
  if (rows.length) {
    const r0 = sk.getLastRow() + 1;
    sk.getRange(r0, 3, rows.length, 1).setNumberFormat("@");
    sk.getRange(r0, 1, rows.length, HEAD_PK.length).setValues(rows);
  }
  o.kho = "tru"; o.px = so; o.ngayTru = Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm");
  return true;
}
function dbThu_(o, tien, cach, nguoi) {   // ghi thu (không vượt số còn nợ), thu đủ thì trừ kho
  tien = Math.min(Math.round(+tien || 0), Math.max(0, tienPhieu_(o) - (+o.thu || 0)));
  if (tien > 0) {
    o.thu = (+o.thu || 0) + tien;
    o.lsThu = (Array.isArray(o.lsThu) ? o.lsThu : []).concat([{ luc: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm"), tien: tien, cach: String(cach || "tm").slice(0, 10), nguoi: String(nguoi || "").slice(0, 60) }]).slice(-30);
  }
  dbTruKho_(o, nguoi);
  return tien;
}
// Hàng đang giữ cho các đơn chưa thu đủ (mã hàng -> số lượng)
function dbGiu_(ds) {
  const giu = {};
  (ds || dbDs_()).forEach(function (o) { if (o.kho === "giu") (o.dong || []).forEach(function (x) { giu[x.ma] = (giu[x.ma] || 0) + (+x.sl || 0); }); });
  return giu;
}
// Đơn nhân viên thị trường -> sổ đơn (gọi trong nvLuuPhieu, đang giữ khoá)
function dbTuNV_(id, nv, khach, sdt, dc, don, giao, gc) {
  const now = new Date(), o = { so: dbSoMoi_(now), ngay: Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyy-MM-dd"), khach: khach, sdt: sdt, dl: "", nguon: "nv", nvId: id, nv: nv.ma, nvTen: nv.ten, nguoi: nv.ten,
    dong: don.map(function (x) { return { ma: x.ma, ten: x.ten, dv: x.dv, sl: x.sl, gia: x.gia }; }), giam: 0, giamPct: true, vat: 0, thu: 0, lsThu: [], kho: "giu", px: "", gc: gc || "",
    giao: { tt: "cho", ngay: giao.ngay || "", dc: giao.dc || dc || "", nhan: giao.nhan || "", sdt: giao.sdt || sdt || "", gc: giao.gc || "" } };
  const sdtDl = {}; dlDs_().forEach(function (x) { const s = sdt9_(x.sdt); if (s.length === 9) sdtDl[s] = x.ma; });
  const s9 = sdt9_(sdt); if (s9.length === 9 && sdtDl[s9]) o.dl = sdtDl[s9];
  dbGhi_(o);
  return o.so;
}
// Đồng bộ trạng thái đơn NV (Thị trường › Đã giao / Huỷ / mở lại) sang sổ đơn. Gọi khi đang giữ khoá.
function dbTheoNV_(so, tt, nguoi) {
  const o = dbTim_(so);
  if (!o) return;
  if (tt === "huy") {
    if (o.kho === "tru") throw new Error("Đơn " + so + " đã thu đủ tiền và trừ kho, không huỷ được");
    o.kho = "huy"; o.giao = Object.assign(o.giao || {}, { tt: "huy" });
  } else if (tt === "giao") {
    if (o.kho === "huy") o.kho = "giu";
    o.giao = Object.assign(o.giao || {}, { tt: "xong", luc: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm"), nguoi: nguoi || "" });
  } else {
    if (o.kho === "huy") o.kho = "giu";
    o.giao = Object.assign(o.giao || {}, { tt: "cho" });
  }
  dbTruKho_(o, nguoi);
  dbGhi_(o);
}
// Phiếu xuất cũ (công cụ kho, đơn NV trước bản 84, xuất công trình) — không gồm phiếu do sổ đơn tạo
function pxDs_() {
  const sk = sheet_("PhieuKho", HEAD_PK), n = sk.getLastRow(), tz = Session.getScriptTimeZone(), co = {}, ds = [];
  (n < 2 ? [] : sk.getRange(2, 1, n - 1, HEAD_PK.length).getValues()).forEach(function (r) {
    const p = json_(r[12]);
    if (!p || p.loai !== "xuat" || !p.so || co[p.so] || p.don) return;
    co[p.so] = 1;
    ds.push({ so: String(p.so), ngay: banNgay_(p.ngay || r[2], tz), khach: String(p.doiTac || r[3] || ""), sdt: String(p.sdt || ""), dl: String(p.dl || ""),
      dong: (p.dong || []).map(function (x) { return { ma: String(x.ma), sl: +x.sl || 0, gia: +x.gia || 0 }; }), giam: +p.giam || 0, giamPct: !!p.giamPct, vat: +p.vat || 0,
      tong: tienPhieu_(p), thu: +p.daThu || 0, giao: null, nv: String(p.nvPhieu || ""), nguoi: String(p.nguoi || ""), kho: "tru", phieu: 1,
      nguon: /^nv-/.test(String(p.id || "")) ? "nv" : "kho", noiBo: !!p.noiBo, ct: String(p.ct || ""), gc: String(p.ghiChu || ""), lsThu: [] });
  });
  return ds;
}
// Sửa JSON 1 phiếu xuất cũ (ghi thu cho phiếu lập ở công cụ kho). Gọi khi đang giữ khoá.
function pxSua_(so, fn) {
  const sk = sheet_("PhieuKho", HEAD_PK), n = sk.getLastRow(), v = n < 2 ? [] : sk.getRange(2, 1, n - 1, 13).getValues();
  for (let a = 0; a < v.length; a++) {
    if (String(v[a][0]) === String(so) && v[a][12]) { const ph = json_(v[a][12]) || {}; fn(ph); sk.getRange(a + 2, 13).setValue(JSON.stringify(ph)); return ph; }
  }
  throw new Error("Không thấy phiếu " + so);
}
const sdt9_ = function (s) { return String(s || "").replace(/\D/g, "").slice(-9); };
function banKhoaKhach_(p, dlTheoSdt) {
  if (p.dl) return "dl:" + p.dl;
  const s = sdt9_(p.sdt);
  if (s.length === 9) return dlTheoSdt[s] ? "dl:" + dlTheoSdt[s] : "s:" + s;
  return "t:" + String(p.khach || "").trim().toLowerCase();
}
function ghKhoa_() {
  const pr = PropertiesService.getScriptProperties();
  let k = pr.getProperty("KHOA_GH");
  if (!k) { k = Utilities.getUuid().replace(/-/g, "").slice(0, 16); pr.setProperty("KHOA_GH", k); }
  return k;
}
function banXem_() {
  const tz = Session.getScriptTimeZone(), don = dbDs_().map(function (o) {
    return { so: o.so, ngay: o.ngay, khach: o.khach, sdt: o.sdt || "", dl: o.dl || "", dong: (o.dong || []).map(function (x) { return { ma: x.ma, sl: +x.sl || 0, gia: +x.gia || 0 }; }), giam: +o.giam || 0, giamPct: !!o.giamPct, vat: +o.vat || 0,
      tong: tienPhieu_(o), thu: +o.thu || 0, giao: o.giao || null, nv: o.nv || "", nguoi: o.nguoi || "", kho: o.kho, px: o.px || "", nguon: o.nguon || "ban", nvId: o.nvId || "", gc: o.gc || "", lsThu: (o.lsThu || []).slice(-10), ngayTru: o.ngayTru || "" };
  });
  return { dl: dlDs_().map(function (x) { x.cs = x.cs.slice(-15); return x; }), px: don.concat(pxDs_()), cap: DL_CAP, linkGH: goc_() + "gh=" + ghKhoa_(), homNay: Utilities.formatDate(new Date(), tz, "yyyy-MM-dd") };
}
// Đơn chờ giao cho trang người giao hàng
function ghCho_() {
  return dbDs_().filter(function (o) { return o.giao && o.giao.tt === "cho" && o.kho !== "huy"; }).map(function (o) {
    return { id: o.so, nguon: o.nguon || "ban", khach: o.khach, sdt: o.giao.sdt || o.sdt, dc: o.giao.dc || "", nhan: o.giao.nhan || "", ngay: o.giao.ngay || "", gc: o.giao.gc || o.gc || "", nv: o.nvTen || "",
      hang: o.dong.map(function (x) { return { ma: x.ma, ten: x.ten, sl: x.sl, dv: x.dv }; }), tong: tienPhieu_(o), con: Math.max(0, tienPhieu_(o) - (+o.thu || 0)), lat: 0, lng: 0 };
  });
}
// Đánh dấu đã giao (+ thu tiền) — trang quản lý và trang người giao hàng. Gọi khi đang giữ khoá.
function ghXong_(g, nguoi) {
  const o = dbTim_(g.id);
  if (!o) throw new Error("Không thấy đơn " + g.id);
  if (!o.giao || o.giao.tt !== "cho" || o.kho === "huy") throw new Error("Đơn này đã được xử lý rồi");
  const now = new Date(), tz = Session.getScriptTimeZone();
  let anh = "";
  const m = String(g.anh || "").match(/^data:image\/(jpeg|png);base64,(.+)$/);
  if (m && m[2].length < 4000000) {
    const pr = PropertiesService.getScriptProperties();
    let f = null;
    try { f = pr.getProperty("ANH_GH_ID") ? DriveApp.getFolderById(pr.getProperty("ANH_GH_ID")) : null; } catch (x) { f = null; }
    if (!f) { f = DriveApp.createFolder("VIEGREEN - Ảnh giao hàng"); pr.setProperty("ANH_GH_ID", f.getId()); }
    anh = f.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), "image/" + m[1], Utilities.formatDate(now, tz, "yyMMdd-HHmm") + " " + o.so + ".jpg")).getId();
  }
  o.giao = Object.assign(o.giao, { tt: "xong", luc: Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm"), nguoi: String(nguoi || "").slice(0, 60), anh: anh });
  if (g.cach !== "no") dbThu_(o, g.thu, g.cach, nguoi); else dbTruKho_(o, nguoi);
  dbGhi_(o);
  if (o.nguon === "nv" && o.nvId) {   // đồng bộ trạng thái phiếu NV
    const sh = sheet_("PhieuNV", HEAD_PNV), i = timDong_(sh, o.nvId);
    if (i > 1) { sh.getRange(i, 18).setValue("giao"); sh.getRange(i, 20).setValue(now); }
  }
  return o.so;
}
// PUBLIC (trang quản lý). viec: don | giao | huy | thuPhieu | thuKhach | xuatCT | dl | cs
function qlBan(k, viec, g) {
  const toi = qlKt_(k);
  g = g || {};
  const nguoi = String((toi && (toi.hien || toi.ten)) || ""), lock = LockService.getScriptLock();
  let so = "";
  lock.waitLock(20000);
  try {
    const tz = Session.getScriptTimeZone(), now = new Date();
    if (viec === "don") {
      const dsDL = dlDs_();
      let dl = g.dl ? dsDL.filter(function (x) { return x.ma === String(g.dl); })[0] : null;
      const khach = dl ? dl.ten : String(g.khach || "").trim().slice(0, 120);
      if (!khach) throw new Error("Chọn đại lý hoặc nhập tên khách");
      const hh = banHH_();
      const dong = (Array.isArray(g.dong) ? g.dong : []).map(function (x) { const h = hh[String(x.ma || "")] || []; return { ma: String(x.ma || ""), ten: String(h[1] || ""), dv: String(h[3] || ""), sl: Math.max(0, +x.sl || 0), gia: Math.max(0, Math.round(+x.gia || 0)) }; })
        .filter(function (x) { return x.sl > 0 && hh[x.ma]; }).slice(0, 50);
      if (!dong.length) throw new Error("Chọn ít nhất 1 mặt hàng và số lượng");
      const sdt = String(dl ? (dl.sdt || g.sdt || "") : g.sdt || "").slice(0, 30);
      if (!dl && g.luuDL) dl = dlLuu_({ ten: khach, sdt: sdt, dc: String(g.dc || ""), cap: DL_CAP[2], chuKy: 14 });
      const gi = g.giao || {}, canGiao = gi.can !== false;
      const o = { so: dbSoMoi_(now), ngay: Utilities.formatDate(now, tz, "yyyy-MM-dd"), khach: khach, sdt: sdt, dl: dl ? dl.ma : "", nguon: "ban", nguoi: nguoi, dong: dong,
        giam: Math.max(0, Math.min(50, +g.ck || 0)), giamPct: true, vat: 0, thu: 0, lsThu: [], kho: "giu", px: "", gc: String(g.gc || "").slice(0, 300),
        giao: canGiao ? { tt: "cho", ngay: String(gi.ngay || "").slice(0, 10), dc: String(gi.dc || g.dc || (dl && dl.dc) || "").slice(0, 200), nhan: String(gi.nhan || "").slice(0, 80), sdt: String(gi.sdt || sdt).slice(0, 30), gc: String(gi.gc || "").slice(0, 200) }
          : { tt: "xong", luc: Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm"), nguoi: nguoi, tai: 1 } };
      if (canGiao && !o.giao.dc) throw new Error("Nhập địa chỉ giao hàng (hoặc chọn Khách lấy luôn)");
      const tong = tienPhieu_(o);
      if (dl && dl.hanMuc > 0 && !g.vuot) {   // hạn mức nợ: mọi đơn chưa thu đủ của đại lý + đơn này
        const sdtDl = {}; dsDL.forEach(function (x) { const s = sdt9_(x.sdt); if (s.length === 9) sdtDl[s] = x.ma; });
        const no = banXem_().px.filter(function (p) { return !p.noiBo && p.kho !== "huy" && banKhoaKhach_(p, sdtDl) === "dl:" + dl.ma; }).reduce(function (s, p) { return s + Math.max(0, p.tong - p.thu); }, 0);
        const sau = no + tong - Math.max(0, +g.thu || 0);
        if (sau > dl.hanMuc) throw new Error("VUOT_HAN_MUC|" + no + "|" + dl.hanMuc + "|" + sau);
      }
      if (+g.thu > 0 && g.cach !== "no") dbThu_(o, g.thu, g.cach, nguoi); else dbTruKho_(o, nguoi);
      dbGhi_(o); so = o.so;
    } else if (viec === "giao") {
      so = ghXong_(g, nguoi);
    } else if (viec === "huy") {
      const o = dbTim_(g.id);
      if (!o) throw new Error("Không thấy đơn " + g.id);
      if (o.kho === "tru" || (+o.thu || 0) > 0) throw new Error("Đơn đã thu tiền, không huỷ được.");
      o.kho = "huy"; o.giao = Object.assign(o.giao || {}, { tt: "huy" });
      dbGhi_(o);
      if (o.nguon === "nv" && o.nvId) { const sh = sheet_("PhieuNV", HEAD_PNV), i = timDong_(sh, o.nvId); if (i > 1) { sh.getRange(i, 18).setValue("huy"); sh.getRange(i, 20).setValue(now); } }
    } else if (viec === "thuPhieu") {
      const o = dbTim_(g.so);
      if (o) { if (o.kho === "huy") throw new Error("Đơn đã huỷ"); dbThu_(o, g.tien, g.cach, nguoi); dbGhi_(o); }
      else pxSua_(g.so, function (ph) { const t = Math.min(Math.round(+g.tien || 0), Math.max(0, tienPhieu_(ph) - (+ph.daThu || 0))); ph.daThu = (+ph.daThu || 0) + t; ph.ngayThu = Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm"); });
    } else if (viec === "thuKhach") {   // chia tiền khách trả vào các đơn còn nợ (đã giao / lấy tại chỗ), đơn cũ trước
      let con = Math.round(+g.tien || 0);
      if (con <= 0) throw new Error("Số tiền không hợp lệ");
      const sdtDl = {}; dlDs_().forEach(function (x) { const s = sdt9_(x.sdt); if (s.length === 9) sdtDl[s] = x.ma; });
      banXem_().px.filter(function (p) { return !p.noiBo && p.kho !== "huy" && (p.phieu || (p.giao && p.giao.tt === "xong")) && p.tong > p.thu && banKhoaKhach_(p, sdtDl) === String(g.key); })
        .sort(function (a, b) { return a.ngay < b.ngay ? -1 : 1; }).forEach(function (p) {
          if (con <= 0) return;
          const t = Math.min(con, p.tong - p.thu);
          if (p.phieu) pxSua_(p.so, function (ph) { ph.daThu = (+ph.daThu || 0) + t; ph.ngayThu = Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm"); });
          else { const o = dbTim_(p.so); dbThu_(o, t, g.cach, nguoi); dbGhi_(o); }
          con -= t;
        });
      if (con > 0) so = "du:" + con;
    } else if (viec === "xuatCT") {   // hoá chất / vật tư mang đi công trình: trừ kho ngay, giá 0 (không công nợ, không doanh số)
      const sb = sheet_("BaoGia", HEAD_BG), ib = timDong_(sb, g.so);
      if (ib < 2) throw new Error("Chọn công trình");
      const khachCT = String(sb.getRange(ib, 3).getValue()), hh = banHH_();
      const dong = (Array.isArray(g.dong) ? g.dong : []).map(function (x) { return { ma: String(x.ma || ""), sl: Math.max(0, +x.sl || 0), gia: 0 }; }).filter(function (x) { return x.sl > 0 && hh[x.ma]; }).slice(0, 50);
      if (!dong.length) throw new Error("Chọn ít nhất 1 mặt hàng và số lượng");
      const sk = sheet_("PhieuKho", HEAD_PK);
      so = pxSoMoi_(sk, now);
      const ph = { id: "ct-" + Utilities.getUuid().slice(0, 8), loai: "xuat", so: so, ngay: Utilities.formatDate(now, tz, "yyyy-MM-dd"), doiTac: "Công trình " + g.so + " – " + khachCT, sdt: "", nguoi: nguoi,
        chungTu: String(g.so), ghiChu: String(g.gc || "").slice(0, 300), dong: dong, giam: 0, giamPct: false, vat: 0, luc: now.getTime(), daThu: 0, noiBo: 1, ct: String(g.so) };
      const rows = dong.map(function (x, j) { const h = hh[x.ma];
        return [so, "Xuất", ph.ngay, ph.doiTac, x.ma, h[1] || "", h[3] || "", x.sl, 0, 0, "Dùng cho công trình " + g.so + (ph.ghiChu ? " · " + ph.ghiChu : ""), now, j === 0 ? JSON.stringify(ph) : ""]; });
      const r0 = sk.getLastRow() + 1;
      sk.getRange(r0, 3, rows.length, 1).setNumberFormat("@");
      sk.getRange(r0, 1, rows.length, HEAD_PK.length).setValues(rows);
    } else if (viec === "dl") {
      so = dlLuu_(g).ma;
    } else if (viec === "cs") {
      const sh = sheet_("DaiLy", HEAD_DL), i = timDong_(sh, g.ma);
      if (i < 2) throw new Error("Không thấy đại lý");
      const ds = json_(sh.getRange(i, 15).getValue()) || [];
      ds.push({ ngay: Utilities.formatDate(now, tz, "yyyy-MM-dd"), luc: Utilities.formatDate(now, tz, "HH:mm"), cach: String(g.cach || "goi").slice(0, 10), nd: String(g.nd || "").slice(0, 300), hen: String(g.hen || "").slice(0, 10), nguoi: nguoi });
      sh.getRange(i, 15).setValue(JSON.stringify(ds.slice(-60)));
      sh.getRange(i, 14).setValue(now);
    } else throw new Error("Thao tác không hợp lệ");
  } finally { lock.releaseLock(); }
  return '{"so":' + JSON.stringify(so) + ',"d":' + qlDuLieu(k) + "}";
}
function dlLuu_(g) {
  const sh = sheet_("DaiLy", HEAD_DL), ten = String(g.ten || "").trim().slice(0, 120);
  if (!ten) throw new Error("Nhập tên đại lý / khách");
  let i = g.ma ? timDong_(sh, g.ma) : -1, ma = String(g.ma || "");
  if (i < 2) {
    const n = sh.getLastRow(), so = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return +String(r[0]).replace(/\D/g, "") || 0; });
    i = n + 1; ma = "DL" + String(Math.max.apply(null, [0].concat(so)) + 1).padStart(3, "0");
    sh.getRange(i, 1).setValue(ma);
    sh.getRange(i, 15).setValue("[]");
  }
  sh.getRange(i, 4).setNumberFormat("@");
  const cap = DL_CAP.indexOf(g.cap) >= 0 ? g.cap : DL_CAP[2];
  sh.getRange(i, 2, 1, 13).setValues([[ten, String(g.lh || "").slice(0, 80), String(g.sdt || "").slice(0, 30), String(g.dc || "").slice(0, 200), cap, Math.max(0, Math.round(+g.hanMuc || 0)),
    g.hanTT === "" || g.hanTT === undefined || g.hanTT === null ? "" : Math.max(0, Math.round(+g.hanTT || 0)), Math.max(0, Math.round(+g.chuKy || 0)), Math.max(0, Math.min(50, +g.ck || 0)),
    String(g.nv || "").slice(0, 60), String(g.gc || "").slice(0, 300), g.tt === "ngung" ? "Ngừng" : "Đang mua", new Date()]]);
  return { ma: ma, ten: ten, sdt: String(g.sdt || ""), dc: String(g.dc || ""), ck: +g.ck || 0, hanMuc: +g.hanMuc || 0 };
}
// ---- Trang người giao hàng (?gh=KHOA_GH) ----
function trangGH_(p) {
  if (String(p.gh) !== ghKhoa_()) return trangLoi_("Link giao hàng không đúng hoặc đã đổi. Xin link mới từ quản lý.", "Link không đúng");
  const t = HtmlService.createTemplate(GH_HTML_);
  t.duLieu = JSON.stringify({ k: String(p.gh), cty: String(qlCfg_().tencty || "VIEGREEN"), logo: qlFavicon_() });
  return ganFavicon_(t.evaluate().setTitle("VIEGREEN · Giao hàng").addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL));
}
function ghKt_(k) { if (String(k) !== ghKhoa_()) throw new Error("Link giao hàng không đúng, xin link mới từ quản lý"); }
// PUBLIC: trang giao hàng
function ghDs(k) {
  ghKt_(k);
  const tz = Session.getScriptTimeZone(), hn = Utilities.formatDate(new Date(), tz, "dd/MM/yyyy"), hh = banHH_();
  const ten = function (x) { const h = hh[x.ma] || []; return { ten: x.ten || String(h[1] || x.ma), sl: x.sl, dv: x.dv || String(h[3] || "") }; };
  const cho = ghCho_().map(function (o) { o.hang = o.hang.map(ten); return o; });
  const xong = dbDs_().filter(function (o) { return o.giao && o.giao.tt === "xong" && !o.giao.tai && String(o.giao.luc || "").slice(0, 10) === hn; })
    .map(function (o) { return { id: o.so, khach: o.khach, dc: o.giao.dc || "", luc: String(o.giao.luc).slice(11), nguoi: o.giao.nguoi || "", tong: tienPhieu_(o), thu: +o.thu || 0 }; });
  return JSON.stringify({ cho: cho, xong: xong, homNay: Utilities.formatDate(new Date(), tz, "yyyy-MM-dd") });
}
// PUBLIC: trang giao hàng — g {id, thu, cach: tm|ck|no, anh, nguoi}
function ghXong(k, g) {
  ghKt_(k);
  g = g || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { ghXong_(g, String(g.nguoi || "Người giao hàng")); } finally { lock.releaseLock(); }
  skGhi_("giao", String(g.nguoi || "Người giao hàng") + " đã giao " + String(g.so || g.id || "đơn hàng") + (+g.thu ? " · thu " + (+g.thu).toLocaleString("vi-VN") + " đ" : ""), String(g.nguoi || ""), "ban", String(g.so || g.id || ""));
  return ghDs(k);
}


// ===== PHÂN QUYỀN + NHẬT KÝ THAO TÁC (20/11/2026) =====
// Quyền: chu (Chủ) · ql (Quản lý / thư ký) · kt (Kế toán: xem tất cả, chỉ ghi thu tiền + bán hàng / công nợ) · xem (Chỉ xem)
const VT_TEN_ = { chu: "Chủ", ql: "Quản lý / thư ký", kt: "Kế toán", xem: "Chỉ xem" };
const QL_DOC_ = { qlPhieuViec: 1, qlBaiDs: 1, qlBaiAnh: 1, qlDuLieu: 1, qlDuLieuNhanh: 1, qlAnhNV: 1, qlNvHanhTrinh: 1, qlNvViTri: 1, qlBanDo: 1, qlNhatKy: 1, qlSuKien: 1 };   // chỉ đọc: không ghi nhật ký, quyền nào cũng dùng được
const QL_KT_ = { qlThuPhieu: 1, qlBan: 1, qlQuy: 1, qlCapNhat: { thu: 1, goi: 1 }, qlTaiKhoan: { doiMK: 1, thoatKhac: 1 } };
const QL_VIEC_ = { qlCapNhat: "Báo giá", qlLuuCaiDat: "Cài đặt", qlMay: "Máy móc", qlNV: "Nhân viên thị trường", qlThuPhieu: "Thu tiền phiếu xuất", qlYC: "Yêu cầu báo giá",
  qlChienDich: "Chiến dịch", qlPhieu: "Phiếu giảm giá", qlCT: "Người đi công trình", qlMau: "Mẫu báo giá", qlHopDong: "Hợp đồng", qlBaoCao: "Báo cáo tháng",
  qlTaiKhoan: "Tài khoản", qlBan: "Bán hàng", qlBaiQuyet: "Duyệt bài Fanpage", qlDatViTri: "Vị trí khách", qlXuat: "Xuất Google Sheets", qlQuy: "Sổ quỹ", qlKho: "Kho (quét QR)" };
const HEAD_NKQL = ["Lúc", "Tài khoản", "Tên", "Việc", "Chi tiết"];
function qlKt_(k) {
  const u = qlTim_(k); if (!u) throw new Error("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại");
  if (QL_NOI_BO) return u;
  let ten = "", a = [];
  try { const c = qlKt_.caller; if (c) { ten = c.name || ""; a = Array.prototype.slice.call(c.arguments || []); } } catch (e) {}
  if (!ten) { try { const m = String(new Error().stack || "").split("\n")[2]; ten = ((m || "").match(/at (\w+)/) || [])[1] || ""; } catch (e) {} }
  if (QL_DOC_[ten]) { if (!Object.keys(DLP_DA_).length) DLP_CHI_DOC_ = true; return u; }
  const viec = ten === "qlCapNhat" ? String(a[2] || "") : (typeof a[1] === "string" && /^[a-zA-Z]{2,15}$/.test(a[1]) ? a[1] : "");
  if (u.vt === "xem" && !(ten === "qlTaiKhoan" && (viec === "doiMK" || viec === "thoatKhac")))
    throw new Error("Tài khoản “Chỉ xem” không sửa được dữ liệu. Nhờ chủ đổi quyền nếu cần.");
  if (u.vt === "kt") {
    const q = QL_KT_[ten];
    if (!q || (typeof q === "object" && !q[viec])) throw new Error("Quyền Kế toán chỉ ghi được thu tiền, bán hàng và công nợ. Việc này cần tài khoản Quản lý hoặc Chủ.");
  }
  nkQlGhi_(u, ten, viec, a);
  return u;
}
function nkQlGhi_(u, ten, viec, a) {
  try {
    const an = function (key, v) { if (/^(mk|mk2|cu|moi|pin|matKhau)$/i.test(key)) return "***"; if (typeof v === "string" && v.length > 160) return v.slice(0, 50) + "…"; return v; };
    const ct = a.slice(1).filter(function (x, i) { return !(i === 0 && x === viec && ten !== "qlCapNhat"); }).map(function (x) {
      return x && typeof x === "object" ? JSON.stringify(x, an) : String(x == null ? "" : x);
    }).join(" · ").slice(0, 400);
    sheet_("NhatKyQL", HEAD_NKQL).appendRow([new Date(), u.ten, u.hien || u.ten, (QL_VIEC_[ten] || ten) + (viec ? " · " + viec : ""), ct]);
  } catch (e) { Logger.log("Nhật ký QL: " + e); }
}
// PUBLIC: chủ xem 300 thao tác gần nhất
function qlNhatKy(k) {
  const u = qlKt_(k); if (u.vt !== "chu") throw new Error("Chỉ tài khoản chủ xem được nhật ký thao tác");
  const sh = sheet_("NhatKyQL", HEAD_NKQL), n = sh.getLastRow(); if (n < 2) return "[]";
  const tu = Math.max(2, n - 299), tz = Session.getScriptTimeZone();
  return JSON.stringify(sh.getRange(tu, 1, n - tu + 1, 5).getValues().reverse().map(function (r) {
    return { luc: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, "dd/MM/yyyy HH:mm") : String(r[0]), ten: String(r[1]), hien: String(r[2]), viec: String(r[3]), ct: String(r[4]) };
  }));
}

// ===== XUẤT BẢNG RA GOOGLE SHEETS (20/11/2026): tạo file mới trong thư mục "VIEGREEN - Xuất báo cáo", trả link (từ đó tải Excel / PDF) =====
function thuMucXuat_() {
  const P = PropertiesService.getScriptProperties(), id = P.getProperty("XUAT_ID");
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder("VIEGREEN - Xuất báo cáo"); P.setProperty("XUAT_ID", f.getId()); return f;
}
// PUBLIC: quyền nào cũng xuất được (có ghi nhật ký)
function qlXuat(k, ten, cot, dong) {
  const u = qlTim_(k); if (!u) throw new Error("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại");
  ten = String(ten || "Bảng").replace(/[\[\]*?:\/\\]/g, " ").trim().slice(0, 80) || "Bảng";
  cot = (Array.isArray(cot) ? cot : []).slice(0, 40).map(function (c) { return String(c).slice(0, 80); });
  dong = (Array.isArray(dong) ? dong : []).slice(0, 20000);
  if (!cot.length) throw new Error("Bảng trống");
  const tz = Session.getScriptTimeZone(), n = cot.length;
  const so = cot.map(function (c, i) { return dong.length > 0 && dong.every(function (r) { const x = (r || [])[i]; return typeof x === "number" || x === "" || x == null; }) && dong.some(function (r) { return typeof (r || [])[i] === "number"; }); });
  const v = dong.map(function (r) { r = Array.isArray(r) ? r : []; return cot.map(function (c, i) {
    const x = r[i]; if (x == null) return ""; if (typeof x === "number") return isFinite(x) ? x : "";
    const s = String(x).slice(0, 5000); return /^[=+\-@]/.test(s) ? "'" + s : s; }); });
  const ss = SpreadsheetApp.create("VIEGREEN – " + ten + " – " + Utilities.formatDate(new Date(), tz, "dd/MM/yyyy HH:mm"));
  const sh = ss.getSheets()[0]; sh.setName(ten.slice(0, 90));
  sh.getRange(1, 1, 1, n).setValues([cot]).setFontWeight("bold").setBackground("#e2f4ef").setFontColor("#0b4a40");
  if (v.length) {
    so.forEach(function (s, i) { sh.getRange(2, i + 1, v.length, 1).setNumberFormat(s ? "#,##0" : "@"); });
    sh.getRange(2, 1, v.length, n).setValues(v);
  }
  sh.setFrozenRows(1);
  try { sh.autoResizeColumns(1, n); } catch (e) {}
  try { DriveApp.getFileById(ss.getId()).moveTo(thuMucXuat_()); } catch (e) { Logger.log("Chuyển thư mục xuất: " + e); }
  nkQlGhi_(u, "qlXuat", "", [k, ten, v.length + " dòng"]);
  return ss.getUrl();
}

// ===== SỔ SỰ KIỆN CHUNG (21/11/2026): mọi app ghi vào đây, trang quản lý hỏi 45 giây/lần để báo chuông =====
const HEAD_SK = ["Lúc", "Loại", "Nội dung", "Ai", "Đi tới", "Mã"];
function skGhi_(loai, nd, ai, di, ma) {
  try {
    const now = new Date();
    sheet_("SuKien", HEAD_SK).appendRow([now, String(loai), String(nd || "").slice(0, 300), String(ai || "").slice(0, 80), String(di || ""), String(ma || "").slice(0, 60)]);
    CacheService.getScriptCache().put("sk_moi", String(now.getTime()), 21600);
  } catch (e) { Logger.log("Sổ sự kiện: " + e); }
}
// PUBLIC (trang quản lý): tu = mốc mới nhất máy đã có (ms). Không có gì mới thì trả ngay, khỏi đọc sheet.
function qlSuKien(k, tu) {
  qlKt_(k);
  tu = +tu || 0;
  const moi = +CacheService.getScriptCache().get("sk_moi") || 0;
  if (tu && moi && moi <= tu + 5) return JSON.stringify({ moi: tu, ds: null });
  const sh = sheet_("SuKien", HEAD_SK), n = sh.getLastRow();
  if (n < 2) return JSON.stringify({ moi: tu, ds: [] });
  const bd = Math.max(2, n - 59);
  const ds = sh.getRange(bd, 1, n - bd + 1, HEAD_SK.length).getValues().reverse().filter(function (r) { return r[0] instanceof Date; }).map(function (r) {
    return { luc: r[0].getTime(), loai: String(r[1]), nd: String(r[2]), ai: String(r[3]), di: String(r[4]), ma: String(r[5]) };
  });
  return JSON.stringify({ moi: ds.length ? Math.max(tu, ds[0].luc) : tu, ds: ds });
}

// ===== SỔ QUỸ THU CHI (21/11/2026): sheet SoQuy, 2 quỹ tm (tiền mặt) / ck (ngân hàng), số dư đầu kỳ trong CaiDat "quyDauKy" =====
const HEAD_QUY = ["Mã", "Ngày", "Loại", "Quỹ", "Số tiền", "Hạng mục", "Nội dung", "Đối tượng", "Liên kết", "Người ghi", "Lúc ghi"];
function quyDauKy_() {
  const sh = sheet_("CaiDat", HEAD_CD), i = timDong_(sh, "quyDauKy");
  const o = i > 0 ? json_(sh.getRange(i, 2).getValue()) : null;
  return { tm: +(o && o.tm) || 0, ck: +(o && o.ck) || 0, ngay: String((o && o.ngay) || "") };
}
function quyDs_() {
  const sh = sheet_("SoQuy", HEAD_QUY), n = sh.getLastRow(), tz = Session.getScriptTimeZone();
  const f = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "").slice(0, 10); };
  const ds = n < 2 ? [] : sh.getRange(Math.max(2, n - 2999), 1, Math.min(3000, n - 1), HEAD_QUY.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    return { ma: String(r[0]), ngay: f(r[1]), loai: String(r[2]) === "chi" ? "chi" : "thu", quy: String(r[3]) === "ck" ? "ck" : "tm", tien: +r[4] || 0, hm: String(r[5] || ""), nd: String(r[6] || ""), dt: String(r[7] || ""), lk: String(r[8] || ""), ai: String(r[9] || "") };
  });
  return { ds: ds, dauKy: quyDauKy_() };
}
// PUBLIC: viec "them" {loai, quy, ngay, tien, hm, nd, dt, lk} | "xoa" {ma} | "dauKy" {tm, ck, ngay}
function qlQuy(k, viec, g) {
  const u = qlKt_(k); g = g || {};
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_("SoQuy", HEAD_QUY), tz = Session.getScriptTimeZone(), now = new Date();
    if (viec === "them") {
      const tien = Math.round(+g.tien || 0);
      if (!(tien > 0) || tien > 1e11) throw new Error("Số tiền chưa đúng");
      const ngay = /^\d{4}-\d{2}-\d{2}$/.test(String(g.ngay || "")) ? String(g.ngay) : Utilities.formatDate(now, tz, "yyyy-MM-dd");
      const ma = "Q-" + Utilities.formatDate(now, tz, "yyMMdd-HHmmss") + "-" + Math.floor(Math.random() * 90 + 10);
      const i = sh.getLastRow() + 1;
      sh.getRange(i, 1, 1, 2).setNumberFormat("@");
      sh.getRange(i, 1, 1, HEAD_QUY.length).setValues([[ma, ngay, g.loai === "chi" ? "chi" : "thu", g.quy === "ck" ? "ck" : "tm", tien, String(g.hm || "").slice(0, 60), String(g.nd || "").slice(0, 300), String(g.dt || "").slice(0, 120), String(g.lk || "").slice(0, 60), u.hien || u.ten, now]]);
    } else if (viec === "xoa") {
      const i = timDong_(sh, String(g.ma || "")); if (i < 2) throw new Error("Không thấy phiếu");
      sh.deleteRow(i);
    } else if (viec === "dauKy") {
      const sc = sheet_("CaiDat", HEAD_CD), j = timDong_(sc, "quyDauKy");
      const row = ["quyDauKy", JSON.stringify({ tm: Math.round(+g.tm || 0), ck: Math.round(+g.ck || 0), ngay: /^\d{4}-\d{2}-\d{2}$/.test(String(g.ngay || "")) ? String(g.ngay) : "" }), now];
      if (j > 0) sc.getRange(j, 1, 1, 3).setValues([row]); else sc.appendRow(row);
    } else throw new Error("Việc lạ");
  } finally { lock.releaseLock(); }
  return qlDuLieu(k);
}

// ===== VIỆC CHUẨN TẠI CÔNG TRÌNH (21/11/2026): lấy từ cài đặt trang báo giá (cfg.hm[].viec + cfg.viecChung, mỗi dòng 1 việc) =====
function viecCfg_() {
  const sh = sheet_("CaiDat", HEAD_CD), i = timDong_(sh, "cfg");
  let c = null; try { c = i > 0 ? JSON.parse(sh.getRange(i, 2).getValue()) : null; } catch (e) { c = null; }
  const tach = function (s) { return String(s || "").split(/\r?\n/).map(function (x) { return x.replace(/^[\s\-•*·]+/, "").trim(); }).filter(String).slice(0, 40); };
  return { hm: ((c && c.hm) || []).map(function (h) { return { ten: String(h.ten || ""), ds: tach(h.viec), dv: String(h.dv || "m²"), moTa: String(h.moTa || "") }; }), chung: tach(c && c.viecChung) };
}
// Nhóm việc của 1 báo giá: [{nhom, ds:[{id, t}]}]; id theo tên nhóm + nội dung (đổi thứ tự không mất dấu tick)
function viecBG_(st, vc) {
  const nhom = {}, thu = [];
  ((st && st.lines) || []).forEach(function (l) {
    if (!l || l.hm === "tu" || !(+l.dt > 0)) return;
    let h = vc.hm[+l.hm];
    if (l.ten && (!h || h.ten !== String(l.ten))) h = vc.hm.filter(function (x) { return x.ten === String(l.ten); })[0] || null;   // tên lệch (hạng mục đã đổi chỗ / xoá): chỉ nhận đúng tên, không lấy nhầm hạng mục cùng số thứ tự
    if (!h || !h.ds.length || nhom[h.ten]) return;
    nhom[h.ten] = 1; thu.push({ nhom: h.ten, ds: h.ds });
  });
  if (vc.chung.length) thu.push({ nhom: "Việc chung", ds: vc.chung });
  return thu.map(function (g) { return { nhom: g.nhom, ds: g.ds.map(function (t) { return { id: (chuan_(g.nhom).slice(0, 30) + "|" + chuan_(t).slice(0, 60)), t: t }; }) }; });
}
function viecCon_(ck, da) {
  let n = 0; (ck || []).forEach(function (g) { g.ds.forEach(function (v) { if (!(da && da[v.id])) n++; }); }); return n;
}
// Dấu tick lưu riêng sheet ViecCT (1 dòng / công trình) để lưu lại báo giá không làm mất
const HEAD_VCT = ["Số", "Đã làm", "Cập nhật"];
function ckTatCa_() {
  const sh = sheet_("ViecCT", HEAD_VCT), n = sh.getLastRow(), o = {};
  if (n > 1) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r) { if (r[0]) o[String(r[0])] = json_(r[1]) || {}; });
  return o;
}
function ckGhi_(so, id, on, ten) {
  const sh = sheet_("ViecCT", HEAD_VCT), i = timDong_(sh, so);
  const da = i > 1 ? (json_(sh.getRange(i, 2).getValue()) || {}) : {};
  if (on) da[id] = { ai: ten, luc: Date.now() }; else delete da[id];
  const row = [so, JSON.stringify(da), new Date()];
  if (i > 1) sh.getRange(i, 1, 1, 3).setValues([row]); else { sh.getRange(sh.getLastRow() + 1, 1).setNumberFormat("@"); sh.appendRow(row); }
  return da;
}
// PUBLIC (chỉ đọc): dữ liệu in phiếu việc ở app chính
function qlPhieuViec(k, so) {
  qlKt_(k);
  const sh = sheet_("BaoGia", HEAD_BG), i = timDong_(sh, String(so));
  if (i < 2) throw new Error("Không thấy công trình " + so);
  const r = sh.getRange(i, 1, 1, HEAD_BG.length).getValues()[0], st = json_(r[13]) || {}, vc = viecCfg_();
  const hm = ((st && st.lines) || []).filter(function (l) { return l && (+l.dt > 0); }).map(function (l) {
    if (l.hm === "tu") return { ten: String(l.ten || "Hạng mục khác"), dt: +l.dt || 0, dv: String(l.dvt || "m²"), moTa: "" };
    let h = vc.hm[+l.hm];
    if (l.ten && (!h || h.ten !== String(l.ten))) h = vc.hm.filter(function (x) { return x.ten === String(l.ten); })[0] || null;   // tên lệch (hạng mục đã đổi chỗ / xoá): chỉ nhận đúng tên, không lấy nhầm hạng mục cùng số thứ tự
    return { ten: String(l.ten || (h && h.ten) || ""), dt: +l.dt || 0, dv: (h && h.dv) || "m²", moTa: (h && h.moTa) || "" };
  });
  return JSON.stringify({ hm: hm, ck: viecBG_(st, vc), ckDa: ckTatCa_()[String(so)] || {} });
}

// ===== QUÉT QR KHO (21/11/2026): nhập / xuất / kiểm kê từ trang quản lý, ghi vào PhieuKho đúng kiểu phiếu của công cụ kho (PN-/PX-yymmdd-NN) =====
function khoGhi_(loai, dong, doiTac, gc, nguoi) {
  const tz = Session.getScriptTimeZone(), now = new Date(), d6 = Utilities.formatDate(now, tz, "yyMMdd");
  const sh = sheet_("PhieuKho", HEAD_PK), n = sh.getLastRow(), dau = (loai === "xuat" ? "PX-" : "PN-") + d6 + "-";
  let k = 0;
  if (n > 1) sh.getRange(2, 1, n - 1, 1).getValues().forEach(function (r) { const s = String(r[0]); if (s.indexOf(dau) === 0) k = Math.max(k, parseInt(s.slice(dau.length), 10) || 0); });
  const so = loai === "xuat" ? pxSoMoi_(sh, now) : dau + (k + 1 < 10 ? "0" : "") + (k + 1);
  const hh = {}, sv = sheet_("HangHoa", HEAD_HH), m = sv.getLastRow();
  if (m > 1) sv.getRange(2, 1, m - 1, 5).getValues().forEach(function (r) { hh[String(r[0])] = r; });
  const ds = dong.filter(function (x) { return hh[x.ma] && x.sl > 0; }).map(function (x) { return { ma: x.ma, sl: x.sl, gia: loai === "xuat" ? 0 : (+hh[x.ma][4] || 0) }; });
  if (!ds.length) return "";
  const ngay = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const ph = { id: "qr" + now.getTime() + Math.floor(Math.random() * 1000), so: so, loai: loai === "xuat" ? "xuat" : "nhap", ngay: ngay, doiTac: String(doiTac || ""), ghiChu: String(gc || "").slice(0, 200), nguoi: String(nguoi || ""), chungTu: "", vat: 0, giam: 0, dong: ds };
  const rows = ds.map(function (x, i) { const h = hh[x.ma];
    return [so, ph.loai === "xuat" ? "Xuất" : "Nhập", ngay, ph.doiTac, x.ma, h[1] || "", h[3] || "", x.sl, x.gia, x.sl * x.gia, ph.ghiChu, now, i === 0 ? JSON.stringify(ph) : ""]; });
  const r0 = sh.getLastRow() + 1;
  sh.getRange(r0, 3, rows.length, 1).setNumberFormat("@");
  sh.getRange(r0, 1, rows.length, HEAD_PK.length).setValues(rows);
  return so;
}
function khoTon_() {
  const sp = sheet_("PhieuKho", HEAD_PK), np = sp.getLastRow(), ton = {};
  if (np > 1) sp.getRange(2, 1, np - 1, 8).getValues().forEach(function (r) { if (r[0]) ton[String(r[4])] = (ton[String(r[4])] || 0) + (String(r[1]) === "Xuất" ? -1 : 1) * (+r[7] || 0); });
  const sh = sheet_("HangHoa", HEAD_HH), nh = sh.getLastRow(), o = {};
  if (nh > 1) sh.getRange(2, 1, nh - 1, 7).getValues().forEach(function (r) { if (r[0]) o[String(r[0])] = (+r[6] || 0) + (ton[String(r[0])] || 0); });
  return o;
}
// PUBLIC: viec "nhap" | "xuat" {dong:[{ma, sl}], gc} | "kk" {dong:[{ma, dem}], gc}: kiểm kê lệch thì lập phiếu nhập (thừa) / xuất (thiếu) ghi chú "Kiểm kê"
function qlKho(k, viec, g) {
  const u = qlKt_(k); g = g || {};
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  const ten = u.hien || u.ten, so = [];
  try {
    const sach = function (a, f) { return (Array.isArray(a) ? a : []).slice(0, 200).map(function (x) { return { ma: String(x.ma || "").slice(0, 40), v: Math.round((+x[f] || 0) * 1000) / 1000 }; }).filter(function (x) { return x.ma; }); };
    if (viec === "nhap" || viec === "xuat") {
      const ds = sach(g.dong, "sl").filter(function (x) { return x.v > 0; }).map(function (x) { return { ma: x.ma, sl: x.v }; });
      if (!ds.length) throw new Error("Chưa có số lượng");
      if (viec === "xuat") { const t = khoTon_(); const thieu = ds.filter(function (x) { return x.sl > (t[x.ma] || 0) + 1e-9; }); if (thieu.length && !g.vanXuat) throw new Error("THIEU_TON|" + thieu.map(function (x) { return x.ma + ":" + (t[x.ma] || 0); }).join(",")); }
      so.push(khoGhi_(viec, ds, "", (viec === "nhap" ? "Nhập" : "Xuất") + " bằng quét QR" + (g.gc ? " · " + g.gc : ""), ten));
    } else if (viec === "kk") {
      const t = khoTon_(), thua = [], thieu = [];
      sach(g.dong, "dem").forEach(function (x) { const l = Math.round((x.v - (t[x.ma] || 0)) * 1000) / 1000; if (l > 0) thua.push({ ma: x.ma, sl: l }); else if (l < 0) thieu.push({ ma: x.ma, sl: -l }); });
      const gc = "Kiểm kê" + (g.gc ? " · " + g.gc : "");
      if (thua.length) so.push(khoGhi_("nhap", thua, "", gc + " (thừa so với sổ)", ten));
      if (thieu.length) so.push(khoGhi_("xuat", thieu, "", gc + " (thiếu so với sổ)", ten));
    } else throw new Error("Việc lạ");
  } finally { lock.releaseLock(); }
  return JSON.stringify({ d: JSON.parse(qlDuLieu(k)), so: so.filter(String) });
}
// ===== BỘ ĐỆM TỪNG PHẦN SỐ LIỆU TRANG QUẢN LÝ (21/11/2026) =====
// Đọc 1 sheet mất 80–260 ms dù ít dòng, trang quản lý đọc ~25 sheet. Mỗi phần số liệu (báo giá, kho, sổ quỹ…) nhớ mình đọc sheet nào;
// lượt chạy nào mở sheet mà không phải lượt chỉ đọc thì sheet đó bị đánh dấu "đã đổi" (sv_<tên> = giờ đổi) -> phần dùng sheet đó tính lại.
// Bấm "Tải lại" trên trang = tính lại hết. Phần nào cũng hết hạn sau 10 phút hoặc khi sang ngày mới.
var DLP_CHI_DOC_ = false, DLP_DOC_ = null, DLP_DA_ = {};
var DLP_TTL_ = 600000, DLP_NONG_ = 30000;
var DLP_PHAN_ = ["bg", "kho", "khach", "tienVe", "wc", "danhGia", "may", "td", "nv", "ban", "yc", "cdich", "khongTin", "mgDung", "phieu", "ct", "nk", "hd", "mau", "quy"];
var DLP_DOC_LENH_ = { anhLay: 1, pdf: 1, dich: 1, thu: 1, maNH: 1, ds: 1, dsKhach: 1, maGiam: 1, dsHang: 1, dsPhieu: 1, docCfg: 1, wcDoc: 1, wcDs: 1 };
function dlpCache_() { return dlpCache_.c || (dlpCache_.c = CacheService.getScriptCache()); }
function dlpCham_(ten) {   // gọi ở đầu sheet_()
  if (DLP_DOC_) DLP_DOC_[ten] = 1;
  if (!DLP_CHI_DOC_ && !DLP_DA_[ten]) { DLP_DA_[ten] = 1; try { dlpCache_().put("sv_" + ten, String(Date.now()), 21600); } catch (e) {} }
}
function dlpBatDau_(moi) {
  const c = dlpCache_();
  if (!DLP_CHI_DOC_) {   // qlDuLieu chạy ngay sau khi ghi: đẩy hết chỗ ghi xuống Sheets rồi đánh dấu lại các sheet vừa ghi
    try { SpreadsheetApp.flush(); } catch (e) {}
    const m = {}, t = String(Date.now()); Object.keys(DLP_DA_).forEach(function (s) { m["sv_" + s] = t; });
    if (Object.keys(m).length) { try { c.putAll(m, 21600); } catch (e) {} }
    DLP_CHI_DOC_ = true;
  }
  const khoa = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd") + "|" + (DANG_THU_ ? 1 : 0);
  const B = { khoa: khoa, P: {}, sv: {}, ghi: {}, dung: 0, tinh: 0 };
  if (moi) return B;
  let cu = {}; try { cu = c.getAll(DLP_PHAN_.map(function (p) { return "dlp_" + p; })) || {}; } catch (e) {}
  const can = {};
  Object.keys(cu).forEach(function (key) { const o = json_(cu[key]); if (o && o.k === khoa && Date.now() - o.t < DLP_TTL_ && o.s) { B.P[key.slice(4)] = o; Object.keys(o.s).forEach(function (s) { can["sv_" + s] = 1; }); } });
  try { B.sv = Object.keys(can).length ? (c.getAll(Object.keys(can)) || {}) : {}; } catch (e) { B.P = {}; }
  return B;
}
function dlpPhan_(B, ten, f, them) {
  const o = B.P[ten];
  if (o && Object.keys(o.s).every(function (s) { return (B.sv["sv_" + s] || "0") === o.s[s]; })) { B.dung++; return o.v; }
  const truoc = DLP_DOC_, bd = Date.now(); DLP_DOC_ = {};
  (them || []).forEach(function (s) { DLP_DOC_[s] = 1; });
  let v, doc;
  try { v = f(); } finally { doc = DLP_DOC_; DLP_DOC_ = truoc; if (truoc) Object.keys(doc).forEach(function (s) { truoc[s] = 1; }); }
  B.tinh++; B.ghi[ten] = { v: v, s: doc, bd: bd };
  return v;
}
function dlpSheet_(B, ten) { const o = B.ghi[ten] || B.P[ten]; return o && o.s ? Object.keys(o.s) : []; }
function dlpLuu_(B) {
  const ten = Object.keys(B.ghi); if (!ten.length) return;
  const c = dlpCache_(), can = {};
  ten.forEach(function (t) { Object.keys(B.ghi[t].s).forEach(function (s) { can["sv_" + s] = 1; }); });
  let sv = {}; try { sv = Object.keys(can).length ? (c.getAll(Object.keys(can)) || {}) : {}; } catch (e) { return; }
  const now = Date.now(), m = {};
  ten.forEach(function (t) {
    const g = B.ghi[t], s = {}; let nong = false;
    // sheet đổi từ 30 giây trước lúc bắt đầu tính trở đi: có thể đang ghi dở -> chưa lưu phần này
    Object.keys(g.s).forEach(function (x) { const v = sv["sv_" + x] || "0"; s[x] = v; if (+v > g.bd - DLP_NONG_) nong = true; });
    if (nong) return;
    const j = JSON.stringify({ k: B.khoa, t: now, s: s, v: g.v });
    if (j.length < 95000) m["dlp_" + t] = j;
  });
  if (Object.keys(m).length) { try { c.putAll(m, 21600); } catch (e) {} }
}
const GH_HTML_ = "<!doctype html>\n<html lang=\"vi\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><base target=\"_top\">\n<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700;800&display=swap\">\n<style>\n*{box-sizing:border-box}\nhtml{background:linear-gradient(180deg,#f8fdfb 0%,#eef8f4 60%,#e7f4ef 100%) fixed;color-scheme:light;min-height:100%}\nbody{margin:0;font-family:\"Be Vietnam Pro\",system-ui,Arial,sans-serif;color:#10201d;font-size:15px}\nheader{position:sticky;top:0;z-index:5;background:rgba(255,255,255,.88);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid #e2ebe7;padding:12px 16px 0}\n.dau{display:flex;align-items:center;gap:10px}\n.dau img{width:36px;height:36px;border-radius:10px}\n.dau h1{font-size:17px;margin:0;font-weight:800;line-height:1.15}\n.dau small{display:block;color:#61736f;font-size:12px;font-weight:600}\n.dau button{margin-left:auto;border:1px solid #d5e3de;background:#fff;border-radius:12px;padding:8px 12px;font:inherit;font-size:13px;font-weight:700;color:#0e7a6b}\n.tab{display:flex;gap:6px;margin-top:10px}\n.tab button{flex:1;border:0;background:none;padding:10px 4px 12px;font:inherit;font-weight:700;color:#61736f;border-bottom:3px solid transparent}\n.tab button.on{color:#0e7a6b;border-color:#0e7a6b}\n.tab b{display:inline-block;min-width:22px;padding:1px 7px;border-radius:11px;background:#0e7a6b;color:#fff;font-size:12px;margin-left:4px}\nmain{max-width:620px;margin:0 auto;padding:14px 14px 90px}\n.nhom{font-size:12.5px;font-weight:800;color:#61736f;text-transform:uppercase;letter-spacing:.04em;margin:18px 4px 8px}\n.nhom.do{color:#c0352b}\n.the{background:#fff;border:1px solid #e2ebe7;border-radius:18px;padding:14px 15px;margin-bottom:12px;box-shadow:0 8px 24px -16px rgba(8,73,63,.35)}\n.the h2{font-size:16px;margin:0 0 2px;font-weight:800}\n.the .dc{color:#3d504b;font-size:14px;margin:4px 0}\n.the .phu{color:#61736f;font-size:13px}\n.hang{margin:10px 0;padding:10px 12px;background:#f4f9f7;border-radius:12px;font-size:14px;line-height:1.55}\n.tien{display:flex;justify-content:space-between;align-items:baseline;margin:6px 0 10px}\n.tien b{font-size:19px;color:#0e7a6b}\n.nut{display:flex;gap:8px;flex-wrap:wrap}\n.nut a,.nut button,.btn{flex:1;min-width:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #d5e3de;background:#fff;color:#10201d;border-radius:12px;padding:11px 8px;font:inherit;font-size:14px;font-weight:700;text-decoration:none;cursor:pointer;white-space:nowrap}\n.chinh{background:linear-gradient(110deg,#0d9488,#10b981 60%,#65a30d)!important;color:#fff!important;border:0!important;box-shadow:0 10px 22px -10px rgba(16,185,129,.7)}\n.trong{text-align:center;color:#61736f;padding:40px 10px}\n.the-nho{display:inline-block;font-size:11.5px;font-weight:700;border-radius:20px;padding:2px 9px;background:#fdf1dc;color:#a35f00;margin-left:6px;vertical-align:2px}\n.hop{position:fixed;inset:0;z-index:20;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,30,26,.45)}\n.hop[hidden]{display:none}\n.tam{background:#fff;width:100%;max-width:620px;border-radius:22px 22px 0 0;padding:18px 16px 22px;max-height:92vh;overflow:auto}\n.tam h3{margin:0 0 4px;font-size:18px}\nlabel{display:block;font-size:13px;font-weight:700;color:#3d504b;margin:14px 0 6px}\ninput[type=number],input[type=text]{width:100%;border:1.5px solid #d5e3de;border-radius:12px;padding:12px;font:inherit;font-size:17px}\n.chon{display:flex;gap:6px}\n.chon button{flex:1;border:1.5px solid #d5e3de;background:#fff;border-radius:12px;padding:11px 4px;font:inherit;font-weight:700;font-size:14px}\n.chon button.on{border-color:#0e7a6b;background:#e2f4ef;color:#0e7a6b}\n.anh{display:flex;align-items:center;gap:10px}\n.anh img{width:64px;height:64px;object-fit:cover;border-radius:10px}\n.loi{color:#c0352b;font-size:14px;margin-top:10px}\n.bao{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#10201d;color:#fff;padding:11px 18px;border-radius:14px;font-weight:700;z-index:30;opacity:0;transition:opacity .25s;pointer-events:none}\n.bao.hien{opacity:1}\n</style></head><body>\n<header><div class=\"dau\"><img id=\"logo\" alt=\"\" hidden><div><h1>Giao hàng</h1><small id=\"cty\"></small></div><button id=\"ten\">Tên tôi</button></div>\n<div class=\"tab\"><button class=\"on\" data-tab=\"cho\">Cần giao <b id=\"dem\">0</b></button><button data-tab=\"xong\">Đã giao hôm nay</button></div></header>\n<main id=\"noi\"><div class=\"trong\">Đang tải…</div></main>\n<div class=\"hop\" id=\"hop\" hidden><div class=\"tam\" id=\"tam\"></div></div>\n<div class=\"bao\" id=\"bao\"></div>\n<script>\n/* Hộp thoại trong app (thay alert / confirm / prompt của trình duyệt) */\nconst hzCss = `.hz-nen{position:fixed;inset:0;background:rgba(6,28,24,.46);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;z-index:2147483000;padding:16px;animation:hzVao .14s ease-out}\n.hz-hop{background:var(--panel,#fff);color:var(--ink,#10201d);border-radius:18px;box-shadow:0 24px 64px rgba(0,0,0,.28);width:100%;max-width:420px;padding:22px 20px 16px;font-family:inherit;font-size:15px;line-height:1.55;animation:hzLen .16s ease-out}\n.hz-tieu{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;margin:0 0 8px}\n.hz-ic{width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none;font-size:16px;background:var(--accent-soft,#e2f4ef);color:var(--accent,#0e7a6b)}\n.hz-hop.nguy .hz-ic{background:var(--bad-soft,#fde7e5);color:var(--bad,#c0352b)}\n.hz-nd{white-space:pre-wrap;word-break:break-word;margin:0 0 16px;color:var(--ink,#10201d)}\n.hz-o{display:block;width:100%;box-sizing:border-box;border:1.5px solid var(--line,#e2ebe7);border-radius:12px;padding:11px 13px;font-family:inherit;font-size:16px;background:var(--panel2,#f6faf8);color:inherit;margin:-4px 0 16px;outline:none}\n.hz-o:focus{border-color:var(--accent,#0e7a6b);box-shadow:0 0 0 3px var(--accent-soft,#e2f4ef)}\n.hz-o.pin{text-align:center;letter-spacing:.55em;font-size:26px;font-weight:700;padding-left:.55em}\n.hz-nut{display:flex;gap:8px;justify-content:flex-end}\n.hz-nut button{font-family:inherit;font-size:15px;font-weight:600;border:0;border-radius:12px;padding:11px 18px;cursor:pointer;min-width:92px}\n.hz-bo{background:var(--panel2,#eef3f1);color:var(--ink,#10201d);box-shadow:inset 0 0 0 1px var(--line,#e2ebe7)}\n.hz-ok{background:var(--accent,#0e7a6b);color:#fff}\n.hz-hop.nguy .hz-ok{background:var(--bad,#c0352b)}\n@media (max-width:520px){.hz-nen{align-items:flex-end;padding:0}.hz-hop{max-width:none;border-radius:20px 20px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom))}.hz-nut button{flex:1;padding:13px}}\n@keyframes hzVao{from{opacity:0}to{opacity:1}}\n@keyframes hzLen{from{transform:translateY(12px);opacity:.6}to{transform:none;opacity:1}}`;\nlet hzHang = Promise.resolve();\nfunction hzMo(nd, kieu, macDinh, tc) {\n  tc = tc || {};\n  const lam = () => new Promise(xong => {\n    if (!document.getElementById(\"hz-css\")) { const st = document.createElement(\"style\"); st.id = \"hz-css\"; st.textContent = hzCss; document.head.appendChild(st); }\n    const chu = String(nd == null ? \"\" : nd);\n    const nguy = kieu === \"hoi\" && /(^|\\s)(xoá|xóa|huỷ|hủy|dừng|bỏ|đăng xuất|kết thúc|chặn)/i.test(chu);\n    const loi = kieu === \"bao\" && /(lỗi|chưa|không|sai|hết hạn|error)/i.test(chu);\n    const nen = document.createElement(\"div\"); nen.className = \"hz-nen\";\n    const hop = document.createElement(\"div\"); hop.className = \"hz-hop\" + (nguy || loi ? \" nguy\" : \"\"); hop.setAttribute(\"role\", \"dialog\"); hop.setAttribute(\"aria-modal\", \"true\");\n    const tieu = document.createElement(\"div\"); tieu.className = \"hz-tieu\";\n    const ic = document.createElement(\"span\"); ic.className = \"hz-ic\"; ic.textContent = kieu === \"nhap\" ? (tc.pin ? \"🔒\" : \"✎\") : (nguy || loi ? \"!\" : (kieu === \"hoi\" ? \"?\" : \"i\"));\n    const tt = document.createElement(\"span\"); tt.textContent = tc.tieu || (kieu === \"nhap\" ? (tc.pin ? \"Mã PIN\" : \"Nhập thông tin\") : (kieu === \"hoi\" ? \"Xác nhận\" : (loi ? \"Chưa được\" : \"Thông báo\")));\n    tieu.append(ic, tt);\n    const p = document.createElement(\"div\"); p.className = \"hz-nd\"; p.textContent = chu;\n    hop.append(tieu, p);\n    let o = null;\n    if (kieu === \"nhap\") {\n      o = document.createElement(\"input\"); o.className = \"hz-o\" + (tc.pin ? \" pin\" : \"\"); o.value = macDinh == null ? \"\" : String(macDinh);\n      if (tc.pin) { o.type = \"password\"; o.inputMode = \"numeric\"; o.autocomplete = \"one-time-code\"; o.maxLength = 8; o.placeholder = \"• • • •\"; }\n      else { o.type = tc.matKhau ? \"password\" : \"text\"; o.autocomplete = \"off\"; }\n      hop.appendChild(o);\n    }\n    const nut = document.createElement(\"div\"); nut.className = \"hz-nut\";\n    const ok = document.createElement(\"button\"); ok.type = \"button\"; ok.className = \"hz-ok\";\n    ok.textContent = tc.nutOk || (kieu === \"bao\" ? \"Đã hiểu\" : (kieu === \"nhap\" ? \"Xong\" : (nguy ? \"Đồng ý\" : \"Đồng ý\")));\n    let bo = null;\n    if (kieu !== \"bao\") { bo = document.createElement(\"button\"); bo.type = \"button\"; bo.className = \"hz-bo\"; bo.textContent = \"Thôi\"; nut.appendChild(bo); }\n    nut.appendChild(ok); hop.appendChild(nut); nen.appendChild(hop);\n    const truoc = document.activeElement;\n    const dong = v => { document.removeEventListener(\"keydown\", phim, true); nen.remove(); try { if (truoc && truoc.focus) truoc.focus(); } catch (x) {} xong(v); };\n    const dongY = () => dong(kieu === \"nhap\" ? o.value : (kieu === \"hoi\" ? true : undefined));\n    const thoi = () => dong(kieu === \"nhap\" ? null : (kieu === \"hoi\" ? false : undefined));\n    const phim = e => { if (e.key === \"Escape\") { e.preventDefault(); e.stopPropagation(); thoi(); } else if (e.key === \"Enter\" && !(document.activeElement && document.activeElement.tagName === \"BUTTON\" && nen.contains(document.activeElement))) { e.preventDefault(); e.stopPropagation(); dongY(); } };\n    document.addEventListener(\"keydown\", phim, true);\n    ok.onclick = dongY; if (bo) bo.onclick = thoi;\n    nen.addEventListener(\"click\", e => { e.stopPropagation(); if (e.target === nen) thoi(); });\n    [\"mousedown\", \"touchstart\", \"input\", \"change\"].forEach(ev => nen.addEventListener(ev, e => e.stopPropagation()));\n    document.body.appendChild(nen);\n    setTimeout(() => { if (o) { o.focus(); o.select(); } else ok.focus(); }, 30);\n  });\n  const vi = hzHang.then(lam); hzHang = vi.catch(() => {}); return vi;\n}\nfunction hzHoi(nd) { return hzMo(nd, \"hoi\"); }\nfunction hzNhap(nd, macDinh, tc) { return hzMo(nd, \"nhap\", macDinh, tc); }\nwindow.alert = function (nd) {   /* \"Đã ...\" (báo xong) -> dải báo nhỏ tự tắt; còn lại -> hộp thoại */\n  const t = String(nd == null ? \"\" : nd);\n  if (/^Đã\\s/.test(t) && t.length < 90 && typeof bao === \"function\") { try { bao(t); return; } catch (x) {} }\n  hzMo(t, \"bao\");\n};\n\nvar CH = {}; try { CH = <?!= duLieu ?>; } catch (e) { CH = {}; }\nvar DS = null, TAB = \"cho\", CHON = null, TEN = \"\";\ntry { TEN = localStorage.getItem(\"vg-gh-ten\") || \"\"; } catch (e) {}\nfunction $(i) { return document.getElementById(i); }\nfunction esc(s) { return String(s == null ? \"\" : s).replace(/[&<>\"']/g, function (c) { return {\"&\": \"&amp;\", \"<\": \"&lt;\", \">\": \"&gt;\", '\"': \"&quot;\", \"'\": \"&#39;\"}[c]; }); }\nfunction dd(n) { return Math.round(+n || 0).toLocaleString(\"vi-VN\") + \" đ\"; }\nfunction ngayVN(s) { var m = String(s || \"\").match(/^(\\d{4})-(\\d\\d)-(\\d\\d)/); return m ? m[3] + \"/\" + m[2] : \"\"; }\nfunction bao(t) { var o = $(\"bao\"); o.textContent = t; o.classList.add(\"hien\"); clearTimeout(bao.h); bao.h = setTimeout(function () { o.classList.remove(\"hien\"); }, 2400); }\nfunction chay(fn, args, ok, loi) {\n  if (!(window.google && google.script && google.script.run)) { loi && loi({message: \"Chỉ chạy được trên link thật\"}); return; }\n  var r = google.script.run.withSuccessHandler(ok).withFailureHandler(function (e) { loi && loi(e); });\n  r[fn].apply(r, args);\n}\nfunction veTen() { $(\"ten\").textContent = TEN ? TEN : \"Nhập tên\"; }\nfunction linkDuong(o) { return o.lat && o.lng ? \"https:\\/\\/www.google.com/maps/dir/?api=1&destination=\" + o.lat + \",\" + o.lng : \"https:\\/\\/www.google.com/maps/search/?api=1&query=\" + encodeURIComponent(o.dc || \"\"); }\nfunction theCho(o, i) {\n  var hang = o.hang.map(function (h) { return esc(h.ten) + \" × <b>\" + h.sl + \"</b> \" + esc(h.dv || \"\"); }).join(\"<br>\");\n  return '<div class=\"the\"><h2>' + esc(o.khach) + (o.nguon === \"nv\" ? '<span class=\"the-nho\">Đơn NV ' + esc(o.nv || \"\") + \"</span>\" : \"\") + \"</h2>\" +\n    '<div class=\"dc\">📍 ' + esc(o.dc || \"Chưa có địa chỉ\") + \"</div>\" +\n    '<div class=\"phu\">' + (o.nhan ? \"Người nhận: \" + esc(o.nhan) + \" · \" : \"\") + (o.sdt ? esc(o.sdt) : \"\") + (o.ngay ? \" · hẹn \" + ngayVN(o.ngay) : \"\") + \"</div>\" +\n    (o.gc ? '<div class=\"phu\">Ghi chú: ' + esc(o.gc) + \"</div>\" : \"\") +\n    '<div class=\"hang\">' + hang + \"</div>\" +\n    '<div class=\"tien\"><span class=\"phu\">' + (o.con < o.tong ? \"Tổng \" + dd(o.tong) + \" · đã trả trước \" + dd(o.tong - o.con) : \"Tiền hàng\") + '</span><span>Cần thu <b>' + dd(o.con) + \"</b></span></div>\" +\n    '<div class=\"nut\">' + (o.sdt ? '<a href=\"tel:' + esc(String(o.sdt).replace(/[^\\d+]/g, \"\")) + '\" target=\"_self\">📞 Gọi</a>' : \"\") +\n    '<a href=\"' + esc(linkDuong(o)) + '\" target=\"_blank\">🧭 Chỉ đường</a><button class=\"chinh\" data-giao=\"' + i + '\">✓ Đã giao</button></div></div>';\n}\nfunction ve() {\n  if (!DS) return;\n  $(\"dem\").textContent = DS.cho.length;\n  document.querySelectorAll(\"[data-tab]\").forEach(function (b) { b.classList.toggle(\"on\", b.getAttribute(\"data-tab\") === TAB); });\n  if (TAB === \"xong\") {\n    $(\"noi\").innerHTML = DS.xong.length ? DS.xong.map(function (o) { return '<div class=\"the\"><h2>' + esc(o.khach) + '</h2><div class=\"dc\">' + esc(o.dc) + '</div><div class=\"phu\">Giao lúc ' + esc(o.luc) + (o.nguoi ? \" · \" + esc(o.nguoi) : \"\") + \" · đã thu \" + dd(o.thu) + \" / \" + dd(o.tong) + \"</div></div>\"; }).join(\"\") : '<div class=\"trong\">Hôm nay chưa giao đơn nào.</div>';\n    return;\n  }\n  if (!DS.cho.length) { $(\"noi\").innerHTML = '<div class=\"trong\">🎉 Không còn đơn nào cần giao.</div>'; return; }\n  var hn = DS.homNay, nhom = [[\"Quá hẹn\", \"do\", function (o) { return o.ngay && o.ngay < hn; }], [\"Hôm nay\", \"\", function (o) { return o.ngay === hn; }], [\"Chưa hẹn ngày\", \"\", function (o) { return !o.ngay; }], [\"Ngày tới\", \"\", function (o) { return o.ngay > hn; }]];\n  var s = \"\";\n  nhom.forEach(function (n) {\n    var c = []; DS.cho.forEach(function (o, i) { if (n[2](o)) c.push(theCho(o, i)); });\n    if (c.length) s += '<div class=\"nhom ' + n[1] + '\">' + n[0] + \" (\" + c.length + \")</div>\" + c.join(\"\");\n  });\n  $(\"noi\").innerHTML = s;\n}\nfunction tai() { chay(\"ghDs\", [CH.k], function (s) { DS = JSON.parse(s); ve(); }, function (e) { $(\"noi\").innerHTML = '<div class=\"trong\">Không tải được: ' + esc(e && e.message || e) + \"</div>\"; }); }\nvar G = {};\nfunction moGiao(i) {\n  var o = DS.cho[i]; if (!o) return;\n  G = {nguon: o.nguon, id: o.id, thu: o.con, cach: o.con ? \"tm\" : \"no\", anh: \"\"};\n  $(\"tam\").innerHTML = \"<h3>Đã giao: \" + esc(o.khach) + \"</h3><div class='phu' style='color:#61736f'>Cần thu \" + dd(o.con) + \"</div>\" +\n    \"<label>Cách nhận tiền</label><div class='chon' id='cach'><button data-c='tm'>Tiền mặt</button><button data-c='ck'>Chuyển khoản</button><button data-c='no'>Ghi nợ</button></div>\" +\n    \"<div id='o-thu'><label>Số tiền đã thu (đ)</label><input type='number' inputmode='numeric' id='thu' value='\" + o.con + \"'></div>\" +\n    \"<label>Ảnh giao hàng (không bắt buộc)</label><div class='anh'><button class='btn' id='chup' type='button' style='flex:none;padding:10px 14px'>📷 Chụp ảnh</button><img id='xem-anh' hidden alt=''></div>\" +\n    (TEN ? \"\" : \"<label>Tên người giao</label><input type='text' id='ten-gh' placeholder='VD: Anh Hùng'>\") +\n    \"<div class='nut' style='margin-top:18px'><button id='huy-hop'>Huỷ</button><button class='chinh' id='luu'>Xác nhận đã giao</button></div><div class='loi' id='loi'></div>\";\n  veCach();\n  $(\"hop\").hidden = false;\n}\nfunction veCach() { document.querySelectorAll(\"#cach [data-c]\").forEach(function (b) { b.classList.toggle(\"on\", b.getAttribute(\"data-c\") === G.cach); }); var t = $(\"o-thu\"); if (t) t.hidden = G.cach === \"no\"; }\nfunction nenAnh(f, cb) {\n  var r = new FileReader();\n  r.onload = function () { var im = new Image(); im.onload = function () { var w = im.width, h = im.height, k = Math.min(1, 1280 / Math.max(w, h)); var c = document.createElement(\"canvas\"); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext(\"2d\").drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL(\"image/jpeg\", 0.72)); }; im.src = r.result; };\n  r.readAsDataURL(f);\n}\ndocument.addEventListener(\"click\", async function (e) {\n  var t = e.target, b;\n  if ((b = t.closest(\"[data-tab]\"))) { TAB = b.getAttribute(\"data-tab\"); ve(); return; }\n  if ((b = t.closest(\"[data-giao]\"))) { moGiao(+b.getAttribute(\"data-giao\")); return; }\n  if ((b = t.closest(\"#cach [data-c]\"))) { G.cach = b.getAttribute(\"data-c\"); veCach(); return; }\n  if (t.id === \"huy-hop\" || t.id === \"hop\") { $(\"hop\").hidden = true; return; }\n  if (t.id === \"ten\") { var v = (await hzNhap(\"Tên người giao hàng:\", TEN)); if (v !== null) { TEN = v.trim().slice(0, 60); try { localStorage.setItem(\"vg-gh-ten\", TEN); } catch (x) {} veTen(); } return; }\n  if (t.id === \"chup\") {\n    var inp = document.createElement(\"input\"); inp.type = \"file\"; inp.accept = \"image/\" + \"*\"; inp.setAttribute(\"capture\", \"environment\");\n    inp.onchange = function () { if (inp.files && inp.files[0]) nenAnh(inp.files[0], function (u) { G.anh = u; var x = $(\"xem-anh\"); x.src = u; x.hidden = false; }); };\n    inp.click(); return;\n  }\n  if (t.id === \"luu\") {\n    var tg = $(\"ten-gh\"); if (tg && tg.value.trim()) { TEN = tg.value.trim().slice(0, 60); try { localStorage.setItem(\"vg-gh-ten\", TEN); } catch (x) {} veTen(); }\n    G.thu = G.cach === \"no\" ? 0 : Math.max(0, Math.round(+($(\"thu\") || {}).value || 0)); G.nguoi = TEN;\n    t.disabled = true; t.textContent = \"Đang lưu…\";\n    chay(\"ghXong\", [CH.k, G], function (s) { DS = JSON.parse(s); $(\"hop\").hidden = true; ve(); bao(\"Đã ghi giao hàng ✓\"); }, function (er) { t.disabled = false; t.textContent = \"Xác nhận đã giao\"; $(\"loi\").textContent = \"Chưa lưu được: \" + (er && er.message || er); });\n  }\n});\n$(\"cty\").textContent = CH.cty || \"VIEGREEN\";\nif (CH.logo) { $(\"logo\").onerror = function () { this.hidden = true; }; $(\"logo\").src = CH.logo; $(\"logo\").hidden = false; }\nveTen(); tai();\nsetInterval(function () { if (document.visibilityState === \"visible\" && $(\"hop\").hidden) tai(); }, 120000);\n</script></body></html>\n";

// ===== NỐI CÁC PHẦN (19/11/2026): đại lý ↔ nhân viên thị trường, hoa hồng theo tiền đã thu =====
// Đại lý nhân viên phụ trách (ô "NV phụ trách" của đại lý = tên hoặc mã nhân viên)
function dlCuaNV_(nv) {
  const k = function (s) { return String(s || "").trim().toLowerCase(); }, hn = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const ds = dlDs_().filter(function (x) { return x.tt !== "ngung" && x.nv && (k(x.nv) === k(nv.ten) || k(x.nv) === k(nv.ma)); });
  if (!ds.length) return [];
  const don = dbDs_(), cach = function (a) { return a ? Math.round((Date.parse(hn) - Date.parse(a)) / 864e5) : 9999; };
  return ds.map(function (x) {
    const s9 = sdt9_(x.sdt), cua = don.filter(function (o) { return o.kho !== "huy" && (o.dl === x.ma || (s9.length === 9 && sdt9_(o.sdt) === s9)); });
    const no = cua.filter(function (o) { return o.giao && o.giao.tt === "xong"; }).reduce(function (s, o) { return s + Math.max(0, tienPhieu_(o) - (+o.thu || 0)); }, 0);
    const muaCuoi = cua.map(function (o) { return o.ngay; }).sort().pop() || "";
    const cs = x.cs.length ? x.cs[x.cs.length - 1] : null, moc = [muaCuoi, cs && cs.ngay].filter(Boolean).sort().pop() || "";
    const hen = cs && cs.hen && cs.hen >= (cs.ngay || "") ? cs.hen : "";
    return { ma: x.ma, ten: x.ten, lh: x.lh, sdt: x.sdt, dc: x.dc, cap: x.cap, ck: x.ck, no: no, muaCuoi: muaCuoi, cs: cs, hen: hen, chuKy: x.chuKy,
      denHan: hen ? hen <= hn : (x.chuKy > 0 && cach(moc) >= x.chuKy) };
  }).sort(function (a, b) { return (b.denHan - a.denHan) || a.ten.localeCompare(b.ten); });
}
// Ghi 1 lần chăm sóc vào nhật ký đại lý (gọi khi đang giữ khoá)
function dlGhiCS_(ma, c) {
  const sh = sheet_("DaiLy", HEAD_DL), i = timDong_(sh, ma);
  if (i < 2) return false;
  const now = new Date(), tz = Session.getScriptTimeZone(), ds = json_(sh.getRange(i, 15).getValue()) || [];
  ds.push({ ngay: Utilities.formatDate(now, tz, "yyyy-MM-dd"), luc: Utilities.formatDate(now, tz, "HH:mm"), cach: String(c.cach || "goi").slice(0, 10), nd: String(c.nd || "").slice(0, 300), hen: String(c.hen || "").slice(0, 10), nguoi: String(c.nguoi || "").slice(0, 60) });
  sh.getRange(i, 15).setValue(JSON.stringify(ds.slice(-60)));
  sh.getRange(i, 14).setValue(now);
  return true;
}
// Tìm đại lý theo SĐT (9 số cuối) hoặc đúng tên
function dlTheoKhach_(sdt, ten) {
  const s9 = sdt9_(sdt), k = String(ten || "").trim().toLowerCase();
  return dlDs_().filter(function (x) { return (s9.length === 9 && sdt9_(x.sdt) === s9) || (k && x.ten.trim().toLowerCase() === k); })[0] || null;
}
// PUBLIC: app nhân viên ghi chăm sóc đại lý (g {ma, cach: goi|ghe|zalo, nd, hen})
function nvGhiCS(k, ma, pin, g) {
  const nv = nvKt_(k, ma, pin);
  g = g || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { if (!dlGhiCS_(String(g.ma || ""), { cach: g.cach, nd: g.nd, hen: g.hen, nguoi: nv.ten })) throw new Error("Không thấy đại lý"); } finally { lock.releaseLock(); }
  return nvCuaToi(k, ma, pin);
}
// Tiền hàng đã thu trong tháng (yyyy-MM) của các đơn nhân viên này đặt — dùng tính hoa hồng bán hàng
function dbThuThangNV_(ma, thang) {
  let s = 0;
  dbDs_().forEach(function (o) {
    if (o.nv !== ma || o.kho === "huy") return;
    (o.lsThu || []).forEach(function (t) { const m = String(t.luc || "").match(/^(\d\d)\/(\d\d)\/(\d{4})/); if (m && m[3] + "-" + m[2] === thang) s += +t.tien || 0; });
  });
  return s;
}
