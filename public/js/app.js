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
  if (filter) filter.addEventListener('change', function () { filter.form.action = '/aggregates' + location.hash; filter.form.submit(); });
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

// Tab halaman: buka tab sesuai #hash, simpan pilihan di hash, dan tampilkan tab yang berisi isian tidak valid
(function () {
  var tombol = function (hash) { return document.querySelector('[data-bs-toggle][data-bs-target="' + hash + '"]'); };
  var tampilkan = function (hash) {
    var t = hash && hash.length > 1 ? tombol(hash) : null;
    if (t && window.bootstrap) window.bootstrap.Tab.getOrCreateInstance(t).show();
    return !!t;
  };
  if (!document.querySelector('[data-bs-toggle="tab"], [data-bs-toggle="pill"]')) return;
  // pada halaman Struktur, tautan #k-xxx membuka tab validator
  var k = location.hash.match(/^#k-/);
  if (k) { tampilkan('#t-validator'); } else { tampilkan(location.hash); }
  window.addEventListener('hashchange', function () { tampilkan(location.hash); });
  document.querySelectorAll('[data-buka-validator]').forEach(function (a) {
    a.addEventListener('click', function () { tampilkan('#t-validator'); });
  });
  document.querySelectorAll('[data-bs-toggle="tab"], [data-bs-toggle="pill"]').forEach(function (t) {
    t.addEventListener('shown.bs.tab', function () {
      history.replaceState(null, '', t.getAttribute('data-bs-target'));
    });
  });
  document.querySelectorAll('form').forEach(function (f) {
    f.addEventListener('invalid', function (e) {
      var pane = e.target.closest && e.target.closest('.tab-pane');
      if (pane && !pane.classList.contains('active')) tampilkan('#' + pane.id);
    }, true);
  });
  // jumlah baris pada tab form ikut berubah saat baris ditambah atau dihapus
  var hitung = function () {
    document.querySelectorAll('[data-hitung]').forEach(function (b) {
      var tb = document.querySelector('table[data-nama="' + b.dataset.hitung + '"] tbody');
      if (tb) b.textContent = tb.querySelectorAll('tr').length;
    });
  };
  document.querySelectorAll('table.tabel-baris tbody').forEach(function (tb) {
    new MutationObserver(hitung).observe(tb, { childList: true });
  });
})();

// Pagination standar untuk tabel yang datanya sudah ada di halaman (table[data-paginasi]):
// pilihan baris per halaman, ringkasan "menampilkan x sampai y dari n", dan nomor halaman dengan elipsis.
(function () {
  var PILIHAN = [5, 10, 25, 50, 100];
  var simpan = function () { try { var v = parseInt(localStorage.getItem('sidaks_per_tabel'), 10); return PILIHAN.indexOf(v) >= 0 ? v : 10; } catch (e) { return 10; } };
  document.querySelectorAll('table[data-paginasi]').forEach(function (tabel) {
    var baris = Array.prototype.slice.call(tabel.querySelectorAll('tbody tr'));
    var pembungkus = tabel.closest('.table-responsive') || tabel;
    var kaki = document.createElement('div');
    kaki.className = 'panel-kaki pager';
    pembungkus.insertAdjacentElement('afterend', kaki);
    var per = simpan(), hal = 1;
    var gambar = function () {
      var total = baris.length;
      var jml = Math.max(1, Math.ceil(total / per));
      hal = Math.min(Math.max(1, hal), jml);
      var dari = (hal - 1) * per, sampai = Math.min(total, hal * per);
      baris.forEach(function (tr, i) { tr.hidden = !(i >= dari && i < sampai); });
      var set = {}; set[1] = 1; set[jml] = 1;
      for (var i = hal - 1; i <= hal + 1; i++) if (i >= 1 && i <= jml) set[i] = 1;
      var nomor = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
      var li = function (isi, tujuan, opsi) {
        opsi = opsi || {};
        return '<li class="page-item' + (opsi.aktif ? ' active' : '') + (opsi.mati ? ' disabled' : '') + '"><a class="page-link" href="#" data-hal="' + tujuan + '"' + (opsi.label ? ' aria-label="' + opsi.label + '"' : '') + '>' + isi + '</a></li>';
      };
      var html = li('<i class="bi bi-chevron-double-left"></i>', 1, { mati: hal === 1, label: 'Halaman pertama' })
        + li('<i class="bi bi-chevron-left"></i>', hal - 1, { mati: hal === 1, label: 'Sebelumnya' });
      nomor.forEach(function (n, i) {
        if (i && n - nomor[i - 1] > 1) html += '<li class="page-item disabled"><span class="page-link">&hellip;</span></li>';
        html += li(n, n, { aktif: n === hal });
      });
      html += li('<i class="bi bi-chevron-right"></i>', hal + 1, { mati: hal === jml, label: 'Berikutnya' })
        + li('<i class="bi bi-chevron-double-right"></i>', jml, { mati: hal === jml, label: 'Halaman terakhir' });
      var opsiPer = PILIHAN.map(function (o) { return '<option value="' + o + '"' + (o === per ? ' selected' : '') + '>' + o + '</option>'; }).join('');
      kaki.innerHTML =
        '<div class="pager-kiri"><span class="text-muted">' + (total ? 'Menampilkan ' + (dari + 1) + ' sampai ' + sampai + ' dari ' + total + ' baris' : '0 baris') + '</span>'
        + '<label class="pager-per text-muted">Baris per halaman <select class="form-select form-select-sm" aria-label="Baris per halaman">' + opsiPer + '</select></label></div>'
        + (jml > 1 ? '<nav aria-label="Halaman"><ul class="pagination pagination-sm mb-0">' + html + '</ul></nav>' : '');
    };
    kaki.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-hal]');
      if (!a) return;
      e.preventDefault();
      if (a.parentNode.classList.contains('disabled')) return;
      hal = parseInt(a.dataset.hal, 10); gambar();
    });
    kaki.addEventListener('change', function (e) {
      if (e.target.tagName !== 'SELECT') return;
      per = parseInt(e.target.value, 10); hal = 1;
      try { localStorage.setItem('sidaks_per_tabel', per); } catch (x) {}
      document.querySelectorAll('table[data-paginasi]').forEach(function () {});
      gambar();
    });
    gambar();
  });
})();

// Pemilih tema: terang, gelap, atau ikuti sistem (disimpan di localStorage)
(function () {
  var tombol = document.querySelectorAll('[data-tema-pilih]');
  var tandai = function () {
    var t = document.documentElement.getAttribute('data-tema') || 'sistem';
    tombol.forEach(function (b) { b.classList.toggle('aktif', b.dataset.temaPilih === t); b.setAttribute('aria-pressed', b.dataset.temaPilih === t); });
  };
  tombol.forEach(function (b) {
    b.addEventListener('click', function () {
      try { localStorage.setItem('sidaks_tema', b.dataset.temaPilih); } catch (e) {}
      if (window.terapkanTema) window.terapkanTema();
      tandai();
    });
  });
  tandai();
})();

// Daftar data: filter dropdown dan tanggal langsung diterapkan
(function () {
  var f = document.getElementById('formFilterDaftar');
  if (!f) return;
  f.querySelectorAll('.filter-sel, input[type=date]').forEach(function (el) {
    el.addEventListener('change', function () { f.submit(); });
  });
})();
