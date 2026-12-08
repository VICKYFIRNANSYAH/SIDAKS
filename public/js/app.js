// Interaksi SIDAKS: intro awal, notifikasi, konfirmasi hapus, baris tersemat, status simpan, menu layar kecil.
(function () {
  // Intro saat pertama kali membuka aplikasi (tidak berjalan saat refresh / kunjungan berikutnya)
  var introLayar = document.getElementById('introLayar');
  if (introLayar && document.documentElement.classList.contains('intro-aktif')) {
    try { localStorage.setItem('sidaks_intro_selesai', '1'); } catch (e) {}
    var introDitutup = false;
    function tutupIntro() {
      if (introDitutup) return;
      introDitutup = true;
      introLayar.classList.add('keluar');
      setTimeout(function () {
        document.documentElement.classList.remove('intro-aktif');
        introLayar.remove();
      }, 420);
    }
    var introTimer = setTimeout(tutupIntro, 2200);
    var tombolLewati = document.getElementById('introLewati');
    if (tombolLewati) tombolLewati.addEventListener('click', function () { clearTimeout(introTimer); tutupIntro(); });
    introLayar.addEventListener('click', function (e) {
      if (e.target === introLayar) { clearTimeout(introTimer); tutupIntro(); }
    });
    document.addEventListener('keydown', function onIntroEsc(e) {
      if (e.key === 'Escape') {
        document.removeEventListener('keydown', onIntroEsc);
        clearTimeout(introTimer);
        tutupIntro();
      }
    });
  } else if (introLayar) {
    introLayar.remove();
  }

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

  // Buka / tutup sidebar (desktop tersimpan di localStorage, layar kecil via drawer)
  var mediaKecil = window.matchMedia('(max-width: 900px)');
  var tombolBuka = document.getElementById('bukaSidebar') || document.querySelector('.tombol-menu');
  var tombolTutup = document.getElementById('tutupSidebar');
  var tirai = document.querySelector('.tirai');
  function sinkronAriaSidebar() {
    var terbuka = mediaKecil.matches
      ? document.body.classList.contains('menu-buka')
      : !document.documentElement.classList.contains('sidebar-tutup');
    if (tombolBuka) tombolBuka.setAttribute('aria-expanded', String(terbuka));
    if (tombolTutup) tombolTutup.setAttribute('aria-expanded', String(terbuka));
  }
  function setSidebarDesktop(buka) {
    document.documentElement.classList.toggle('sidebar-tutup', !buka);
    try {
      if (buka) localStorage.removeItem('sidaks_sidebar_tutup');
      else localStorage.setItem('sidaks_sidebar_tutup', '1');
    } catch (e) {}
    sinkronAriaSidebar();
  }
  if (tombolBuka) {
    tombolBuka.addEventListener('click', function () {
      if (mediaKecil.matches) {
        document.body.classList.add('menu-buka');
        sinkronAriaSidebar();
      } else {
        setSidebarDesktop(true);
      }
    });
  }
  if (tombolTutup) {
    tombolTutup.addEventListener('click', function () {
      if (mediaKecil.matches) {
        document.body.classList.remove('menu-buka');
        sinkronAriaSidebar();
      } else {
        setSidebarDesktop(false);
      }
    });
  }
  if (tirai) {
    tirai.addEventListener('click', function () {
      document.body.classList.remove('menu-buka');
      sinkronAriaSidebar();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('menu-buka')) {
      document.body.classList.remove('menu-buka');
      sinkronAriaSidebar();
    }
  });
  if (mediaKecil.addEventListener) mediaKecil.addEventListener('change', sinkronAriaSidebar);
  sinkronAriaSidebar();
})();

// Halaman Aggregates: filter dapur langsung diterapkan, tombol salin pipeline
(function () {
  var filter = document.getElementById('filterDapur');
  if (filter) filter.addEventListener('change', function () { filter.form.submit(); });
  document.querySelectorAll('.salin').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var teks = document.getElementById(btn.dataset.target).innerText;
      var selesai = function () {
        var asli = btn.innerHTML;
        btn.textContent = 'Tersalin';
        setTimeout(function () { btn.innerHTML = asli; }, 1500);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(teks).then(selesai, function () {});
    });
  });
})();
