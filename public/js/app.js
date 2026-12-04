// Interaksi SIDAKS: notifikasi, konfirmasi hapus, baris tersemat, status simpan, menu layar kecil.
(function () {
  // Notifikasi: hilang sendiri, berhenti saat disorot kursor
  function tutupToast(t) {
    if (!t || t.classList.contains('pergi')) return;
    t.classList.add('pergi');
    setTimeout(function () { t.remove(); }, 200);
  }
  document.querySelectorAll('.toast-notif').forEach(function (t) {
    var lama = parseInt(t.dataset.lama, 10) || 5000;
    var timer = setTimeout(function () { tutupToast(t); }, lama);
    t.addEventListener('mouseenter', function () { clearTimeout(timer); });
    t.addEventListener('mouseleave', function () { timer = setTimeout(function () { tutupToast(t); }, 2000); });
    t.querySelector('.tutup').addEventListener('click', function () { tutupToast(t); });
  });
  // Hapus ?pesan= dari alamat supaya notifikasi tidak muncul lagi saat dimuat ulang
  if (/[?&]pesan=/.test(location.search) && history.replaceState) {
    var url = new URL(location.href);
    url.searchParams.delete('pesan');
    url.searchParams.delete('jenis');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  }

  // Konfirmasi hapus dengan dialog
  var modalEl = document.getElementById('modalHapus');
  if (modalEl && window.bootstrap) {
    var modal = new bootstrap.Modal(modalEl);
    var formTarget = null;
    document.querySelectorAll('.form-hapus').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        if (form.dataset.yakin) return;
        e.preventDefault();
        formTarget = form;
        document.getElementById('namaHapus').textContent = form.dataset.nama;
        modal.show();
      });
    });
    modalEl.addEventListener('shown.bs.modal', function () { modalEl.querySelector('[data-bs-dismiss]').focus(); });
    document.getElementById('yakinHapus').addEventListener('click', function () {
      if (!formTarget) return;
      formTarget.dataset.yakin = '1';
      this.disabled = true;
      this.textContent = 'Menghapus...';
      formTarget.submit();
    });
  }

  // Tambah / hapus baris data tersemat (resep, rincian pembelian, kendaraan)
  var penghitung = Date.now();
  document.querySelectorAll('.tambah-baris').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var nama = btn.dataset.nama;
      var tpl = document.getElementById('tpl_' + nama);
      var tbody = document.querySelector('.tabel-baris[data-nama="' + nama + '"] tbody');
      tbody.insertAdjacentHTML('beforeend', tpl.innerHTML.replace(/__i__/g, String(penghitung++)));
      var tr = tbody.lastElementChild;
      tr.classList.add('baru');
      var isian = tr.querySelector('input, select');
      if (isian) isian.focus();
    });
  });
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.hapus-baris');
    if (!btn) return;
    var tr = btn.closest('tr');
    tr.classList.add('keluar');
    setTimeout(function () { tr.remove(); }, 150);
  });

  // Tombol simpan dikunci saat form dikirim (mencegah klik ganda)
  document.querySelectorAll('form.panel').forEach(function (form) {
    form.addEventListener('submit', function () {
      var b = form.querySelector('.panel-kaki .btn-primary');
      if (b) setTimeout(function () { b.disabled = true; b.textContent = 'Menyimpan...'; }, 0);
    });
  });

  // Menu di layar kecil
  var tombolMenu = document.querySelector('.tombol-menu');
  var tirai = document.querySelector('.tirai');
  if (tombolMenu) tombolMenu.addEventListener('click', function () { document.body.classList.add('menu-buka'); });
  if (tirai) tirai.addEventListener('click', function () { document.body.classList.remove('menu-buka'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.body.classList.remove('menu-buka'); });
})();
